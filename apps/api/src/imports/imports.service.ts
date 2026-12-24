// Assistant d'import (É-05, I1-07, I2-03) en quatre temps (dossier § 10) : dépôt et analyse sans aucune écriture des
// données ; correspondance des colonnes modifiable ; aperçu (acceptées, rejetées avec motif, différences) ;
// exécution en UNE transaction, journalisée, qui refait l'analyse sur l'état courant de la base : si elle ne
// donne plus le même résultat que l'aperçu validé par l'utilisateur, rien n'est écrit (409, nouvelle analyse).
// Types disponibles : ETUDIANTS (reprise, F-07), NOTES_TD (F-17, une matière par fichier, tout ou rien, RG-51),
// ACQUIS_HISTORIQUES (F-59, acquis en attente de validation RE, RG-26 ; dettes d'un PV, F-58, RG-22), ARRIERES (droits
// impayés d'années antérieures, F-07, RG-42) et PARAMETRAGE (classeur de paramétrage, F-71,
// É-27), confié à ParametrageFichierService. MAQUETTE (F-06) suivra.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Inject, Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import type { LotImportVue, TypeImportDisponible } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { CONFIG, type Config } from '../config/config.js';
import { NotesTdService, type MatiereTdComplete } from '../notes-td/notes-td.service.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { libelleFormation } from '../parcours/programme.regles.js';
import { ProgrammeService } from '../parcours/programme.service.js';
import { droitsPayes, InscriptionsService } from '../inscriptions/inscriptions.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { analyserLigneArriere, CHAMPS_ARRIERES, type ContexteArrieres, type LigneArriere } from './arrieres.js';
import { analyserLigneAcquis, CHAMPS_ACQUIS, type ContexteAcquis, type LigneAcquis } from './acquis.js';
import {
  type ChampAttendu,
  champsManquants,
  type Correspondance,
  normaliser,
  proposerCorrespondance,
} from './correspondance.js';
import type { ContexteDettes, InscriptionDette, MatiereDette } from './dettes.js';
import {
  ALTERNATIVES_NOMS,
  analyserLigne,
  CHAMPS_ETUDIANTS,
  cleFormation,
  type ContexteEtudiants,
  type LigneAnalysee,
  type PaiementImporte,
} from './etudiants.js';
import { lireClasseur } from './lecture-fichier.js';
import { ParametrageFichierService } from './parametrage/parametrage-fichier.service.js';
import {
  ALTERNATIVES_NOTES_TD,
  analyserLigneNotesTd,
  CHAMPS_NOTES_TD,
  type ContexteNotesTd,
  type LigneNotesTd,
} from './notes-td.js';

// Fonction de habilitations.yaml qui donne le droit d'importer chaque type.
const FONCTION_PAR_TYPE: Record<TypeImportDisponible, string> = {
  ETUDIANTS: 'F-07',
  NOTES_TD: 'F-17',
  ACQUIS_HISTORIQUES: 'F-59',
  ARRIERES: 'F-07', // reprise des données : crée des inscriptions et des reçus, comme ETUDIANTS
  PARAMETRAGE: 'F-71',
};

// Champs attendus, groupes alternatifs et clés des libellés de colonnes, par type.
const DEFINITIONS: Record<TypeImportDisponible, { champs: ChampAttendu[]; alternatives: string[][]; cle: string }> = {
  ETUDIANTS: { champs: CHAMPS_ETUDIANTS, alternatives: ALTERNATIVES_NOMS, cle: 'imports.etudiants' },
  NOTES_TD: { champs: CHAMPS_NOTES_TD, alternatives: ALTERNATIVES_NOTES_TD, cle: 'imports.notesTd' },
  ACQUIS_HISTORIQUES: { champs: CHAMPS_ACQUIS, alternatives: [], cle: 'imports.acquis' },
  ARRIERES: { champs: CHAMPS_ARRIERES, alternatives: [], cle: 'imports.arrieres' },
  // Classeur de paramétrage : analysé feuille par feuille par ParametrageFichierService, sans colonnes attendues.
  PARAMETRAGE: { champs: [], alternatives: [], cle: 'imports.parametrage' }, // i18n:ignorer (préfixe de colonnes, aucune colonne)
};

type Ligne = LigneAnalysee | LigneNotesTd | LigneAcquis | LigneArriere;

interface RapportLot {
  entetes: string[];
  correspondance: Correspondance;
  manquants: string[];
  lignes: Ligne[];
}

interface LotLu {
  type: string;
  fichierChemin: string;
  nomFichier: string;
  matiereId: string | null;
}

type Tx = Prisma.TransactionClient;

const LIGNES_AIDEES = 1000; // lignes du modèle qui portent les listes déroulantes

