// Paramétrage par modèle Excel (É-27, F-71, RG-45, I1-13) : génération du classeur (vide ou pré-rempli), analyse
// d'un classeur rechargé (aucune écriture), application en UNE transaction dans l'ordre des dépendances, rapport
// annoté. L'import passe par le cadre des imports (É-05, type PARAMETRAGE) : dépôt, consultation, exécution,
// abandon. Chaque élément créé, modifié ou désactivé est journalisé (PARAMETRAGE_IMPORTE, ancienne et nouvelle
// valeur) ; ce qui exige une validation à l'écran l'exige aussi après import (RG-45 § 5) : jeu de règles soumis
// (EN_ATTENTE, validé par RE), affectations PROPOSEE et profils RE / SJ en attente de RF.
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Inject, Injectable } from '@nestjs/common';
import type {
  ApercuModeleParametrage,
  FeuilleParametrage,
  ModeleParametrageRequete,
  RapportParametrage,
} from '@fseg/contrats';
import { Prisma, type LotImport } from '../../generated/prisma/client.js';
import { AuditService } from '../../audit/audit.service.js';
import { contexteCourant } from '../../commun/contexte.js';
import { erreurs } from '../../commun/erreurs.js';
import { traduire, type Langue } from '../../commun/i18n.js';
import { ComptesService } from '../../comptes/comptes.service.js';
import { HabilitationsService } from '../../comptes/habilitations.service.js';
import { hacherMotDePasse } from '../../comptes/mot-de-passe.js';
import { CONFIG, type Config } from '../../config/config.js';
import { AnneesService } from '../../parametrage/annees.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  aplatir,
  analyser,
  celluleRegle,
  type AnalyseParametrage,
  type ContexteParametrage,
  type LigneAnalysee,
} from './analyse.js';
import {
  annoterClasseur,
  FEUILLES,
  genererClasseur,
  libelleColonne,
  lireClasseurParametrage,
  type ContenuClasseur,
  type ValeurEcrite,
} from './modele.js';

type Tx = Prisma.TransactionClient;
type Client = Tx | PrismaService['client'];

const intitule = (f: { niveau: { code: string }; filiere: { code: string }; specialite: { code: string } | null }) =>
  `${f.niveau.code} ${f.specialite?.code ?? f.filiere.code}`;
const jour = (d: Date) => d.toISOString().slice(0, 10);
const dateUtc = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

