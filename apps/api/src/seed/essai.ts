// Jeu d'essai (`pnpm db:seed:essai`) : s'ajoute au jeu de développement (semer.ts) pour un essai
// d'utilisation par l'équipe métier. Il apporte :
//   - 305 étudiants FICTIFS sur tous les niveaux (L1, L2, L3 de chaque spécialité, M1 et M2 des spécialités de
//     Master), dont des redoublants et des passages conditionnels avec leurs acquis historiques (RG-20, RG-22) ;
//   - des comptes nominatifs : deux par profil de habilitations.yaml, un par profil composé, un par enseignant ;
//   - des maquettes de M2 FICTIVES (aucune maquette de M2 fournie par la FSEG) ;
//   - des enseignants responsables de toutes les matières de l'année (RG-40).
// L'activité de l'année (programmes, notes de TD, sessions, copies, notes, calcul, éditions) est jouée ensuite par
// l'API, comme par les écrans (essai-scenario.ts).
// Idempotent comme le jeu de développement : chaque élément est retrouvé par sa clé métier et créé s'il manque.
// Les profils viennent de habilitations.yaml, jamais du code (invariant 11). Refusé en production.
import type { Prisma, PrismaClient } from '../generated/prisma/client.js';
import { hacherMotDePasse } from '../comptes/mot-de-passe.js';
import { lireHabilitations, type Habilitations } from './habilitations.js';
import {
  derniersNumerosEssai,
  ENSEIGNANTS,
  etudiantsEssai,
  MAQUETTES_M2_FICTIVES,
  PERSONNEL,
  SPECIALITES_MASTER,
  type EtudiantEssai,
  type NiveauEssai,
} from './essai-donnees.js';
import { SPECIALITES } from './referentiel.js';
import { ANNEE, semerMoratoire, semerPaiements, trouverOuCreer } from './semer.js';

type Tx = Prisma.TransactionClient;

export interface OptionsEssai {
  racine: string;
  hacher: () => Promise<string>; // hachage du mot de passe commun, appelé pour chaque compte créé
}

export interface CompteEssai {
  identifiant: string;
  nom: string;
  prenoms: string;
  profils: string[];
}

export interface BilanEssai {
  etudiants: Record<NiveauEssai, number>;
  comptes: CompteEssai[];
  enseignants: number;
  affectations: number;
  acquis: number;
  paiements: number;
}

const DEBUT_ANNEE = new Date('2026-10-01');

export async function semerEssai(prisma: PrismaClient, options: OptionsEssai): Promise<BilanEssai> {
  return prisma.$transaction((tx) => semerEssaiDans(tx, options), { timeout: 300_000 });
}

// Dans une transaction ouverte : le test l'appelle dans une transaction qu'il annule, pour laisser la base intacte.
export async function semerEssaiDans(tx: Tx, options: OptionsEssai): Promise<BilanEssai> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error("Le jeu d'essai ne se charge jamais en production (NODE_ENV=production).");
  }
  const annee = await tx.anneeAcademique.findUnique({ where: { libelle: ANNEE } });
  if (!annee) throw new Error(`Année ${ANNEE} absente : charger d'abord le jeu de développement (pnpm db:seed).`);
  const h = lireHabilitations(options.racine);

  const comptes = comptesEssai(h);
  const ids = await semerComptes(tx, h, comptes, options.hacher);
  // Auteur et valideur de chaque opération : le premier compte du profil qui a le droit (habilitations.yaml).
  const premier = new Map<string, string>();
  for (const c of comptes) for (const p of c.profils) if (!premier.has(p)) premier.set(p, ids.get(c.identifiant)!);
  const par = (fonction: string, droit: 'E' | 'V') => premier.get(h.profilAyantDroit(fonction, droit))!;

  const formations = await semerFormationsMaster(tx, annee.id);
  await semerMaquettesM2(tx, formations);
  const affectations = await semerEnseignants(tx, h, annee.id, ids, par('F-67', 'E'), par('F-67', 'V'));

  const effectifs: Record<NiveauEssai, number> = { L1: 0, L2: 0, L3: 0, M1: 0, M2: 0 };
  const uesParFormation = new Map<string, { code: string; credits: string }[]>();
  let paiements = 0;
  let acquis = 0;
  for (const e of etudiantsEssai()) {
    const formationId = formations.get(`${e.niveau}|${e.specialite ?? '-'}`);
    if (!formationId) throw new Error(`Formation absente pour ${e.niveau} ${e.specialite ?? ''}`);
    const inscriptionId = await semerEtudiant(tx, e, formationId);
    paiements += await semerPaiements(
      tx,
      { matricule: e.matricule, paiement: e.paiement, ancien: !e.nouveau, fraisMedicauxPayes: e.fraisMedicauxPayes },
      inscriptionId,
      par('F-12', 'E'),
      par('F-13', 'V'),
    );
    if ('moratoire' in e.paiement)
      await semerMoratoire(
        tx,
        e,
        inscriptionId,
        par('F-61', 'E'),
        e.paiement.moratoire === 'VALIDE' ? par('F-61', 'V') : null,
      );
    acquis += await semerAcquis(tx, e, formations, uesParFormation, par('F-59', 'E'), par('F-59', 'V'));
    effectifs[e.niveau] += 1;
  }

  // Compteur des matricules (RG-34) : jamais en dessous du dernier numéro du jeu.
  for (const [cle, dernier] of Object.entries(derniersNumerosEssai())) {
    const c = await tx.compteurMatricule.upsert({ where: { cle }, update: {}, create: { cle, dernier } });
    if (c.dernier < dernier) await tx.compteurMatricule.update({ where: { cle }, data: { dernier } });
  }

  return { etudiants: effectifs, comptes, enseignants: ENSEIGNANTS.length, affectations, acquis, paiements };
}