// Les en-têtes de nos propres modèles, en français et en anglais, sont toujours reconnus, en plus des autres graphies.
const champsReconnus = (type: TypeImportDisponible): ChampAttendu[] => {
  const { champs, cle } = DEFINITIONS[type];
  return champs.map((c) => ({
    ...c,
    alias: [...c.alias, ...(['FR', 'EN'] as const).map((l) => normaliser(traduire(`${cle}.colonnes.${c.champ}`, l)))],
  }));
};

const matiereValidee = () => new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.notesTd.matiereValidee' });

@Injectable()
export class ImportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
    private readonly habilitations: HabilitationsService,
    private readonly notesTd: NotesTdService,
    private readonly parametrage: ParametrageFichierService,
    private readonly programmes: ProgrammeService,
    private readonly inscriptions: InscriptionsService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  // Le droit dépend du type de fichier : vérifié ici, la route étant ouverte à tout compte connecté.
  exigerDroit(type: string, niveau: 'E' | 'L'): TypeImportDisponible {
    if (!(type in FONCTION_PAR_TYPE)) throw erreurs.regleMetier('erreurs.imports.typeIndisponible', { type }, 'type');
    const t = type as TypeImportDisponible;
    const fonction = FONCTION_PAR_TYPE[t];
    this.exigerFonction(fonction, niveau);
    return t;
  }

  private exigerFonction(fonction: string, niveau: 'E' | 'L'): void {
    if (!this.habilitations.autorise(contexteCourant()?.profils ?? [], fonction, niveau))
      throw erreurs.droitInsuffisant({ fonction, niveau });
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
    matiereId?: string,
  ): Promise<LotImportVue> {
    const type = this.exigerDroit(typeDemande, 'E');
    if (!fichier) throw erreurs.validation({ champ: 'fichier' });
    if (type === 'PARAMETRAGE') return this.vue(await this.parametrage.deposer(fichier));
    let annee: { id: string };
    if (type === 'NOTES_TD') {
      if (!matiereId) throw erreurs.validation({ champ: 'matiere', cle: 'erreurs.notesTd.matiereRequise' });
      annee = { id: (await this.matiereImportable(matiereId)).ue.formation.anneeId };
    } else {
      const choisie = await this.annees.anneeOuOuverte(anneeId);
      // Sans règles en vigueur, aucune ligne d'étudiant ne peut être contrôlée : refus avant de créer le lot.
      if (type === 'ETUDIANTS' && !(await this.annees.jeuReglesEnVigueur(choisie.id)))
        throw erreurs.regleMetier('erreurs.imports.anneeSansRegles', { annee: choisie.libelle }, 'annee');
      annee = choisie;
    }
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
        : proposerCorrespondance(classeur.entetes, champsReconnus(type));

    const empreinte = createHash('sha256').update(fichier.buffer).digest('hex');
    const lot = await this.prisma.client.lotImport.create({
      data: {
        type,
        nomFichier: fichier.originalname,
        fichierChemin: '',
        mappingColonnes: {},
        rapport: {},
        anneeId: annee.id,
        matiereId: type === 'NOTES_TD' ? matiereId! : null,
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
    if (lot.statut !== 'ANALYSE' || lot.type === 'PARAMETRAGE') throw erreurs.etatInvalide({ statut: lot.statut });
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
    const type = this.exigerDroit(lot.type, 'E');
    if (lot.statut !== 'ANALYSE') throw erreurs.etatInvalide({ statut: lot.statut });
    if (lot.type === 'PARAMETRAGE') return this.executerParametrage(lot);
    const rapport = lot.rapport as unknown as RapportLot;
    if (rapport.manquants.length)
      throw erreurs.regleMetier('erreurs.imports.colonnesManquantes', { champs: rapport.manquants.join(', ') });
    const rejetees = rapport.lignes.filter((l) => l.statut === 'REJETEE').length;
    if (type === 'NOTES_TD' && rejetees) throw erreurs.regleMetier('erreurs.imports.toutOuRien', { rejetees });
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
        // NOTES_TD : état de la session et de la matière vérifiés sous verrou, comme une saisie à l'écran.
        const ecriture =
          type === 'NOTES_TD' ? await this.notesTd.ouvrirEcriture(tx, lot.matiereId!, 'IMPORTER_NOTES_TD', true) : null;
        if (ecriture?.saisie.valideeLe) throw matiereValidee();
        const actuel = await this.analyser(tx, lot, rapport.correspondance, annee);
        const signature = (r: RapportLot) =>
          r.lignes
            .map((l) => {
              const contenu =
                'signature' in l ? l.signature : `${l.paiements?.length ?? 0}:${l.changementStatut ? 'S' : ''}`;
              return `${l.ligne}:${l.statut}:${contenu}`;
            })
            .join(',');
        if (signature(actuel) !== signature(rapport)) throw erreurs.regleMetier('erreurs.imports.aReanalyser');

        if (ecriture) {
          const bornes = await this.notesTd.bornes(ecriture.m.ue.formation.anneeId);
          const motif = `Import ${lot.nomFichier} (${id})`;
          for (const l of actuel.lignes as LigneNotesTd[]) {
            if (l.statut !== 'ACCEPTEE' || !l.inscriptionId) continue;
            await this.notesTd.ecrireNote(
              tx,
              ecriture.m,
              ecriture.saisie,
              bornes,
              {
                inscriptionId: l.inscriptionId,
                version: l.version!,
                ...('presenceParticipation' in l ? { presenceParticipation: l.presenceParticipation } : {}),
                ...('controleContinu' in l ? { controleContinu: l.controleContinu } : {}),
                motif,
                lotImportId: id,
              },
              { validee: false },
            );
          }
        } else if (type === 'ACQUIS_HISTORIQUES') {
          // Acquis historiques (RG-26) : créés en attente de validation par RE, comme la saisie à l'écran (F-59 E).
          const lignesAcquis = actuel.lignes as LigneAcquis[];
          if (lignesAcquis.some((l) => l.dette)) this.exigerFonction('F-58', 'E');
          for (const l of lignesAcquis) {
            if (l.dette)
              await this.programmes.ecrireDette(
                tx,
                l.dette.inscriptionId,
                {
                  matiereId: l.dette.matiereId,
                  motif: `Import ${lot.nomFichier} (${id})`,
                  referencePv: l.dette.referencePv,
                },
                id,
              );
            if (l.statut !== 'ACCEPTEE' || !l.acquis || !l.etudiantId) continue;
            const d = l.acquis;
            const cree = await tx.acquis.create({
              data: {
                etudiantId: l.etudiantId,
                niveau: d.niveau,
                code: d.code,
                anneeLibelle: d.anneeLibelle,
                noteFinale: d.noteFinale ?? null,
                noteTd: d.noteTd ?? null,
                creditsAcquis: d.creditsAcquis ?? null,
                origine: 'HISTORIQUE',
                referencePv: d.referencePv,
                creeParId: auteurId,
              },
            });
            await this.audit.ecrire(tx, {
              action: 'ACQUIS_HISTORIQUE_SAISI',
              objet: 'Acquis',
              objetId: cree.id,
              nouvelleValeur: { etudiantId: l.etudiantId, ...d, lotImportId: id },
            });
          }
        } else if (type === 'ARRIERES') {
          for (const l of actuel.lignes as LigneArriere[])
            if (l.statut === 'ACCEPTEE') await this.ecrireArriere(tx, l, auteurId, id);
        } else {
          let compteurs: Record<string, number> = {};
          for (const l of (actuel.lignes as LigneAnalysee[]).filter((x) => x.statut === 'ACCEPTEE')) {
            compteurs = await this.ecrireLigne(tx, l, annee.libelle, auteurId, id, compteurs);
          }
          // Compteur des matricules : reprend au plus grand numéro importé (partie 90-reprise, R2 ; RG-34).
          for (const [cle, dernier] of Object.entries(compteurs)) {
            const c = await tx.compteurMatricule.upsert({ where: { cle }, update: {}, create: { cle, dernier } });
            if (c.dernier < dernier) await tx.compteurMatricule.update({ where: { cle }, data: { dernier } });
          }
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
            matiereId: lot.matiereId,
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

  // Paramétrage par fichier (É-27) : une transaction, ou rien ; journal IMPORT_VALIDE en plus du journal par élément.
  private async executerParametrage(lot: Awaited<ReturnType<ImportsService['lot']>>): Promise<LotImportVue> {
    const termine = await this.prisma.client.$transaction(
      async (tx) => {
        const pris = await tx.lotImport.updateMany({
          where: { id: lot.id, statut: 'ANALYSE' },
          data: { statut: 'VALIDE', valideLe: new Date() },
        });
        if (pris.count === 0) throw erreurs.etatInvalide({ statut: 'VALIDE' });
        const { acceptees, rejetees } = await this.parametrage.appliquer(tx, lot);
        const l = await tx.lotImport.update({
          where: { id: lot.id },
          data: { lignesAcceptees: acceptees, lignesRejetees: rejetees },
        });
        await this.audit.ecrire(tx, {
          action: 'IMPORT_VALIDE',
          objet: 'LotImport',
          objetId: lot.id,
          nouvelleValeur: { type: lot.type, acceptees, empreinte: lot.empreinteFichier, anneeId: lot.anneeId },
        });
        return l;
      },
      { timeout: 300_000, maxWait: 10_000 },
    );
    return this.vue(termine);
  }

  // GET /imports/{id}/rapport (É-27) : le classeur chargé avec la colonne « Résultat de l'analyse ».
  async rapport(id: string, langue: Langue): Promise<Buffer> {
    const lot = await this.lot(id);
    this.exigerDroit(lot.type, 'L');
    if (lot.type !== 'PARAMETRAGE') throw erreurs.regleMetier('erreurs.parametrage.rienAAppliquer');
    return this.parametrage.rapportFichier(lot, langue);
  }

  // Modèle à télécharger : vide (ETUDIANTS, ACQUIS_HISTORIQUES, ARRIERES) ; pour NOTES_TD, fichier pré-rempli de la matière (RG-51).
  async modele(typeDemande: string, langue: Langue, matiereId?: string): Promise<Buffer> {
    const type = this.exigerDroit(typeDemande, 'L');
    if (type === 'NOTES_TD') {
      if (!matiereId) throw erreurs.validation({ champ: 'matiere', cle: 'erreurs.notesTd.matiereRequise' });
      return this.modeleNotesTd(matiereId, langue);
    }
    const def = type === 'PARAMETRAGE' ? DEFINITIONS.ETUDIANTS : DEFINITIONS[type];
    const classeur = new ExcelJS.Workbook();
    const feuille = classeur.addWorksheet(traduire(`${def.cle}.feuille`, langue));
    feuille.addRow(def.champs.map((c) => traduire(`${def.cle}.colonnes.${c.champ}`, langue)));
    feuille.getRow(1).font = { bold: true };
    feuille.columns.forEach((c) => (c.width = 18));
    feuille.views = [{ state: 'frozen', ySplit: 1 }];
    if (type === 'ACQUIS_HISTORIQUES' || type === 'ARRIERES') this.aideSaisie(classeur, feuille, type, langue);
    return Buffer.from(await classeur.xlsx.writeBuffer());
  }

  // Les PV et les registres antérieurs sont sur papier : le modèle se remplit à la main. Listes déroulantes pour les
  // valeurs fixes, et une seconde feuille « Mode d'emploi » (l'import ne lit que la première).
  private aideSaisie(
    classeur: ExcelJS.Workbook,
    feuille: ExcelJS.Worksheet,
    type: 'ACQUIS_HISTORIQUES' | 'ARRIERES',
    langue: Langue,
  ): void {
    const def = DEFINITIONS[type];
    const listes: Record<string, string> =
      type === 'ACQUIS_HISTORIQUES' ? { niveau: 'UE,MATIERE', resultat: 'V,NV' } : {};
    for (const [champ, valeurs] of Object.entries(listes)) {
      const colonne = def.champs.findIndex((c) => c.champ === champ) + 1;
      for (let ligne = 2; ligne <= LIGNES_AIDEES; ligne++)
        feuille.getCell(ligne, colonne).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: [`"${valeurs}"`],
          showErrorMessage: true,
        };
    }
    const aide = classeur.addWorksheet(traduire('imports.aide.feuille', langue));
    aide.addRow([traduire('imports.aide.colonne', langue), traduire('imports.aide.remplir', langue)]);
    aide.getRow(1).font = { bold: true };
    for (const c of def.champs)
      aide.addRow([
        traduire(`${def.cle}.colonnes.${c.champ}`, langue) + (c.obligatoire ? ' *' : ''),
        traduire(`${def.cle}.aide.${c.champ}`, langue),
      ]);
    aide.getColumn(1).width = 28;
    aide.getColumn(2).width = 100;
    aide.getColumn(2).alignment = { wrapText: true, vertical: 'top' };
  }

  // Rapport des rejets (É-05) : les cellules d'origine des lignes rejetées et leur motif, à corriger puis réimporter.
  async rejets(id: string, langue: Langue): Promise<Buffer> {
    const lot = await this.lot(id);
    this.exigerDroit(lot.type, 'L');
    if (lot.type === 'PARAMETRAGE') return this.parametrage.rapportFichier(lot, langue);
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

  // Matière d'un import NOTES_TD : avec TD, année non close, session avant ANONYMAT_LEVE, notes non validées.
  private async matiereImportable(matiereId: string): Promise<MatiereTdComplete> {
    const { m, saisie } = await this.prisma.client.$transaction((tx) =>
      this.notesTd.ouvrirEcriture(tx, matiereId, 'IMPORTER_NOTES_TD', false),
    );
    if (saisie.valideeLe) throw matiereValidee();
    return m;
  }

  private async analyserEtEnregistrer(id: string, correspondance: Correspondance): Promise<LotImportVue> {
    const lot = await this.lot(id);
    const annee = await this.annees.anneeOuOuverte(lot.anneeId ?? undefined);
    const rapport = await this.analyser(this.prisma.client, lot, correspondance, annee);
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
    lot: LotLu,
    correspondance: Correspondance,
    annee: { id: string; libelle: string },
  ): Promise<RapportLot> {
    const type = lot.type as TypeImportDisponible;
    const classeur = await lireClasseur(await readFile(lot.fichierChemin), lot.nomFichier);
    const def = DEFINITIONS[type];
    const manquants = champsManquants(correspondance, def.champs, def.alternatives);
    if (manquants.length) return { entetes: classeur.entetes, correspondance, manquants, lignes: [] };
    if (type === 'NOTES_TD') {
      const ctx = await this.contexteNotesTd(db, lot.matiereId!);
      const dejaVus = new Map<string, number>();
      const lignes = classeur.lignes.map((l) =>
        analyserLigneNotesTd(l.numero, l.cellules, correspondance, ctx, dejaVus),
      );
      return { entetes: classeur.entetes, correspondance, manquants, lignes };
    }
    if (type === 'ACQUIS_HISTORIQUES') {
      const ctx = await this.contexteAcquis(db, annee);
      const dejaVus = new Map<string, number>();
      const lignes = classeur.lignes.map((l) =>
        analyserLigneAcquis(l.numero, l.cellules, correspondance, ctx, dejaVus),
      );
      return { entetes: classeur.entetes, correspondance, manquants, lignes };
    }
    if (type === 'ARRIERES') {
      const ctx = await this.contexteArrieres(db, annee);
      const dejaVus = { annees: new Map<string, number>(), recus: new Map<string, number>() };
      const lignes = classeur.lignes.map((l) =>
        analyserLigneArriere(l.numero, l.cellules, correspondance, ctx, dejaVus),
      );
      return { entetes: classeur.entetes, correspondance, manquants, lignes };
    }
    const ctx = await this.contexteEtudiants(db, annee);
    const dejaVus = { matricules: new Map<string, number>(), recus: new Map<string, number>() };
    const lignes = classeur.lignes.map((l) => analyserLigne(l.numero, l.cellules, correspondance, ctx, dejaVus));
    return { entetes: classeur.entetes, correspondance, manquants, lignes };
  }

  // Acquis historiques : étudiants par matricule et acquis non annulés déjà présents (un seul par niveau et code).
  private async contexteAcquis(db: Tx, annee: { id: string; libelle: string }): Promise<ContexteAcquis> {
    const etudiants = new Map(
      (await db.etudiant.findMany({ select: { id: true, matricule: true, noms: true, prenoms: true } })).map((e) => [
        e.matricule.toUpperCase(),
        { id: e.id, noms: e.noms, prenoms: e.prenoms },
      ]),
    );
    const existants = new Map(
      (
        await db.acquis.findMany({
          where: { annule: false },
          select: { etudiantId: true, niveau: true, code: true, anneeLibelle: true },
        })
      ).map((x) => [`${x.etudiantId}|${x.niveau}|${x.code}`, x.anneeLibelle]),
    );
    const parametres = (await this.annees.jeuReglesEnVigueur(annee.id))?.parametres;
    return {
      etudiants,
      existants,
      dettes: await this.contexteDettes(db, annee, parametres?.dettes ?? null),
      seuils: parametres?.seuilValidation ?? null,
    };
  }

  // Dettes (RG-22) : inscriptions de l'année avec leur programme, matières des maquettes de l'année par code.
  private async contexteDettes(
    db: Tx,
    annee: { id: string },
    limites: ContexteDettes['limites'],
  ): Promise<ContexteDettes> {
    const matieres = new Map<string, MatiereDette[]>();
    for (const m of await db.matiere.findMany({
      where: { ue: { formation: { anneeId: annee.id } } },
      include: { ue: { include: { formation: { include: { niveau: true } } } } },
    })) {
      const f = m.ue.formation;
      const code = m.code.toUpperCase();
      const vue: MatiereDette = {
        id: m.id,
        code,
        ueId: m.ueId,
        ueCode: m.ue.code.toUpperCase(),
        credits: m.credits.toString(),
        formationId: f.id,
        cycleId: f.niveau.cycleId,
        ordre: f.niveau.ordre,
        filiereId: f.filiereId,
        specialiteId: f.specialiteId,
      };
      matieres.set(code, [...(matieres.get(code) ?? []), vue]);
    }
    const inscriptions = new Map<string, InscriptionDette>();
    for (const i of await db.inscription.findMany({
      where: { formation: { anneeId: annee.id } },
      include: { formation: { include: { niveau: true } }, programme: { include: { matiere: true } } },
    }))
      inscriptions.set(i.etudiantId, {
        id: i.id,
        statut: i.statut,
        programmeValide: i.programmeValideParId !== null,
        formationId: i.formationId,
        cycleId: i.formation.niveau.cycleId,
        ordre: i.formation.niveau.ordre,
        filiereId: i.formation.filiereId,
        specialiteId: i.formation.specialiteId,
        matieres: new Set(i.programme.map((l) => l.matiereId)),
        dettes: i.programme
          .filter((l) => l.type === 'DETTE' && !l.annulee)
          .map((l) => ({ ueId: l.matiere.ueId, credits: l.matiere.credits.toString() })),
      });
    return { inscriptions, matieres, limites };
  }

  // Arriérés (RG-42) : toutes les années avec leurs formations et leurs droits (jeu de règles de l'année, à défaut
  // celui de l'année ouverte), inscriptions et reçus déjà en base.
  private async contexteArrieres(db: Tx, annee: { id: string; libelle: string }): Promise<ContexteArrieres> {
    const toutes = await db.anneeAcademique.findMany();
    const debut = toutes.find((x) => x.id === annee.id)!.dateDebut;
    const annees: ContexteArrieres['annees'] = new Map();
    for (const x of toutes) {
      if (x.dateDebut >= debut) {
        annees.set(x.libelle, null); // connue, mais pas antérieure : refusée ligne par ligne
        continue;
      }
      annees.set(x.libelle, {
        droits: (await this.inscriptions.regles(x.id)).droitsUniversitaires,
        formations: await this.formationsParCle(db, x.id),
      });
    }
    const etudiants = new Map(
      (
        await db.etudiant.findMany({
          select: {
            id: true,
            matricule: true,
            noms: true,
            prenoms: true,
            inscriptions: { select: { anneeLibelle: true } },
          },
        })
      ).map((e) => [
        e.matricule.toUpperCase(),
        { id: e.id, noms: e.noms, prenoms: e.prenoms, annees: new Set(e.inscriptions.map((i) => i.anneeLibelle)) },
      ]),
    );
    const recus = new Set(
      (await db.paiement.findMany({ select: { banque: true, numeroRecu: true } })).map((p) =>
        `${p.banque}|${p.numeroRecu}`.toUpperCase(),
      ),
    );
    return { annee, annees, etudiants, recus };
  }

  // Formations d'une année, retrouvées par « niveau|spécialité » (codes ou libellés).
  private async formationsParCle(db: Tx, anneeId: string): Promise<Map<string, { id: string; libelle: string }>> {
    const formations = new Map<string, { id: string; libelle: string }>();
    for (const f of await db.formation.findMany({
      where: { anneeId },
      include: { niveau: true, filiere: true, specialite: true },
    })) {
      const libelle = libelleFormation(f);
      const cibles = f.specialite ? [f.specialite.code, f.specialite.libelle] : [f.filiere.code, f.filiere.libelle];
      for (const niveau of [f.niveau.code, f.niveau.libelle])
        for (const s of cibles) formations.set(cleFormation(niveau, s), { id: f.id, libelle });
    }
    return formations;
  }

  // Inscription de l'année due et reçu de la première tranche : le solde devient l'arriéré (RG-42).
  private async ecrireArriere(tx: Tx, l: LigneArriere, auteurId: string, lotId: string): Promise<void> {
    const i = await tx.inscription.create({
      data: { etudiantId: l.etudiantId!, formationId: l.formationId!, anneeLibelle: l.anneeLibelle! },
    });
    await this.audit.ecrire(tx, {
      action: 'INSCRIPTION_CREEE',
      objet: 'Inscription',
      objetId: i.id,
      nouvelleValeur: {
        etudiantId: i.etudiantId,
        formationId: i.formationId,
        anneeLibelle: i.anneeLibelle,
        statut: i.statut,
        arriere: l.apercu.arriere.montantDu,
        lotImportId: lotId,
      },
    });
    if (l.paiement) await this.ecrirePaiement(tx, i.id, l.paiement, auteurId, lotId);
  }

  private async ecrirePaiement(
    tx: Tx,
    inscriptionId: string,
    p: PaiementImporte,
    auteurId: string,
    lotId: string,
  ): Promise<void> {
    const cree = await tx.paiement.create({ data: { inscriptionId, ...p, saisiParId: auteurId } });
    await this.audit.ecrire(tx, {
      action: 'PAIEMENT_ENREGISTRE',
      objet: 'Paiement',
      objetId: cree.id,
      nouvelleValeur: { inscriptionId, ...p, lotImportId: lotId },
    });
  }

  private async contexteNotesTd(db: Tx, matiereId: string): Promise<ContexteNotesTd> {
    const m = await this.notesTd.matiere(db, matiereId);
    const bornes = await this.notesTd.bornes(m.ue.formation.anneeId);
    const inscrits = await this.notesTd.inscrits(db, m);
    const courantes = await this.notesTd.courantes(
      db,
      m.id,
      inscrits.map((i) => i.id),
    );
    const annee = await db.inscription.findMany({
      where: { formation: { anneeId: m.ue.formation.anneeId } },
      select: { etudiantId: true, etudiant: { select: { matricule: true } } },
    });
    const acquis = await this.notesTd.acquis(
      db,
      m,
      annee.map((i) => i.etudiantId),
    );
    return {
      modeTd: m.modeTd,
      bornes,
      inscrits: new Map(
        inscrits.map((i) => [
          i.etudiant.matricule.toUpperCase(),
          {
            inscriptionId: i.id,
            noms: i.etudiant.noms,
            prenoms: i.etudiant.prenoms,
            niveau: i.formation.niveau.code,
            specialite: i.formation.specialite?.code ?? i.formation.filiere.code,
          },
        ]),
      ),
      acquis: new Set(annee.filter((i) => acquis.has(i.etudiantId)).map((i) => i.etudiant.matricule.toUpperCase())),
      inscritsAnnee: new Set(annee.map((i) => i.etudiant.matricule.toUpperCase())),
      courantes,
      controler: (courante, d) => this.notesTd.controler(m, bornes, courante, d),
    };
  }

  // Fichier pré-rempli d'une matière (RG-51) : une ligne par étudiant de la grille, notes courantes reprises.
  private async modeleNotesTd(matiereId: string, langue: Langue): Promise<Buffer> {
    const db = this.prisma.client;
    const m = await this.notesTd.matiere(db, matiereId);
    const bornes = await this.notesTd.bornes(m.ue.formation.anneeId);
    const inscrits = await this.notesTd.inscrits(db, m);
    const notes = await this.notesTd.courantes(
      db,
      m.id,
      inscrits.map((i) => i.id),
    );
    const ccSeul = m.modeTd === 'CC_SEUL';
    const t = (cle: string, p: Record<string, unknown> = {}) => traduire(`imports.notesTd.modele.${cle}`, langue, p);
    const classeur = new ExcelJS.Workbook();
    const feuille = classeur.addWorksheet(m.code.slice(0, 31));
    feuille.addRow([
      t('numero'),
      t('matricule'),
      t('nomsPrenoms'),
      t('niveau'),
      t('specialite'),
      t('matiere'),
      t('presenceParticipation', { max: bornes.presenceMax }),
      t('controleContinu', { max: ccSeul ? bornes.ccSeulMax : bornes.controleContinuMax }),
      t('total'),
      t('codeMatiere'),
      t('annee'),
      t('controle'),
    ]);
    feuille.getRow(1).font = { bold: true };
    const nombre = (d: Prisma.Decimal | null | undefined) => (d == null ? null : Number(d.toFixed(2)));
    inscrits.forEach((i, k) => {
      const n = notes.get(i.id);
      const r = k + 2;
      feuille.addRow([
        k + 1,
        i.etudiant.matricule,
        `${i.etudiant.noms} ${i.etudiant.prenoms}`.trim(),
        i.formation.niveau.code,
        i.formation.specialite?.code ?? i.formation.filiere.code,
        m.intitule,
        ccSeul ? null : nombre(n?.presenceParticipation),
        ccSeul ? null : nombre(n?.controleContinu),
        nombre(n?.total),
        m.code,
        m.ue.formation.annee.libelle,
        // CONTRÔLE (non importée) : PP + CC recalculé, à comparer avec NOTE TD/20.
        ccSeul ? null : { formula: `IF(OR(G${r}="",H${r}=""),"",G${r}+H${r})`, result: nombre(n?.total) ?? '' },
      ]);
    });
    feuille.columns.forEach((c) => (c.width = 16));
    feuille.getColumn(3).width = 36;
    feuille.getColumn(6).width = 30;
    return Buffer.from(await classeur.xlsx.writeBuffer());
  }

  private async contexteEtudiants(db: Tx, annee: { id: string; libelle: string }): Promise<ContexteEtudiants> {
    const jeu = await this.annees.jeuReglesEnVigueur(annee.id);
    if (!jeu) throw erreurs.regleMetier('erreurs.autorisations.sansJeuRegles');
    const formations = await this.formationsParCle(db, annee.id);
    const etudiants = new Map<string, ContexteEtudiants['etudiants'] extends Map<string, infer V> ? V : never>();
    // Reprise d'une année antérieure : la fiche de ces étudiants vient d'une année plus récente.
    const plusRecents = new Set(
      (
        await db.inscription.findMany({
          where: { anneeLibelle: { gt: annee.libelle } },
          distinct: ['etudiantId'],
          select: { etudiantId: true },
        })
      ).map((i) => i.etudiantId),
    );
    for (const e of await db.etudiant.findMany({
      include: {
        inscriptions: {
          where: { anneeLibelle: annee.libelle },
          include: { paiements: true, _count: { select: { programme: true } } },
        },
      },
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
        anneePosterieure: plusRecents.has(e.id),
        inscription: i
          ? {
              id: i.id,
              formationId: i.formationId,
              droitsPayes: droitsPayes(i.paiements),
              statut: i.statut,
              programmeGenere: i._count.programme > 0,
            }
          : null,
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
      const appliquees = l.differences.filter((d) => d.appliquee && d.champ !== 'statut'); // statut : sur l'inscription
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
        data: {
          etudiantId,
          formationId: l.formationId!,
          anneeLibelle,
          statut: l.statutInscription!,
          fraisMedicaux: l.fraisAnnee ?? 'NON_PAYES',
        },
      });
      inscriptionId = i.id;
      await this.audit.ecrire(tx, {
        action: 'INSCRIPTION_CREEE',
        objet: 'Inscription',
        objetId: i.id,
        nouvelleValeur: {
          formationId: l.formationId,
          anneeLibelle,
          statut: i.statut,
          fraisMedicaux: i.fraisMedicaux,
          lotImportId: lotId,
        },
      });
    } else if (l.fraisAnnee) {
      // Donnée financière : modifiée et journalisée seulement si la valeur change (invariant 2).
      const avant = await tx.inscription.findUniqueOrThrow({
        where: { id: inscriptionId },
        select: { fraisMedicaux: true },
      });
      if (avant.fraisMedicaux !== l.fraisAnnee) {
        await tx.inscription.update({ where: { id: inscriptionId }, data: { fraisMedicaux: l.fraisAnnee } });
        await this.audit.ecrire(tx, {
          action: 'INSCRIPTION_MODIFIEE',
          objet: 'Inscription',
          objetId: inscriptionId,
          ancienneValeur: { fraisMedicaux: avant.fraisMedicaux },
          nouvelleValeur: { fraisMedicaux: l.fraisAnnee, lotImportId: lotId },
          motif: `Import ${lotId}`,
        });
      }
    }
    if (l.changementStatut) {
      // Programme généré entre-temps : rien n'est écrit, une nouvelle analyse est demandée.
      const n = await tx.inscription.updateMany({
        where: { id: inscriptionId, programme: { none: {} } },
        data: { statut: l.statutInscription! },
      });
      if (n.count === 0) throw erreurs.regleMetier('erreurs.imports.aReanalyser');
      await this.audit.ecrire(tx, {
        action: 'INSCRIPTION_MODIFIEE',
        objet: 'Inscription',
        objetId: inscriptionId,
        ancienneValeur: { statut: l.differences.find((d) => d.champ === 'statut')!.ancienne },
        nouvelleValeur: { statut: l.statutInscription, lotImportId: lotId },
        motif: `Import ${lotId}`,
      });
    }
    for (const p of l.paiements ?? []) await this.ecrirePaiement(tx, inscriptionId, p, auteurId, lotId);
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
    const type = lot.type as TypeImportDisponible;
    const def = DEFINITIONS[type];
    const rapport = (lot.rapport ?? {}) as Partial<RapportLot>;
    const t = (m: { cle: string; params?: Record<string, unknown> }) => traduire(m.cle, langue, this.params(m.params));
    const colonne = (champ: string) => traduire(`${def.cle}.colonnes.${champ}`, langue);
    const auteur = await this.prisma.client.utilisateur.findUnique({ where: { id: lot.auteurId } });
    return {
      id: lot.id,
      type,
      matiereId: lot.matiereId,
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
      champsAttendus: def.champs.map((c) => ({
        champ: c.champ,
        obligatoire: c.obligatoire,
        libelle: colonne(c.champ),
      })),
      // Un champ manquant, ou des groupes alternatifs « a+b | c » : chaque champ est traduit.
      manquants: (rapport.manquants ?? []).map((c) =>
        c
          .split(' | ')
          .map((groupe) => groupe.split('+').map(colonne).join(' + '))
          .join(' | '),
      ),
      tacheId: null,
      parametrage: lot.type === 'PARAMETRAGE' ? this.parametrage.vue(lot) : null,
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
