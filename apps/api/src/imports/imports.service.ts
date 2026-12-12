// Assistant d'import (É-05, I1-07) en quatre temps (dossier § 10) : dépôt et analyse sans aucune écriture des
// données ; correspondance des colonnes modifiable ; aperçu (acceptées, rejetées avec motif, différences) ;
// exécution en UNE transaction, journalisée, qui refait l'analyse sur l'état courant de la base : si elle ne
// donne plus le même résultat que l'aperçu validé par l'utilisateur, rien n'est écrit (409, nouvelle analyse).
// Type disponible en phase 1 : ETUDIANTS (reprise, F-07). NOTES_TD (F-17) et MAQUETTE (F-06) suivront.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Inject, Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import type { LotImportVue, TypeImportDisponible } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { CONFIG, type Config } from '../config/config.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { champsManquants, type Correspondance, proposerCorrespondance } from './correspondance.js';
import {
  ALTERNATIVES_NOMS,
  analyserLigne,
  CHAMPS_ETUDIANTS,
  cleFormation,
  type ContexteEtudiants,
  type LigneAnalysee,
} from './etudiants.js';
import { lireClasseur } from './lecture-fichier.js';

// Fonction de habilitations.yaml qui donne le droit d'importer chaque type.
const FONCTION_PAR_TYPE: Record<TypeImportDisponible, string> = { ETUDIANTS: 'F-07' };

interface RapportLot {
  entetes: string[];
  correspondance: Correspondance;
  manquants: string[];
  lignes: LigneAnalysee[];
}

type Tx = Prisma.TransactionClient;