// Identifiant de compte (minuscules, chiffres et points, É-20) tiré d'un code ou d'un nom.
function identifiantDe(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.|\.$/g, '');
}

// Comptes du jeu d'essai : deux par profil administratif (« gs.1 », « gs.2 »…), un par profil composé
// (« agent.cisi.1 ») et un par enseignant (« ens.abessolo ») pour les profils restreints à leurs matières.
export function comptesEssai(h: Habilitations): CompteEssai[] {
  const enseignants = h.profilsAPerimetre('matieres');
  const comptes: CompteEssai[] = [];
  const personne = (profil: string) =>
    PERSONNEL[comptes.length] ?? { nom: h.libelle(profil).toUpperCase(), prenoms: 'Compte d’essai' };
  for (const profil of h.profils.filter((p) => !enseignants.includes(p)))
    for (const n of [1, 2])
      comptes.push({ identifiant: `${identifiantDe(profil)}.${n}`, ...personne(profil), profils: [profil] });
  for (const [code, membres] of Object.entries(h.profilsComposes))
    comptes.push({ identifiant: `${identifiantDe(code)}.1`, ...personne(code), profils: [...new Set(membres)] });
  if (enseignants.length)
    for (const e of ENSEIGNANTS)
      comptes.push({
        identifiant: `${identifiantDe(enseignants[0]!)}.${identifiantDe(e.nom)}`,
        nom: e.nom,
        prenoms: e.prenoms,
        profils: enseignants,
      });
  return comptes;
}

async function semerComptes(
  tx: Tx,
  h: Habilitations,
  comptes: CompteEssai[],
  hacher: () => Promise<string>,
): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const c of comptes) {
    const u = await trouverOuCreer(
      () => tx.utilisateur.findUnique({ where: { identifiant: c.identifiant } }),
      async () =>
        tx.utilisateur.create({
          data: {
            identifiant: c.identifiant,
            nom: c.nom,
            prenoms: c.prenoms,
            motDePasseHash: await hacher(),
            doitChangerMotDePasse: false, // essai : connexion directe avec le mot de passe commun
          },
        }),
    );
    ids.set(c.identifiant, u.id);
  }
  // Profils : RE et SJ (validation_affectation) validés par le premier compte du profil qui a V sur F-53.
  const valideurProfil = h.profilAyantDroit('F-53', 'V');
  const valideur = ids.get(comptes.find((c) => c.profils.includes(valideurProfil))!.identifiant)!;
  for (const c of comptes) {
    const utilisateurId = ids.get(c.identifiant)!;
    for (const profil of c.profils) {
      const aValider = h.aValider.has(profil);
      await tx.affectationRole.upsert({
        where: { utilisateurId_profil: { utilisateurId, profil } },
        update: {},
        create: {
          utilisateurId,
          profil,
          valideDu: DEBUT_ANNEE,
          valideParId: aValider ? valideur : null,
          valideLe: aValider ? DEBUT_ANNEE : null,
        },
      });
    }
  }
  return ids;
}