@Injectable()
export class ParametrageFichierService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
    private readonly habilitations: HabilitationsService,
    private readonly comptes: ComptesService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  private profils(): string[] {
    return contexteCourant()?.profils ?? [];
  }

  // ─── Contexte de l'année ───

  async contexte(db: Client, anneeId: string): Promise<ContexteParametrage> {
    const annee = await db.anneeAcademique.findUniqueOrThrow({ where: { id: anneeId } });
    const [niveaux, filieres, specialites, formations, enseignants, comptes, jeux] = await Promise.all([
      db.niveau.findMany({ include: { cycle: true } }),
      db.filiere.findMany(),
      db.specialite.findMany(),
      db.formation.findMany({
        where: { anneeId },
        include: {
          niveau: true,
          filiere: true,
          specialite: true,
          ues: { include: { matieres: { include: { affectations: { include: { enseignant: true } } } } } },
        },
      }),
      db.enseignant.findMany({
        include: { affectations: { where: { statut: { in: ['PROPOSEE', 'VALIDEE'] }, dateFin: null } } },
      }),
      db.utilisateur.findMany({ include: { roles: { where: { actif: true } } } }),
      db.jeuRegles.findMany({ where: { anneeId }, orderBy: { version: 'desc' } }),
    ]);
    const ctx: ContexteParametrage = {
      annee,
      niveaux: new Map(niveaux.map((n) => [n.code, n])),
      filieres: new Map(filieres.map((f) => [f.code, f])),
      specialites: new Map(specialites.map((s) => [s.code, s])),
      formations: new Map(),
      ues: new Map(),
      matieres: new Map(),
      semestresVerrouilles: new Set(),
      jeu: { parametres: null, enCours: null },
      enseignants: new Map(
        enseignants.map((e) => [e.code, { ...e, affectationsActives: e.affectations.map((a) => a.id) }]),
      ),
      affectations: new Map(),
      responsables: new Map(),
      comptes: new Map(
        comptes.map((u) => [
          u.identifiant,
          {
            id: u.id,
            nom: u.nom,
            prenoms: u.prenoms,
            courriel: u.courriel,
            telephone: u.telephone,
            supprime: u.statut === 'SUPPRIME',
            profils: u.roles.map((r) => r.profil),
          },
        ]),
      ),
    };
    for (const f of formations) {
      const nom = intitule(f);
      ctx.formations.set(nom, f.id);
      for (const u of f.ues) {
        const ueCle = `${nom}|${u.code}`;
        ctx.ues.set(ueCle, { ...u, credits: u.credits.toString() });
        for (const m of u.matieres) {
          ctx.matieres.set(`${ueCle}|${m.code}`, { ...m, ueCle, credits: m.credits.toString() });
          for (const a of m.affectations) {
            if (!['PROPOSEE', 'VALIDEE'].includes(a.statut) || a.dateFin) continue;
            const cle = [nom, m.code, a.enseignant.code, a.role, a.groupeTd ?? ''].join('|');
            ctx.affectations.set(cle, {
              id: a.id,
              statut: a.statut as 'PROPOSEE' | 'VALIDEE',
              dateDebut: jour(a.dateDebut),
            });
            if (a.role === 'RESPONSABLE' && a.statut === 'VALIDEE')
              ctx.responsables.set(m.id, {
                affectationId: a.id,
                nom: `${a.enseignant.prenoms} ${a.enseignant.nom}`.trim(),
                depuis: jour(a.dateDebut).split('-').reverse().join('/'),
              });
          }
        }
      }
    }
    for (const s of [1, 2]) if (await this.annees.notesExistent(anneeId, s, db)) ctx.semestresVerrouilles.add(s);
    const enVigueur = jeux.find((j) => j.statut === 'VALIDE' && j.dateEffet <= new Date()) ?? jeux[0];
    ctx.jeu = {
      parametres: (enVigueur?.parametres as Record<string, unknown> | undefined) ?? null,
      enCours: jeux.find((j) => j.statut !== 'VALIDE')?.version ?? null,
    };
    return ctx;
  }

  // ─── Génération (GET /parametrage/modele) ───

  async generer(r: ModeleParametrageRequete): Promise<{ contenu: Buffer; nom: string }> {
    const annee = await this.annees.anneeOuOuverte(r.annee);
    const langue: Langue = (r.langue?.toUpperCase() as Langue | undefined) ?? contexteCourant()?.langue ?? 'FR';
    const ctx = await this.contexte(this.prisma.client, annee.id);
    const feuilles = (r.feuilles ?? FEUILLES.map((f) => f.feuille)) as FeuilleParametrage[];
    const plein = r.contenu === 'ACTUEL';
    const contenu: ContenuClasseur = {
      annee: { id: annee.id, libelle: annee.libelle },
      langue,
      listes: {
        niveaux: [...ctx.niveaux.keys()].sort(),
        filieres: [...ctx.filieres.keys()].sort(),
        specialites: [...ctx.specialites.keys()].sort(),
        formations: [...ctx.formations.keys()].sort(),
        semestres: ['1', '2'],
        modesTd: ['PRESENCE_ET_CC', 'CC_SEUL'],
        ouiNon: [traduire('parametrage.oui', langue), traduire('parametrage.non', langue)],
        roles: ['RESPONSABLE', 'CO_INTERVENANT', 'CHARGE_TD'],
        profils: [...this.habilitations.profils, ...Object.keys(this.habilitations.profilsComposes())],
      },
      feuilles: feuilles.map((feuille) => ({
        feuille,
        lignes: plein ? this.lignesActuelles(feuille, ctx, langue) : [],
      })),
    };
    const fichier = await genererClasseur(contenu);
    await this.audit.ecrireSeul({
      action: 'MODELE_PARAMETRAGE_GENERE',
      objet: 'AnneeAcademique',
      objetId: annee.id,
      nouvelleValeur: { contenu: r.contenu, feuilles, langue },
    });
    return { contenu: fichier, nom: `parametrage-${annee.libelle}.xlsx` };
  }

  // ─── Aperçu (GET /parametrage/modele/apercu) ───

  // Ce que contiendra le classeur demandé : colonnes (libellé dans la langue choisie, nature, couleur dans Excel),
  // nombre de lignes et les premières lignes réelles du paramétrage ; les colonnes calculées restent vides (Excel les
  // calcule). Lecture seule, sans journal : seul le téléchargement du classeur est journalisé.
  async apercu(r: ModeleParametrageRequete, nombre = 5): Promise<ApercuModeleParametrage> {
    const annee = await this.annees.anneeOuOuverte(r.annee);
    const langue: Langue = (r.langue?.toUpperCase() as Langue | undefined) ?? contexteCourant()?.langue ?? 'FR';
    const ctx = r.contenu === 'ACTUEL' ? await this.contexte(this.prisma.client, annee.id) : null;
    const choisies = new Set(r.feuilles ?? FEUILLES.map((f) => f.feuille));
    const texte = (v: ValeurEcrite | undefined): string =>
      v === null || v === undefined ? '' : v instanceof Date ? jour(v).split('-').reverse().join('/') : String(v);
    return {
      annee: annee.libelle,
      feuilles: FEUILLES.filter((d) => choisies.has(d.feuille)).map((d) => {
        const lignes = ctx ? this.lignesActuelles(d.feuille, ctx, langue) : [];
        return {
          feuille: d.feuille,
          nom: d.nom,
          colonnes: d.colonnes.map((c) => ({
            libelle: libelleColonne(c.cle, langue),
            nature: c.nature,
            obligatoire: c.nature === 'obligatoire' || !!c.obligatoire,
          })),
          total: lignes.length,
          lignes: lignes
            .slice(0, nombre)
            .map((l) => d.colonnes.map((c) => (c.nature === 'calculee' ? '' : texte(l[c.cle])))),
        };
      }),
    };
  }

  private lignesActuelles(f: FeuilleParametrage, ctx: ContexteParametrage, langue: Langue) {
    const on = (b: boolean) => traduire(b ? 'parametrage.oui' : 'parametrage.non', langue);
    const lignes: Record<string, ValeurEcrite>[] = [];
    const trier = <T>(m: Map<string, T>) => [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
    if (f === 'FORMATIONS')
      for (const [nom] of trier(ctx.formations)) {
        const [niveau, cible] = nom.split(' ') as [string, string];
        const specialite = ctx.specialites.get(cible);
        const filiere = specialite
          ? [...ctx.filieres.values()].find((x) => x.id === specialite.filiereId)!.code
          : cible;
        lignes.push({ niveau, filiere, specialite: specialite ? cible : null });
      }
    if (f === 'UE')
      for (const [cle, u] of trier(ctx.ues)) {
        const [formation, code] = cle.split('|');
        lignes.push({
          formation: formation!,
          code: code!,
          intitule: u.intitule,
          intituleEn: u.intituleEn,
          semestre: u.semestre,
          credits: Number(u.credits),
        });
      }
    if (f === 'MATIERES')
      for (const [cle, m] of trier(ctx.matieres)) {
        const [formation, ue, code] = cle.split('|');
        lignes.push({
          formation: formation!,
          ue: ue!,
          code: code!,
          intitule: m.intitule,
          intituleEn: m.intituleEn,
          credits: Number(m.credits),
          poidsEe: m.poidsEe,
          poidsTd: m.poidsTd,
          poidsTpe: m.poidsTpe,
          modeTd: m.modeTd,
        });
      }
    if (f === 'REGLES')
      for (const [parametre, valeur] of aplatir(ctx.jeu.parametres))
        lignes.push({ parametre, valeur: celluleRegle(valeur) });
    if (f === 'ENSEIGNANTS')
      for (const [code, e] of trier(ctx.enseignants))
        lignes.push({
          code,
          nom: e.nom,
          prenoms: e.prenoms,
          grade: e.grade,
          departement: e.departement,
          telephone: e.telephone,
          courriel: e.courriel,
          actif: on(e.actif),
        });
    if (f === 'AFFECTATIONS')
      for (const [cle, a] of trier(ctx.affectations)) {
        const [formation, matiere, enseignant, role, groupeTd] = cle.split('|');
        lignes.push({
          formation: formation!,
          matiere: matiere!,
          enseignant: enseignant!,
          role: role!,
          groupeTd: groupeTd || null,
          dateDebut: dateUtc(a.dateDebut),
          actif: on(true),
        });
      }
    if (f === 'COMPTES')
      for (const [identifiant, u] of trier(ctx.comptes))
        if (!u.supprime)
          lignes.push({
            identifiant,
            nom: u.nom,
            prenoms: u.prenoms || null,
            courriel: u.courriel,
            telephone: u.telephone,
            profils: [...u.profils].sort().join(', ') || null,
          });
    return lignes;
  }

  // ─── Dépôt et analyse (POST /imports, type PARAMETRAGE) ───

  async deposer(fichier: { originalname: string; buffer: Buffer }): Promise<LotImport> {
    if (!/\.xlsx$/i.test(fichier.originalname))
      throw erreurs.regleMetier('erreurs.parametrage.structure', undefined, 'fichier');
    const lu = await lireClasseurParametrage(fichier.buffer);
    const annee = await this.prisma.client.anneeAcademique.findUnique({ where: { id: lu.anneeId } });
    if (!annee) throw erreurs.regleMetier('erreurs.parametrage.anneeInconnue', undefined, 'fichier');
    this.annees.exigerModifiable(annee);
    const analyse = analyser(
      lu.versionModele,
      lu.feuilles,
      await this.contexte(this.prisma.client, annee.id),
      this.profils(),
      this.habilitations,
    );
    const compte = this.compter(analyse);
    const lot = await this.prisma.client.lotImport.create({
      data: {
        type: 'PARAMETRAGE',
        nomFichier: fichier.originalname,
        fichierChemin: '',
        mappingColonnes: {},
        rapport: JSON.parse(JSON.stringify(analyse)) as Prisma.InputJsonValue,
        anneeId: annee.id,
        versionModele: lu.versionModele,
        empreinteFichier: createHash('sha256').update(fichier.buffer).digest('hex'),
        lignesAcceptees: compte.lignes - compte.erreurs,
        lignesRejetees: compte.erreurs,
        auteurId: contexteCourant()!.utilisateurId!,
      },
    });
    const dossier = join(this.config.CHEMIN_STOCKAGE, 'imports');
    await mkdir(dossier, { recursive: true });
    const chemin = join(dossier, `${lot.id}.xlsx`);
    await writeFile(chemin, fichier.buffer, { mode: 0o600 });
    return this.prisma.client.lotImport.update({ where: { id: lot.id }, data: { fichierChemin: chemin } });
  }

  private compter(a: AnalyseParametrage) {
    const lignes = a.feuilles.flatMap((f) => f.lignes);
    const n = (s: string) => lignes.filter((l) => l.statut === s).length;
    return {
      feuilles: a.feuilles.filter((f) => f.statut === 'TRAITEE').length,
      lignes: lignes.length,
      creations: n('CREATION'),
      modifications: n('MODIFICATION'),
      desactivations: n('DESACTIVATION'),
      inchangees: n('INCHANGEE'),
      erreurs: n('ERREUR'),
    };
  }

  // Rapport servi à l'interface : messages traduits dans la langue de l'utilisateur.
  vue(lot: LotImport): RapportParametrage | null {
    const a = lot.rapport as unknown as AnalyseParametrage;
    if (!a?.feuilles) return null;
    const langue = contexteCourant()?.langue ?? 'FR';
    const totaux = this.compter(a);
    const lignes = (f: AnalyseParametrage['feuilles'][number]) => f.lignes;
    const tout = a.feuilles.flatMap(lignes);
    const validations: RapportParametrage['validationsDemandees'] = [];
    const feuille = (x: FeuilleParametrage) => a.feuilles.find((f) => f.feuille === x)?.lignes ?? [];
    if (feuille('REGLES').some((l) => l.statut === 'CREATION' || l.statut === 'MODIFICATION'))
      validations.push('JEU_REGLES');
    if (feuille('AFFECTATIONS').some((l) => l.statut === 'CREATION')) validations.push('AFFECTATIONS');
    if (
      feuille('COMPTES').some((l) =>
        this.habilitations.validationRfDemandee(
          ((l.donnees.profils as string[] | undefined) ?? []).flatMap(
            (p) => this.habilitations.profilsComposes()[p] ?? [p],
          ),
        ),
      )
    )
      validations.push('PROFILS');
    return {
      versionModele: a.versionModele,
      annee: a.annee,
      totaux,
      validationsDemandees: validations,
      applicable: !tout.some((l) => l.statut === 'ERREUR'),
      feuilles: a.feuilles.map((f) => {
        const n = (s: string) => f.lignes.filter((l) => l.statut === s).length;
        return {
          feuille: f.feuille,
          nom: f.nom,
          fonction: f.fonction,
          statut: f.statut,
          compteurs: {
            creations: n('CREATION'),
            modifications: n('MODIFICATION'),
            desactivations: n('DESACTIVATION'),
            inchangees: n('INCHANGEE'),
            erreurs: n('ERREUR'),
          },
          lignes: f.lignes.map((l) => ({
            ligne: l.ligne,
            cle: l.cle,
            statut: l.statut,
            differences: l.differences,
            erreurs: l.problemes.map((p) => ({
              colonne: p.colonne,
              message: traduire(p.cle, langue, { colonne: p.colonne ?? '', ...(p.params ?? {}) }),
            })),
          })),
        };
      }),
    };
  }

  // GET /imports/{id}/rapport : le classeur d'origine avec la colonne « Résultat de l'analyse ».
  async rapportFichier(lot: LotImport, langue: Langue): Promise<Buffer> {
    const vue = this.vue(lot);
    if (!vue) throw erreurs.regleMetier('erreurs.parametrage.rienAAppliquer');
    const resultats = new Map<string, Map<number, string>>();
    for (const f of vue.feuilles) {
      if (f.statut === 'ABSENTE') continue;
      const m = new Map<number, string>();
      if (f.statut === 'IGNOREE') m.set(2, traduire('parametrage.resultat.IGNOREE', langue));
      for (const l of f.lignes) {
        const statut = traduire(`parametrage.resultat.${l.statut}`, langue);
        const detail = l.erreurs.length
          ? l.erreurs.map((e) => e.message).join(' ; ')
          : l.differences.map((d) => `${d.champ} : ${d.ancienne ?? '—'} → ${d.nouvelle ?? '—'}`).join(' ; ');
        m.set(l.ligne, detail ? `${statut} : ${detail}` : statut);
      }
      resultats.set(f.nom, m);
    }
    return annoterClasseur(await readFile(lot.fichierChemin), resultats, langue);
  }

  // ─── Application (POST /imports/{id}/executer) ───

  // Refait l'analyse sur l'état courant de la base, dans la transaction : si elle diffère de l'aperçu, ou si une
  // erreur subsiste, rien n'est écrit (RG-45 § 4).
  async appliquer(tx: Tx, lot: LotImport): Promise<{ acceptees: number; rejetees: number }> {
    const avant = lot.rapport as unknown as AnalyseParametrage;
    const lu = await lireClasseurParametrage(await readFile(lot.fichierChemin));
    const a = analyser(
      lu.versionModele,
      lu.feuilles,
      await this.contexte(tx, lot.anneeId!),
      this.profils(),
      this.habilitations,
    );
    const signature = (x: AnalyseParametrage) =>
      x.feuilles
        .map((f) => `${f.feuille}:${f.statut}:${f.lignes.map((l) => `${l.ligne}=${l.statut}`).join(',')}`)
        .join(';');
    if (a.feuilles.some((f) => f.lignes.some((l) => l.statut === 'ERREUR')))
      throw erreurs.regleMetier('erreurs.parametrage.erreursPresentes');
    if (signature(a) !== signature(avant)) throw erreurs.regleMetier('erreurs.imports.aReanalyser');

    const ctx = await this.contexte(tx, lot.anneeId!);
    const auteur = contexteCourant()!.utilisateurId!;
    const motif = traduire('parametrage.motif', contexteCourant()?.langue ?? 'FR', { lot: lot.id });
    const journal = (objet: string, objetId: string, ancienneValeur: unknown, nouvelleValeur: unknown) =>
      this.audit.ecrire(tx, { action: 'PARAMETRAGE_IMPORTE', objet, objetId, ancienneValeur, nouvelleValeur, motif });
    const lignes = (f: FeuilleParametrage) =>
      (a.feuilles.find((x) => x.feuille === f)?.lignes ?? []).filter((l) => l.statut !== 'INCHANGEE');
    const diff = (l: LigneAnalysee) => ({
      avant: Object.fromEntries(l.differences.map((d) => [d.champ, d.ancienne])),
      apres: Object.fromEntries(l.differences.map((d) => [d.champ, d.nouvelle])),
    });

    // Formations
    const formations = new Map(ctx.formations);
    for (const l of lignes('FORMATIONS')) {
      const d = l.donnees as { niveau: string; filiere: string; specialite: string | null };
      const data = {
        anneeId: ctx.annee.id,
        niveauId: ctx.niveaux.get(d.niveau)!.id,
        filiereId: ctx.filieres.get(d.filiere)!.id,
        specialiteId: d.specialite ? ctx.specialites.get(d.specialite)!.id : null,
      };
      const f = await tx.formation.create({ data });
      formations.set(l.cle, f.id);
      await journal('Formation', f.id, null, { ...data, formation: l.cle });
    }
    // UE
    const ues = new Map([...ctx.ues].map(([k, u]) => [k, u.id]));
    for (const l of lignes('UE')) {
      const { formation, ...d } = l.donnees as {
        formation: string;
        code: string;
        intitule: string;
        intituleEn: string | null;
        semestre: number;
        credits: string;
      };
      const formationId = formations.get(formation)!;
      if (l.statut === 'CREATION') {
        const u = await tx.ue.create({ data: { formationId, ...d } });
        ues.set(l.cle, u.id);
        await journal('Ue', u.id, null, { formation, ...d });
      } else {
        await tx.ue.update({ where: { id: l.existantId! }, data: { ...d, version: { increment: 1 } } });
        await journal('Ue', l.existantId!, diff(l).avant, diff(l).apres);
      }
      await tx.formation.update({
        where: { id: formationId },
        data: { maquetteValideeLe: null, maquetteValideeParId: null },
      });
    }
    // Matières
    const matieres = new Map<string, string>(); // « formation|code » → id
    for (const [cle, m] of ctx.matieres) matieres.set(`${cle.split('|')[0]}|${cle.split('|')[2]}`, m.id);
    for (const l of lignes('MATIERES')) {
      const { formation, ue, ...d } = l.donnees as {
        formation: string;
        ue: string;
        code: string;
        intitule: string;
        intituleEn: string | null;
        credits: string;
        poidsEe: number;
        poidsTd: number;
        poidsTpe: number;
        modeTd: 'PRESENCE_ET_CC' | 'CC_SEUL';
      };
      const data = { ...d, avecTd: d.poidsTd > 0 };
      if (l.statut === 'CREATION') {
        const m = await tx.matiere.create({ data: { ueId: ues.get(`${formation}|${ue}`)!, ...data } });
        matieres.set(`${formation}|${d.code}`, m.id);
        await journal('Matiere', m.id, null, { formation, ue, ...d });
      } else {
        await tx.matiere.update({ where: { id: l.existantId! }, data: { ...data, version: { increment: 1 } } });
        await journal('Matiere', l.existantId!, diff(l).avant, diff(l).apres);
      }
      await tx.formation.update({
        where: { id: formations.get(formation)! },
        data: { maquetteValideeLe: null, maquetteValideeParId: null },
      });
    }
    // Règles : nouvelle version soumise à la validation de RE (jamais de modification d'une version existante).
    if (lignes('REGLES').length) {
      const dernier = await tx.jeuRegles.findFirst({ where: { anneeId: ctx.annee.id }, orderBy: { version: 'desc' } });
      const j = await tx.jeuRegles.create({
        data: {
          anneeId: ctx.annee.id,
          version: (dernier?.version ?? 0) + 1,
          parametres: a.parametres as Prisma.InputJsonValue,
          dateEffet: new Date(),
          statut: 'EN_ATTENTE',
          soumisParId: auteur,
          soumisLe: new Date(),
          creeParId: auteur,
        },
      });
      await journal('JeuRegles', j.id, null, {
        version: j.version,
        statut: 'EN_ATTENTE',
        modifications: lignes('REGLES').flatMap((l) => l.differences),
      });
    }
    // Enseignants
    const enseignants = new Map([...ctx.enseignants].map(([k, e]) => [k, e.id]));
    for (const l of lignes('ENSEIGNANTS')) {
      const d = l.donnees as {
        code: string;
        nom: string;
        prenoms: string;
        grade: string | null;
        departement: string | null;
        telephone: string | null;
        courriel: string | null;
        actif: boolean;
      };
      const { code, ...data } = d;
      if (l.statut === 'CREATION') {
        const e = await tx.enseignant.create({ data: { code, ...data } });
        enseignants.set(code, e.id);
        await journal('Enseignant', e.id, null, l.donnees);
      } else {
        await tx.enseignant.update({ where: { id: l.existantId! }, data: { ...data, version: { increment: 1 } } });
        await journal('Enseignant', l.existantId!, diff(l).avant, diff(l).apres);
      }
    }
    // Affectations : créées PROPOSEE (validation par RF) ; « Actif = N » annule une proposition, clôture une
    // affectation validée.
    for (const l of lignes('AFFECTATIONS')) {
      const d = l.donnees as {
        formation: string;
        matiere: string;
        enseignant: string;
        role: 'RESPONSABLE' | 'CO_INTERVENANT' | 'CHARGE_TD';
        groupeTd: string | null;
        dateDebut: string;
        statutActuel?: string;
      };
      if (l.statut === 'DESACTIVATION') {
        const valide = d.statutActuel === 'VALIDEE';
        const data = valide
          ? { statut: 'CLOTUREE' as const, dateFin: new Date(), motif }
          : { statut: 'ANNULEE' as const, motif };
        await tx.affectationEnseignement.update({
          where: { id: l.existantId! },
          data: { ...data, version: { increment: 1 } },
        });
        await journal('AffectationEnseignement', l.existantId!, { statut: d.statutActuel }, { statut: data.statut });
        continue;
      }
      const af = await tx.affectationEnseignement.create({
        data: {
          matiereId: matieres.get(`${d.formation}|${d.matiere}`)!,
          enseignantId: enseignants.get(d.enseignant)!,
          role: d.role,
          groupeTd: d.groupeTd,
          dateDebut: dateUtc(d.dateDebut),
          creeParId: auteur,
        },
      });
      await journal('AffectationEnseignement', af.id, null, { ...d, statut: 'PROPOSEE' });
    }
    // Comptes : sans mot de passe utilisable (ADM en génère un provisoire depuis É-20) ; profils ajoutés seulement.
    for (const l of lignes('COMPTES')) {
      const d = l.donnees as {
        identifiant: string;
        nom: string;
        prenoms: string;
        courriel: string | null;
        telephone: string | null;
        profils: string[];
      };
      let id = l.existantId;
      if (l.statut === 'CREATION') {
        const u = await tx.utilisateur.create({
          data: {
            identifiant: d.identifiant,
            nom: d.nom,
            prenoms: d.prenoms,
            courriel: d.courriel,
            telephone: d.telephone,
            motDePasseHash: await hacherMotDePasse(randomBytes(32).toString('base64url')),
            doitChangerMotDePasse: true,
          },
        });
        id = u.id;
        await journal('Utilisateur', u.id, null, { identifiant: d.identifiant, nom: d.nom, prenoms: d.prenoms });
      } else {
        const champs = l.differences.filter((x) => x.champ !== 'profils');
        if (champs.length) {
          await tx.utilisateur.update({
            where: { id: id! },
            data: {
              nom: d.nom,
              prenoms: d.prenoms,
              courriel: d.courriel,
              telephone: d.telephone,
              version: { increment: 1 },
            },
          });
          await journal('Utilisateur', id!, diff(l).avant, diff(l).apres);
        }
      }
      for (const profil of d.profils) await this.comptes.affecterDans(tx, id!, { profil });
    }
    const tout = a.feuilles.flatMap((f) => f.lignes);
    return { acceptees: tout.length, rejetees: 0 };
  }
}