@Injectable()
export class ImportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
    private readonly habilitations: HabilitationsService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  // Le droit dépend du type de fichier : vérifié ici, la route étant ouverte à tout compte connecté.
  exigerDroit(type: string, niveau: 'E' | 'L'): TypeImportDisponible {
    if (!(type in FONCTION_PAR_TYPE)) throw erreurs.regleMetier('erreurs.imports.typeIndisponible', { type }, 'type');
    const t = type as TypeImportDisponible;
    const fonction = FONCTION_PAR_TYPE[t];
    if (!this.habilitations.autorise(contexteCourant()?.profils ?? [], fonction, niveau))
      throw erreurs.droitInsuffisant({ fonction, niveau });
    return t;
  }

  typesPermis(): TypeImportDisponible[] {
    const profils = contexteCourant()?.profils ?? [];
    return (Object.keys(FONCTION_PAR_TYPE) as TypeImportDisponible[]).filter((t) =>
      this.habilitations.autorise(profils, FONCTION_PAR_TYPE[t], 'L'),
    );
  }

  async deposer(
    typeDemande: string,
    fichier: { originalname: string; buffer: Buffer } | undefined,
    anneeId?: string,
  ): Promise<LotImportVue> {
    const type = this.exigerDroit(typeDemande, 'E');
    if (!fichier) throw erreurs.validation({ champ: 'fichier' });
    const annee = await this.annees.anneeOuOuverte(anneeId);
    const classeur = await lireClasseur(fichier.buffer, fichier.originalname);
    const auteurId = contexteCourant()!.utilisateurId!;

    // Correspondance mémorisée (É-05 critère 4) : celle du dernier import exécuté, du même type, par le même utilisateur
    // et avec les mêmes en-têtes ; sinon, reconnaissance des en-têtes. Le plus récent est le dernier exécuté (valideLe),
    // pas le dernier déposé : un lot déposé plus tôt peut être exécuté plus tard.
    const precedent = await this.prisma.client.lotImport.findFirst({
      where: {
        type,
        auteurId,
        statut: 'VALIDE',
        valideLe: { not: null },
        mappingColonnes: { path: ['entetes'], equals: classeur.entetes },
      },
      orderBy: [{ valideLe: 'desc' }, { creeLe: 'desc' }],
    });
    const memorisee = precedent?.mappingColonnes as { entetes?: string[]; correspondance?: Correspondance } | null;
    const correspondance =
      memorisee?.entetes &&
      JSON.stringify(memorisee.entetes) === JSON.stringify(classeur.entetes) &&
      memorisee.correspondance
        ? memorisee.correspondance
        : proposerCorrespondance(classeur.entetes, CHAMPS_ETUDIANTS);

    const empreinte = createHash('sha256').update(fichier.buffer).digest('hex');
    const lot = await this.prisma.client.lotImport.create({
      data: {
        type,
        nomFichier: fichier.originalname,
        fichierChemin: '',
        mappingColonnes: {},
        rapport: {},
        anneeId: annee.id,
        empreinteFichier: empreinte,
        auteurId,
      },
    });
    const dossier = join(this.config.CHEMIN_STOCKAGE, 'imports');
    await mkdir(dossier, { recursive: true });
    const chemin = join(dossier, `${lot.id}${/\.csv$/i.test(fichier.originalname) ? '.csv' : '.xlsx'}`); // jamais le nom d'origine
    await writeFile(chemin, fichier.buffer, { mode: 0o600 });
    await this.prisma.client.lotImport.update({ where: { id: lot.id }, data: { fichierChemin: chemin } });
    return this.analyserEtEnregistrer(lot.id, correspondance);
  }

  async changerCorrespondance(id: string, correspondance: Correspondance): Promise<LotImportVue> {
    const lot = await this.lot(id);
    this.exigerDroit(lot.type, 'E');
    if (lot.statut !== 'ANALYSE') throw erreurs.etatInvalide({ statut: lot.statut });
    return this.analyserEtEnregistrer(id, correspondance);
  }

  async consulter(id: string): Promise<LotImportVue> {
    const lot = await this.lot(id);
    this.exigerDroit(lot.type, 'L');
    return this.vue(lot);
  }

  async lister(type?: string, statut?: 'ANALYSE' | 'VALIDE' | 'ABANDONNE'): Promise<LotImportVue[]> {
    const types = type ? [this.exigerDroit(type, 'L')] : this.typesPermis();
    const lots = await this.prisma.client.lotImport.findMany({
      where: { type: { in: types }, ...(statut ? { statut } : {}) },
      orderBy: { creeLe: 'desc' },
      take: 200,
    });
    return Promise.all(lots.map((l) => this.vue(l, false)));
  }

  async abandonner(id: string): Promise<LotImportVue> {
    const lot = await this.lot(id);
    this.exigerDroit(lot.type, 'E');
    if (lot.statut !== 'ANALYSE') throw erreurs.etatInvalide({ statut: lot.statut });
    const maj = await this.prisma.client.$transaction(async (tx) => {
      const l = await tx.lotImport.update({ where: { id }, data: { statut: 'ABANDONNE' } });
      await this.audit.ecrire(tx, { action: 'IMPORT_ABANDONNE', objet: 'LotImport', objetId: id });
      return l;
    });
    return this.vue(maj);
  }

  // Exécution (É-05 « Importer ») : une seule transaction ; en cas d'échec, rien n'est écrit (critère 2).
  async executer(id: string): Promise<LotImportVue> {
    const lot = await this.lot(id);
    this.exigerDroit(lot.type, 'E');
    if (lot.statut !== 'ANALYSE') throw erreurs.etatInvalide({ statut: lot.statut });
    const rapport = lot.rapport as unknown as RapportLot;
    if (rapport.manquants.length)
      throw erreurs.regleMetier('erreurs.imports.colonnesManquantes', { champs: rapport.manquants.join(', ') });
    const auteurId = contexteCourant()!.utilisateurId!;
    const annee = await this.annees.anneeOuOuverte(lot.anneeId ?? undefined);

    const termine = await this.prisma.client.$transaction(
      async (tx) => {
        // Le lot est pris par cette exécution seule (deux clics simultanés n'importent pas deux fois).
        const pris = await tx.lotImport.updateMany({
          where: { id, statut: 'ANALYSE' },
          data: { statut: 'VALIDE', valideLe: new Date() },
        });
        if (pris.count === 0) throw erreurs.etatInvalide({ statut: 'VALIDE' });
        const actuel = await this.analyser(tx, lot.fichierChemin, lot.nomFichier, rapport.correspondance, annee);
        const signature = (r: RapportLot) =>
          r.lignes.map((l) => `${l.ligne}:${l.statut}:${l.paiements?.length ?? 0}`).join(',');
        if (signature(actuel) !== signature(rapport)) throw erreurs.regleMetier('erreurs.imports.aReanalyser');

        let compteurs: Record<string, number> = {};
        for (const l of actuel.lignes.filter((x) => x.statut === 'ACCEPTEE')) {
          compteurs = await this.ecrireLigne(tx, l, annee.libelle, auteurId, id, compteurs);
        }
        // Compteur des matricules : reprend au plus grand numéro importé (partie 90-reprise, R2 ; RG-34).
        for (const [cle, dernier] of Object.entries(compteurs)) {
          const c = await tx.compteurMatricule.upsert({ where: { cle }, update: {}, create: { cle, dernier } });
          if (c.dernier < dernier) await tx.compteurMatricule.update({ where: { cle }, data: { dernier } });
        }
        const acceptees = actuel.lignes.filter((x) => x.statut === 'ACCEPTEE').length;
        const l = await tx.lotImport.update({
          where: { id },
          data: { lignesAcceptees: acceptees, lignesRejetees: actuel.lignes.length - acceptees },
        });
        await this.audit.ecrire(tx, {
          action: 'IMPORT_VALIDE',
          objet: 'LotImport',
          objetId: id,
          nouvelleValeur: {
            type: lot.type,
            acceptees,
            rejetees: actuel.lignes.length - acceptees,
            empreinte: lot.empreinteFichier,
          },
        });
        return l;
      },
      { timeout: 300_000 },
    );
    return this.vue(termine);
  }

  async modele(typeDemande: string, langue: Langue): Promise<Buffer> {
    this.exigerDroit(typeDemande, 'L');
    const classeur = new ExcelJS.Workbook();
    const feuille = classeur.addWorksheet(traduire('imports.etudiants.feuille', langue));
    feuille.addRow(CHAMPS_ETUDIANTS.map((c) => traduire(`imports.etudiants.colonnes.${c.champ}`, langue)));
    feuille.getRow(1).font = { bold: true };
    feuille.columns.forEach((c) => (c.width = 18));
    return Buffer.from(await classeur.xlsx.writeBuffer());
  }

  // Rapport des rejets (É-05) : les cellules d'origine des lignes rejetées et leur motif, à corriger puis réimporter.
  async rejets(id: string, langue: Langue): Promise<Buffer> {
    const lot = await this.lot(id);
    this.exigerDroit(lot.type, 'L');
    const rapport = lot.rapport as unknown as RapportLot;
    const classeur = await lireClasseur(await readFile(lot.fichierChemin), lot.nomFichier);
    const rejetees = new Map(rapport.lignes.filter((l) => l.statut === 'REJETEE').map((l) => [l.ligne, l]));
    const sortie = new ExcelJS.Workbook();
    const feuille = sortie.addWorksheet(traduire('imports.rejets.feuille', langue));
    feuille.addRow([
      traduire('imports.rejets.ligne', langue),
      ...classeur.entetes,
      traduire('imports.rejets.motif', langue),
    ]);
    feuille.getRow(1).font = { bold: true };
    for (const l of classeur.lignes) {
      const r = rejetees.get(l.numero);
      if (r)
        feuille.addRow([
          l.numero,
          ...l.cellules,
          r.motifs.map((m) => traduire(m.cle, langue, this.params(m.params))).join(' ; '),
        ]);
    }
    return Buffer.from(await sortie.xlsx.writeBuffer());
  }

  // ─── interne ───

  private async lot(id: string) {
    const lot = await this.prisma.client.lotImport.findUnique({ where: { id } });
    if (!lot) throw erreurs.introuvable({ objet: 'LotImport' });
    return lot;
  }

  private async analyserEtEnregistrer(id: string, correspondance: Correspondance): Promise<LotImportVue> {
    const lot = await this.lot(id);
    const annee = await this.annees.anneeOuOuverte(lot.anneeId ?? undefined);
    const rapport = await this.analyser(this.prisma.client, lot.fichierChemin, lot.nomFichier, correspondance, annee);
    const acceptees = rapport.lignes.filter((l) => l.statut === 'ACCEPTEE').length;
    const maj = await this.prisma.client.lotImport.update({
      where: { id },
      data: {
        mappingColonnes: { entetes: rapport.entetes, correspondance } as Prisma.InputJsonValue,
        rapport: JSON.parse(JSON.stringify(rapport)) as Prisma.InputJsonValue,
        lignesAcceptees: acceptees,
        lignesRejetees: rapport.lignes.length - acceptees,
      },
    });
    return this.vue(maj);
  }

  private async analyser(
    db: Tx,
    chemin: string,
    nomFichier: string,
    correspondance: Correspondance,
    annee: { id: string; libelle: string },
  ): Promise<RapportLot> {
    const classeur = await lireClasseur(await readFile(chemin), nomFichier);
    const manquants = champsManquants(correspondance, CHAMPS_ETUDIANTS, ALTERNATIVES_NOMS);
    if (manquants.length) return { entetes: classeur.entetes, correspondance, manquants, lignes: [] };
    const ctx = await this.contexteEtudiants(db, annee);
    const dejaVus = { matricules: new Map<string, number>(), recus: new Map<string, number>() };
    const lignes = classeur.lignes.map((l) => analyserLigne(l.numero, l.cellules, correspondance, ctx, dejaVus));
    return { entetes: classeur.entetes, correspondance, manquants, lignes };
  }

  private async contexteEtudiants(db: Tx, annee: { id: string; libelle: string }): Promise<ContexteEtudiants> {
    const jeu = await this.annees.jeuReglesEnVigueur(annee.id);
    if (!jeu) throw erreurs.regleMetier('erreurs.autorisations.sansJeuRegles');
    const formations = new Map<string, { id: string; libelle: string }>();
    for (const f of await db.formation.findMany({
      where: { anneeId: annee.id },
      include: { niveau: true, filiere: true, specialite: true },
    })) {
      const libelle = `${f.niveau.code} ${f.specialite?.code ?? f.filiere.code}`;
      const cibles = f.specialite ? [f.specialite.code, f.specialite.libelle] : [f.filiere.code, f.filiere.libelle];
      for (const niveau of [f.niveau.code, f.niveau.libelle])
        for (const s of cibles) formations.set(cleFormation(niveau, s), { id: f.id, libelle });
    }
    const etudiants = new Map<string, ContexteEtudiants['etudiants'] extends Map<string, infer V> ? V : never>();
    for (const e of await db.etudiant.findMany({
      include: { inscriptions: { where: { anneeLibelle: annee.libelle } } },
    })) {
      const i = e.inscriptions[0];
      etudiants.set(e.matricule, {
        id: e.id,
        noms: e.noms,
        prenoms: e.prenoms,
        dateNaissance: e.dateNaissance,
        lieuNaissance: e.lieuNaissance,
        sexe: e.sexe as 'M' | 'F',
        nationalite: e.nationalite,
        region: e.region,
        departement: e.departement,
        natureBac: e.natureBac,
        anneeBac: e.anneeBac,
        mentionBac: e.mentionBac,
        telephone: e.telephone,
        inscription: i ? { id: i.id, formationId: i.formationId } : null,
      });
    }
    const recus = new Map(
      (await db.paiement.findMany({ select: { banque: true, numeroRecu: true, inscriptionId: true } })).map((p) => [
        `${p.banque}|${p.numeroRecu}`,
        p.inscriptionId,
      ]),
    );
    return { annee, regles: jeu.parametres, formations, etudiants, recus };
  }

  private async ecrireLigne(
    tx: Tx,
    l: LigneAnalysee,
    anneeLibelle: string,
    auteurId: string,
    lotId: string,
    compteurs: Record<string, number>,
  ): Promise<Record<string, number>> {
    const e = l.etudiant!;
    let etudiantId = l.etudiantId;
    if (!etudiantId) {
      const cree = await tx.etudiant.create({
        data: { matricule: l.matricule!, ...e, origine: 'IMPORT', confirmeParImport: true },
      });
      etudiantId = cree.id;
      await this.audit.ecrire(tx, {
        action: 'ETUDIANT_IMPORTE',
        objet: 'Etudiant',
        objetId: cree.id,
        nouvelleValeur: { matricule: l.matricule, lotImportId: lotId },
      });
    } else {
      const appliquees = l.differences.filter((d) => d.appliquee);
      const avant = await tx.etudiant.findUniqueOrThrow({ where: { id: etudiantId } });
      if (appliquees.length || !avant.confirmeParImport) {
        await tx.etudiant.update({
          where: { id: etudiantId },
          data: { ...Object.fromEntries(appliquees.map((d) => [d.champ, d.nouvelle])), confirmeParImport: true }, // É-05 critère 5
        });
        await this.audit.ecrire(tx, {
          action: avant.confirmeParImport ? 'ETUDIANT_MIS_A_JOUR' : 'ETUDIANT_SECOURS_CONFIRME', // É-06 critère 5
          objet: 'Etudiant',
          objetId: etudiantId,
          ancienneValeur: {
            ...Object.fromEntries(appliquees.map((d) => [d.champ, d.ancienne])),
            confirmeParImport: avant.confirmeParImport,
          },
          nouvelleValeur: {
            ...Object.fromEntries(appliquees.map((d) => [d.champ, d.nouvelle])),
            confirmeParImport: true,
          },
          motif: `Import ${lotId}`,
        });
      }
    }
    let inscriptionId = l.inscriptionId;
    if (!inscriptionId) {
      const i = await tx.inscription.create({
        data: { etudiantId, formationId: l.formationId!, anneeLibelle, fraisMedicaux: l.fraisAnnee ?? 'NON_PAYES' },
      });
      inscriptionId = i.id;
      await this.audit.ecrire(tx, {
        action: 'INSCRIPTION_CREEE',
        objet: 'Inscription',
        objetId: i.id,
        nouvelleValeur: {
          formationId: l.formationId,
          anneeLibelle,
          fraisMedicaux: i.fraisMedicaux,
          lotImportId: lotId,
        },
      });
    } else if (l.fraisAnnee) {
      await tx.inscription.update({ where: { id: inscriptionId }, data: { fraisMedicaux: l.fraisAnnee } });
    }
    for (const p of l.paiements ?? []) {
      const cree = await tx.paiement.create({ data: { inscriptionId, ...p, saisiParId: auteurId } });
      await this.audit.ecrire(tx, {
        action: 'PAIEMENT_ENREGISTRE',
        objet: 'Paiement',
        objetId: cree.id,
        nouvelleValeur: { inscriptionId, ...p, lotImportId: lotId },
      });
    }
    const m = /^(\d{2}EM)(\d{4})/.exec(l.matricule!);
    if (m) compteurs[m[1]!] = Math.max(compteurs[m[1]!] ?? 0, Number(m[2]));
    return compteurs;
  }

  private params(p?: Record<string, unknown>): Record<string, unknown> {
    return p ?? {};
  }

  // Forme renvoyée à l'interface : messages traduits dans la langue de l'utilisateur.
  private async vue(lot: Awaited<ReturnType<ImportsService['lot']>>, avecLignes = true): Promise<LotImportVue> {
    const langue = contexteCourant()?.langue ?? 'FR';
    const rapport = (lot.rapport ?? {}) as Partial<RapportLot>;
    const t = (m: { cle: string; params?: Record<string, unknown> }) => traduire(m.cle, langue, this.params(m.params));
    const auteur = await this.prisma.client.utilisateur.findUnique({ where: { id: lot.auteurId } });
    return {
      id: lot.id,
      type: lot.type as TypeImportDisponible,
      nomFichier: lot.nomFichier,
      statut: lot.statut,
      auteur: auteur ? `${auteur.prenoms} ${auteur.nom}`.trim() : lot.auteurId,
      creeLe: lot.creeLe.toISOString(),
      valideLe: lot.valideLe?.toISOString() ?? null,
      lignes: (rapport.lignes ?? []).length,
      acceptees: lot.lignesAcceptees,
      rejetees: lot.lignesRejetees,
      entetes: rapport.entetes ?? [],
      correspondance: rapport.correspondance ?? {},
      champsAttendus: CHAMPS_ETUDIANTS.map((c) => ({
        champ: c.champ,
        obligatoire: c.obligatoire,
        libelle: traduire(`imports.etudiants.colonnes.${c.champ}`, langue),
      })),
      manquants: (rapport.manquants ?? []).map((c) => traduire(`imports.etudiants.colonnes.${c}`, langue)),
      tacheId: null,
      details: avecLignes
        ? (rapport.lignes ?? []).map((l) => ({
            ligne: l.ligne,
            statut: l.statut,
            apercu: l.apercu,
            motifs: l.motifs.map(t),
            avertissements: l.avertissements.map(t),
            differences: l.differences,
          }))
        : [],
    };
  }
}