// Formations de l'année, clé « niveau|spécialité » ; crée les M2 des spécialités de Master, dont la maquette
// officielle n'est pas encore fournie (maquette fictive : semerMaquettesM2).
async function semerFormationsMaster(tx: Tx, anneeId: string): Promise<Map<string, string>> {
  for (const code of SPECIALITES_MASTER) {
    const s = SPECIALITES.find((x) => x.code === code)!;
    // Requêtes l'une après l'autre : une transaction n'a qu'une connexion.
    const niveau = await tx.niveau.findUniqueOrThrow({ where: { code: 'M2' } });
    const filiere = await tx.filiere.findUniqueOrThrow({ where: { code: s.filiere } });
    const specialite = await tx.specialite.findUniqueOrThrow({ where: { code } });
    const cle = { anneeId, niveauId: niveau.id, filiereId: filiere.id, specialiteId: specialite.id };
    await trouverOuCreer(
      () => tx.formation.findFirst({ where: cle }),
      () => tx.formation.create({ data: cle }),
    );
  }
  const formations = await tx.formation.findMany({
    where: { anneeId },
    include: { niveau: true, specialite: true },
  });
  return new Map(formations.map((f) => [`${f.niveau.code}|${f.specialite?.code ?? '-'}`, f.id]));
}

// Maquettes de M2 fictives (essai-donnees.ts), sur les formations de M2 créées ci-dessus ; retrouvées par code.
async function semerMaquettesM2(tx: Tx, formations: Map<string, string>): Promise<void> {
  for (const maquette of MAQUETTES_M2_FICTIVES) {
    const formationId = formations.get(`M2|${maquette.specialite}`);
    if (!formationId) throw new Error(`Formation de M2 ${maquette.specialite} absente`);
    for (const u of maquette.ues) {
      const ue = await tx.ue.upsert({
        where: { formationId_code: { formationId, code: u.code } },
        update: {},
        create: {
          formationId,
          code: u.code,
          intitule: u.intitule,
          semestre: u.semestre,
          credits: String(u.matieres.reduce((total, x) => total + x.credits, 0)),
        },
      });
      for (const mat of u.matieres)
        await tx.matiere.upsert({
          where: { ueId_code: { ueId: ue.id, code: mat.code } },
          update: {},
          create: {
            ueId: ue.id,
            code: mat.code,
            intitule: mat.intitule,
            credits: String(mat.credits),
            poidsEe: mat.ee,
            poidsTd: mat.td,
            poidsTpe: 0,
            avecTd: mat.td > 0,
          },
        });
    }
  }
}

// Enseignants, leur compte, et un responsable validé pour chaque matière de l'année (même code de matière = même
// enseignant, d'une formation à l'autre) ; deux co-interventions proposées, à valider pendant l'essai.
async function semerEnseignants(
  tx: Tx,
  h: Habilitations,
  anneeId: string,
  comptes: Map<string, string>,
  auteur: string,
  valideur: string,
): Promise<number> {
  const prefixe = h.profilsAPerimetre('matieres')[0];
  const enseignants: string[] = [];
  for (const [k, e] of ENSEIGNANTS.entries()) {
    const code = `ENS-R${String(k + 1).padStart(2, '0')}`;
    const utilisateurId = prefixe ? (comptes.get(`${identifiantDe(prefixe)}.${identifiantDe(e.nom)}`) ?? null) : null;
    const ens = await tx.enseignant.upsert({
      where: { code },
      update: {},
      create: { code, nom: e.nom, prenoms: e.prenoms, grade: e.grade, departement: e.departement, utilisateurId },
    });
    enseignants.push(ens.id);
  }

  const matieres = await tx.matiere.findMany({
    where: { ue: { formation: { anneeId } } },
    orderBy: [{ code: 'asc' }, { id: 'asc' }],
  });
  const codes = [...new Set(matieres.map((m) => m.code))];
  let creees = 0;
  for (const m of matieres) {
    const enseignantId = enseignants[codes.indexOf(m.code) % enseignants.length]!;
    const responsable = await tx.affectationEnseignement.findFirst({
      where: { matiereId: m.id, role: 'RESPONSABLE', statut: 'VALIDEE', dateFin: null },
    });
    if (responsable) continue;
    await tx.affectationEnseignement.create({
      data: {
        matiereId: m.id,
        enseignantId,
        role: 'RESPONSABLE',
        dateDebut: DEBUT_ANNEE,
        statut: 'VALIDEE',
        creeParId: auteur,
        valideParId: valideur,
      },
    });
    creees += 1;
  }
  for (const [k, m] of matieres.slice(0, 2).entries()) {
    const enseignantId = enseignants[(codes.indexOf(m.code) + 7 + k) % enseignants.length]!;
    const existe = await tx.affectationEnseignement.findFirst({
      where: { matiereId: m.id, enseignantId, role: 'CO_INTERVENANT' },
    });
    if (existe) continue;
    await tx.affectationEnseignement.create({
      data: { matiereId: m.id, enseignantId, role: 'CO_INTERVENANT', dateDebut: DEBUT_ANNEE, creeParId: auteur },
    });
    creees += 1;
  }
  return creees;
}

async function semerEtudiant(tx: Tx, e: EtudiantEssai, formationId: string): Promise<string> {
  const etudiant = await tx.etudiant.upsert({
    where: { matricule: e.matricule },
    update: {},
    create: {
      matricule: e.matricule,
      noms: e.noms,
      prenoms: e.prenoms,
      sexe: e.sexe,
      dateNaissance: e.dateNaissance,
      lieuNaissance: e.lieuNaissance,
      nationalite: e.nationalite,
      region: e.region,
      origine: 'IMPORT', // reprise de données : pas de dossier de préinscription dans l'application
    },
  });
  const inscription = await tx.inscription.upsert({
    where: { etudiantId_anneeLibelle: { etudiantId: etudiant.id, anneeLibelle: ANNEE } },
    update: {},
    create: {
      etudiantId: etudiant.id,
      formationId,
      anneeLibelle: ANNEE,
      statut: e.statut,
      // RG-52 : un nouvel étudiant a payé ses frais médicaux avec la préinscription ; un ancien les paie à l'inscription.
      fraisMedicaux: e.nouveau ? 'PAYES_PREINSCRIPTION' : e.fraisMedicauxPayes ? 'PAYES' : 'NON_PAYES',
    },
  });
  return inscription.id;
}

// Acquis historiques (RG-20) : UE acquises les années précédentes, reprises des PV papier et validées par le
// responsable des examens. Les codes d'UE sont ceux de la maquette de l'année (stables d'une année à l'autre).
async function semerAcquis(
  tx: Tx,
  e: EtudiantEssai,
  formations: Map<string, string>,
  cache: Map<string, { code: string; credits: string }[]>,
  auteur: string,
  valideur: string,
): Promise<number> {
  if (!e.acquis.length) return 0;
  const etudiant = await tx.etudiant.findUniqueOrThrow({ where: { matricule: e.matricule } });
  let crees = 0;
  for (const a of e.acquis) {
    const cle = `${a.niveau}|${a.specialite ?? '-'}`;
    if (!cache.has(cle)) {
      const ues = await tx.ue.findMany({ where: { formationId: formations.get(cle)! }, orderBy: { code: 'asc' } });
      cache.set(
        cle,
        ues.map((u) => ({ code: u.code, credits: u.credits.toString() })),
      );
    }
    for (const [k, ue] of cache.get(cle)!.entries()) {
      if (a.sauf.includes(k)) continue;
      const existe = await tx.acquis.findFirst({
        where: { etudiantId: etudiant.id, niveau: 'UE', code: ue.code, anneeLibelle: a.anneeLibelle, annule: false },
      });
      if (existe) continue;
      // Note de l'UE entre 10,00 et 15,99, en centièmes entiers (aucun calcul flottant sur une note).
      const centiemes = 1000 + ((k * 37 + Number(e.matricule.slice(4, 8)) * 13) % 600);
      await tx.acquis.create({
        data: {
          etudiantId: etudiant.id,
          niveau: 'UE',
          code: ue.code,
          anneeLibelle: a.anneeLibelle,
          noteFinale: `${Math.floor(centiemes / 100)}.${String(centiemes % 100).padStart(2, '0')}`,
          creditsAcquis: ue.credits,
          origine: 'HISTORIQUE',
          referencePv: `PV ${a.anneeLibelle} ${a.niveau}${a.specialite ? ` ${a.specialite}` : ''} (fictif)`,
          creeParId: auteur,
          valideParId: valideur,
        },
      });
      crees += 1;
    }
  }
  return crees;
}

// Lanceur : hache le mot de passe commun pour chaque compte créé.
export function hacheurCommun(motDePasse: string): () => Promise<string> {
  return () => hacherMotDePasse(motDePasse);
}
