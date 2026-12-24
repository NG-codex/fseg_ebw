// Scénario du jeu d'essai (`pnpm db:seed:essai`, après essai.ts) : l'activité de l'année jouée par l'API qui
// tourne (`pnpm dev`), avec les comptes du jeu d'essai, comme depuis les écrans. Le serveur vérifie donc tout : droits (habilitations.yaml),
// journal d'audit chaîné, cycle de session, séparation des saisies (RG-39, RG-50), résultats produits par le moteur
// (invariant 6). Aucune écriture directe en base : la base n'est lue que pour savoir qui compose quoi.
//   1. Parcours (É-22) : programmes générés, dettes des passages conditionnels (RG-22), validation par RE.
//   2. Semestre 1, session normale menée jusqu'au calcul : notes de TD terminées et validées, en-têtes, notes
//      par anonymat, pointages (RG-31), contrôle, levée d'anonymat, calcul (É-09 à É-14).
//   3. Semestre 2, session normale en cours de saisie : TD, en-têtes et notes à divers degrés d'avancement, une
//      épreuve contrôlée, un en-tête au matricule inconnu et une copie sans autorisation à traiter (É-12).
//   4. Éditions (É-17) : listes et PV demandés au centre des éditions, produits par les tâches de l'API.
// Rejouable : chaque étape lit l'état et ne refait pas ce qui est fait. Données FICTIVES (essai-notes.ts).
import type { PrismaClient } from '../generated/prisma/client.js';
import { lignesComposant } from '../parcours/programme.regles.js';
import { COMPTE_COMMISSION } from './e2e.js';
import { comptesEssai, type CompteEssai } from './essai.js';
import { noteExamenEssai, noteTdEssai, numerosAnonymat, part, type BornesTd } from './essai-notes.js';
import { lireHabilitations, type Habilitations } from './habilitations.js';
import { ANNEE } from './semer.js';

export interface OptionsScenario {
  racine: string;
  api: string; // adresse de l'API qui tourne, préfixe compris (http://127.0.0.1:3000/api/v1)
  motDePasse: string; // mot de passe commun des comptes du jeu d'essai
  journal?: (ligne: string) => void;
}

export interface BilanScenario {
  programmesValides: number;
  dettes: number;
  notesTd: number;
  copies: number;
  notesExamen: number;
  editions: number;
  sessions: { semestre: number; etat: string; epreuves: number }[];
}

class ErreurEssai extends Error {
  constructor(
    readonly statut: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

// Client HTTP de l'API : une session de connexion par compte, reprise si elle a expiré (401).
class ClientEssai {
  private readonly cookies = new Map<string, string>();
  constructor(
    private readonly base: string,
    private readonly motDePasse: string,
  ) {}

  private async connecter(compte: string): Promise<void> {
    let r: Response;
    for (let essai = 0; ; essai += 1) {
      r = await fetch(`${this.base}/auth/connexion`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identifiant: compte, motDePasse: this.motDePasse }),
      });
      // Limite de connexions par poste et par minute (É-01) : attendre la minute suivante.
      if (r.status !== 429 || essai >= 3) break;
      await new Promise((fin) => setTimeout(fin, 61_000));
    }
    if (r.status !== 200) throw new Error(`Connexion de ${compte} impossible : ${r.status} ${await r.text()}`);
    this.cookies.set(
      compte,
      r.headers
        .getSetCookie()
        .map((c) => c.split(';')[0])
        .join('; '),
    );
  }

  async appel<T>(compte: string, methode: string, chemin: string, corps?: object, reprise = true): Promise<T> {
    if (!this.cookies.has(compte)) await this.connecter(compte);
    const r = await fetch(`${this.base}${chemin}`, {
      method: methode,
      headers: { cookie: this.cookies.get(compte)!, ...(corps ? { 'content-type': 'application/json' } : {}) },
      body: corps ? JSON.stringify(corps) : undefined,
    });
    if (r.status === 401 && reprise) {
      this.cookies.delete(compte);
      return this.appel(compte, methode, chemin, corps, false);
    }
    const texte = await r.text();
    const json = texte ? (JSON.parse(texte) as { code?: string; message?: string }) : null;
    if (!r.ok)
      throw new ErreurEssai(
        r.status,
        json?.code ?? 'INCONNU',
        `${methode} ${chemin} (${compte}) : ${r.status} ${json?.code ?? ''} — ${json?.message ?? texte}`,
      );
    return json as T;
  }
  get = <T>(compte: string, chemin: string) => this.appel<T>(compte, 'GET', chemin);
  post = <T>(compte: string, chemin: string, corps: object = {}) => this.appel<T>(compte, 'POST', chemin, corps);
  put = <T>(compte: string, chemin: string, corps: object) => this.appel<T>(compte, 'PUT', chemin, corps);
}

// Formes des réponses utilisées (contrats de packages/contrats, réduits aux champs lus).
interface SessionLue {
  id: string;
  semestre: number;
  type: string;
  etat: string;
}
interface EpreuveLue {
  id: string;
  sessionId: string;
  codeMatiere: string;
  semestre: number;
  compteurs: { copies: number; sansNote: number };
  intervalles: unknown[];
  enTetesTermines: unknown;
  notesTerminees: unknown;
  controlee: unknown;
  associationsPointees: unknown;
  notesPointees: unknown;
}
interface MatiereTdLue {
  id: string;
  code: string;
  terminee: unknown;
  validee: unknown;
  compteurs: { etudiants: number; manquants: number };
}
interface GrilleTdLue {
  matiere: { bornes: BornesTd };
  etat: { terminee: unknown; validee: unknown };
  droits: { saisir: boolean; terminer: boolean };
  lignes: { inscriptionId: string; matricule: string; version: number }[];
}
interface CopieAnonymeLue {
  id: string;
  numeroAnonymat: string;
  version: number;
}

// Avancement de la session du semestre 2 (en cours de saisie), tiré par matière ou par épreuve (essai-notes.part).
type Avancement = 'complet' | 'partiel' | 'vide';
const avancement = (graine: string, complet: number, partiel: number): Avancement => {
  const p = part(graine);
  return p < complet ? 'complet' : p < complet + partiel ? 'partiel' : 'vide';
};

export async function jouerScenario(db: PrismaClient, options: OptionsScenario): Promise<BilanScenario> {
  if (process.env.NODE_ENV === 'production') throw new Error('Le jeu d’essai ne se joue jamais en production.');
  const dire = options.journal ?? (() => undefined);
  const annee = await db.anneeAcademique.findUniqueOrThrow({ where: { libelle: ANNEE } });
  const h = lireHabilitations(options.racine);
  const c = acteurs(h, comptesEssai(h));
  const api = await ouvrirApi(options);
  const bilan: BilanScenario = {
    programmesValides: 0,
    dettes: 0,
    notesTd: 0,
    copies: 0,
    notesExamen: 0,
    editions: 0,
    sessions: [],
  };

  // 1. Parcours (É-22)
  const generation = await api.post<{ inscriptions: number; lignesCreees: number }>(c.gs, '/programmes/generer', {
    annee: annee.id,
  });
  dire(`Programmes : ${generation.inscriptions} générés ou complétés, ${generation.lignesCreees} lignes créées.`);
  bilan.dettes = await ajouterDettes(db, api, c.gs, annee.id);
  dire(`Dettes des passages conditionnels : ${bilan.dettes} ajoutées.`);
  const aValider = await db.inscription.findMany({
    where: { formation: { anneeId: annee.id }, statut: { not: 'NOUVEAU' }, programmeValideParId: null },
    select: { id: true },
  });
  for (const i of aValider) {
    await api.post(c.re, `/inscriptions/${i.id}/programme/valider`);
    bilan.programmesValides += 1;
  }
  dire(`Programmes de redoublants et de passages conditionnels validés : ${bilan.programmesValides}.`);

  // 2 et 3. Sessions normales des deux semestres.
  const enseignants = await comptesEnseignants(db);
  for (const semestre of [1, 2] as const) {
    const enCours = semestre === 2;
    const session = await sessionNormale(api, c.re, annee.id, semestre);
    if (['OUVERTE', 'SAISIE'].includes(session.etat)) await api.post(c.re, `/sessions/${session.id}/epreuves/generer`);
    if (['OUVERTE', 'SAISIE'].includes(session.etat)) {
      bilan.notesTd += await notesTd(api, enseignants, c, annee.id, semestre, enCours);
      dire(`S${semestre} : notes de TD saisies.`);
      const autorises = await autorisations(api, c.gs, semestre);
      const epreuves = await api.get<EpreuveLue[]>(c.re, `/sessions/${session.id}/epreuves`);
      const correspondance = new Map<string, Map<string, string>>(); // épreuve → numéro → matricule
      const sansAutorisation = { reste: enCours ? 1 : 0 };
      for (const e of epreuves) {
        const etape = enCours ? avancement(`S2|entetes|${e.codeMatiere}`, 0.55, 0.2) : 'complet';
        const r = await enTetes(db, api, c.enTetes, annee.id, e, autorises, etape, sansAutorisation);
        correspondance.set(e.id, r.numeros);
        bilan.copies += r.crees;
      }
      dire(`S${semestre} : en-têtes de copies saisis (${bilan.copies} au total).`);
      for (const e of epreuves) {
        const lue = await api.get<EpreuveLue>(c.re, `/epreuves/${e.id}`);
        if (!lue.enTetesTermines) continue;
        const etape = enCours ? avancement(`S2|notes|${e.codeMatiere}`, 0.6, 0.25) : 'complet';
        bilan.notesExamen += await notes(api, c.notes, e, correspondance.get(e.id)!, semestre, etape);
        if (etape !== 'complet') continue;
        if (enCours && part(`S2|pointage|${e.codeMatiere}`) >= 0.5) continue;
        await pointer(api, c, e, semestre);
      }
      dire(`S${semestre} : notes d'examen saisies (${bilan.notesExamen} au total) et pointées.`);
      if (enCours) await anomaliesEtControle(api, c, epreuves);
    }
    if (!enCours) await mener(api, c.re, session.id); // reprend aussi une session déjà contrôlée ou levée
    const fin = await api.get<SessionLue>(c.re, `/sessions/${session.id}`);
    const nombre = (await api.get<EpreuveLue[]>(c.re, `/sessions/${session.id}/epreuves`)).length;
    bilan.sessions.push({ semestre, etat: fin.etat, epreuves: nombre });
    dire(`S${semestre} : session normale en état ${fin.etat} (${nombre} épreuves).`);
  }

  // 4. Éditions (É-17), une seule fois.
  bilan.editions = await editions(db, api, c, annee.id);
  dire(`Éditions demandées : ${bilan.editions}.`);
  return bilan;
}

// Préparation du parcours de bout en bout « parcours d'une note » (e2e/, DA-81), sur le seul jeu de développement :
// semestre 1 mené par l'API jusqu'à la saisie des notes d'examen, sauf une épreuve dont les en-têtes sont validés et
// dont aucune note n'est saisie. Le parcours saisit ces notes dans le navigateur, puis mène la session à la publication.
export interface EpreuveASaisir {
  sessionId: string;
  epreuveId: string;
  codeMatiere: string;
  copies: number;
}

export async function preparerSaisieNotes(db: PrismaClient, options: OptionsScenario): Promise<EpreuveASaisir> {
  if (process.env.NODE_ENV === 'production') throw new Error('Le jeu d’essai ne se joue jamais en production.');
  const dire = options.journal ?? (() => undefined);
  const annee = await db.anneeAcademique.findUniqueOrThrow({ where: { libelle: ANNEE } });
  const h = lireHabilitations(options.racine);
  const comptes = h.profils.map((p) => ({ identifiant: `${p.toLowerCase()}.dev`, profils: [p] })); // semer.ts
  const c = { ...acteurs(h, comptes), pointage: COMPTE_COMMISSION };
  const api = await ouvrirApi(options);

  await api.post(c.gs, '/programmes/generer', { annee: annee.id });
  const session = await sessionNormale(api, c.re, annee.id, 1);
  await api.post(c.re, `/sessions/${session.id}/epreuves/generer`);
  dire(`${await notesTd(api, [], c, annee.id, 1, false)} notes de TD saisies et validées.`);

  const autorises = await autorisations(api, c.gs, 1);
  const epreuves = await api.get<EpreuveLue[]>(c.re, `/sessions/${session.id}/epreuves`);
  const correspondance = new Map<string, Map<string, string>>();
  for (const e of epreuves) {
    const r = await enTetes(db, api, c.enTetes, annee.id, e, autorises, 'complet', { reste: 0 });
    if (r.crees > 0) correspondance.set(e.id, r.numeros);
  }
  dire(`En-têtes saisis pour ${correspondance.size} épreuves.`);

  // Réservée au navigateur : la plus petite épreuve, pour un parcours court.
  const [reservee, ...autres] = epreuves
    .filter((e) => correspondance.has(e.id))
    .sort((a, b) => correspondance.get(a.id)!.size - correspondance.get(b.id)!.size);
  if (!reservee) throw new Error('Aucune épreuve à saisir : la base a déjà servi, repartir d’une base neuve.');
  let saisies = 0;
  for (const e of autres) {
    saisies += await notes(api, c.notes, e, correspondance.get(e.id)!, 1, 'complet');
    await pointer(api, c, e, 1);
  }
  dire(`${saisies} notes d'examen saisies et pointées ; il reste ${reservee.codeMatiere}.`);
  return {
    sessionId: session.id,
    epreuveId: reservee.id,
    codeMatiere: reservee.codeMatiere,
    copies: correspondance.get(reservee.id)!.size,
  };
}

// Comptes qui jouent chaque étape, choisis par leurs droits.
function acteurs(h: Habilitations, comptes: readonly CompteActeur[]) {
  const compte = comptePar(h, comptes);
  return {
    gs: compte('F-58', 'E'), // programmes, dettes, listes
    re: compte('F-58', 'V'), // validation des programmes, sessions, contrôle, levée, calcul, PV
    enTetes: compte('F-20', 'E'), // opérateur des en-têtes
    notes: compte('F-23', 'E'), // opérateur des notes, jamais auteur des en-têtes (RG-39)
    pointage: compte('F-25', 'E', 1), // second compte s'il existe : pointage des associations (commission de contrôle)
    td: compte('F-16', 'E'), // complète les notes de TD d'une matière sans enseignant connecté
  };
}

async function ouvrirApi(options: OptionsScenario): Promise<ClientEssai> {
  const sante = await fetch(`${options.api}/sante`).catch(() => null);
  if (!sante?.ok)
    throw new Error(`API injoignable à ${options.api} : lancer d'abord l'API (pnpm dev), puis relancer la commande.`);
  return new ClientEssai(options.api, options.motDePasse);
}

type CompteActeur = Pick<CompteEssai, 'identifiant' | 'profils'>;

// Compte du jeu d'essai titulaire d'un droit (premier profil qui l'a dans habilitations.yaml, jamais un code de
// profil écrit dans le code : invariant 11) ; rang 1 = second compte de ce profil.
function comptePar(h: Habilitations, comptes: readonly CompteActeur[]) {
  return (fonction: string, droit: 'E' | 'V', rang = 0): string => {
    const profil = h.profilAyantDroit(fonction, droit);
    const titulaires = comptes.filter((x) => x.profils.length === 1 && x.profils[0] === profil);
    const choisi = titulaires[rang] ?? titulaires[0];
    if (!choisi) throw new Error(`Aucun compte du jeu d'essai pour ${fonction} ${droit}`);
    return choisi.identifiant;
  };
}

// Dettes (RG-22) : un passage conditionnel doit les matières des UE du niveau inférieur qu'il n'a pas acquises.
async function ajouterDettes(db: PrismaClient, api: ClientEssai, gs: string, anneeId: string): Promise<number> {
  const precedent: Record<string, string> = { L2: 'L1', L3: 'L2', M2: 'M1' };
  const conditionnels = await db.inscription.findMany({
    where: { formation: { anneeId }, statut: 'PASSAGE_CONDITIONNEL', programmeValideParId: null },
    include: {
      formation: { include: { niveau: true } },
      programme: { select: { matiereId: true } },
      etudiant: { include: { acquis: { where: { annule: false }, select: { code: true } } } },
    },
  });
  let ajoutees = 0;
  for (const i of conditionnels) {
    const niveau = precedent[i.formation.niveau.code];
    if (!niveau) continue;
    const inferieure = await db.formation.findFirst({
      where: {
        anneeId,
        niveau: { code: niveau },
        OR: [{ specialiteId: i.formation.specialiteId }, { specialiteId: null }],
      },
      include: { ues: { include: { matieres: true }, orderBy: { code: 'asc' } } },
    });
    if (!inferieure) continue;
    const acquis = new Set(i.etudiant.acquis.map((a) => a.code));
    const deja = new Set(i.programme.map((l) => l.matiereId));
    for (const ue of inferieure.ues) {
      if (acquis.has(ue.code)) continue;
      for (const m of ue.matieres) {
        if (acquis.has(m.code) || deja.has(m.id)) continue;
        await api.post(gs, `/inscriptions/${i.id}/programme/lignes`, {
          matiereId: m.id,
          motif: `Dette du passage conditionnel en ${i.formation.niveau.code}`,
          referencePv: `PV délibération 2025-2026 ${niveau} (fictif)`,
        });
        ajoutees += 1;
      }
    }
  }
  return ajoutees;
}

async function comptesEnseignants(db: PrismaClient): Promise<string[]> {
  const enseignants = await db.enseignant.findMany({
    where: { utilisateurId: { not: null } },
    select: { utilisateurId: true },
    orderBy: { code: 'asc' },
  });
  const comptes = await db.utilisateur.findMany({
    where: { id: { in: enseignants.map((e) => e.utilisateurId!) } },
    select: { identifiant: true },
    orderBy: { identifiant: 'asc' },
  });
  return comptes.map((u) => u.identifiant).filter((i) => !i.endsWith('.dev'));
}

async function sessionNormale(api: ClientEssai, re: string, anneeId: string, semestre: 1 | 2): Promise<SessionLue> {
  const existantes = await api.get<SessionLue[]>(re, `/sessions?annee=${anneeId}`);
  const s = existantes.find((x) => x.semestre === semestre && x.type === 'NORMALE');
  return s ?? api.post<SessionLue>(re, '/sessions', { anneeId, semestre });
}

// Notes de TD : saisies par les enseignants si le jeu de règles le permet (saisieTdParEnseignant), sinon par
// l'opérateur de saisie (la CISI, réponse de la FSEG à Q13) ; saisie terminée, puis validée par RE (semestre 1) ; au
// semestre 2, une partie des matières seulement est complète, terminée ou validée.
async function notesTd(
  api: ClientEssai,
  enseignants: string[],
  c: { re: string; td: string },
  anneeId: string,
  semestre: 1 | 2,
  enCours: boolean,
): Promise<number> {
  let saisies = 0;
  const filtre = `/notes-td?annee=${anneeId}&semestre=${semestre}`;
  // Le droit de saisie des enseignants est le même pour tous (profil et condition du jeu de règles) : s'il manque au
  // premier, les autres ne sont pas connectés (limite de connexions par minute, É-01).
  let enseignantsSaisissent = true;
  for (const compte of [...enseignants, c.td]) {
    if (!enseignantsSaisissent && compte !== c.td) continue;
    for (const m of await api.get<MatiereTdLue[]>(compte, filtre)) {
      const etape = enCours ? avancement(`S2|td|${m.code}`, 0.6, 0.25) : 'complet';
      if (etape === 'vide' || m.validee) continue;
      const grille = await api.get<GrilleTdLue>(compte, `/matieres/${m.id}/notes-td`);
      if (!grille.droits.saisir) {
        if (compte === c.td) continue;
        enseignantsSaisissent = false;
        break;
      }
      if (grille.lignes.length === 0) continue; // matière sans inscrit (jeu de développement seul)
      const lignes = grille.lignes.filter((l) => l.version === 0);
      const cible = etape === 'partiel' ? Math.ceil(grille.lignes.length * 0.6) : grille.lignes.length;
      const aSaisir = lignes.slice(0, Math.max(0, cible - (grille.lignes.length - lignes.length)));
      for (const l of aSaisir) {
        await api.put(compte, `/matieres/${m.id}/notes-td/${l.inscriptionId}`, {
          ...noteTdEssai(l.matricule, m.code, grille.matiere.bornes),
          version: l.version,
        });
        saisies += 1;
      }
      if (etape === 'complet' && !grille.etat.terminee) await api.post(compte, `/matieres/${m.id}/notes-td/terminer`);
    }
  }
  // Validation par RE : toutes les matières du semestre 1, une sur deux des matières complètes du semestre 2.
  for (const m of await api.get<MatiereTdLue[]>(c.re, filtre)) {
    if (m.validee || !m.terminee || m.compteurs.etudiants === 0 || m.compteurs.manquants > 0) continue;
    if (enCours && part(`S2|validation-td|${m.code}`) >= 0.5) continue;
    await api.post(c.re, `/matieres/${m.id}/notes-td/valider`);
  }
  return saisies;
}

async function autorisations(api: ClientEssai, gs: string, semestre: 1 | 2): Promise<Map<string, boolean>> {
  const r = await api.get<{ elements: { matricule: string; autorise: boolean }[] }>(
    gs,
    `/autorisations?semestre=${semestre}`,
  );
  return new Map(r.elements.map((e) => [e.matricule, e.autorise]));
}

// En-têtes d'une épreuve : les étudiants autorisés qui composent la matière (programme utilisable, RG-19), un
// numéro d'anonymat chacun dans la plage de l'épreuve. « partiel » : 60 % des copies, saisie non terminée.
async function enTetes(
  db: PrismaClient,
  api: ClientEssai,
  ose: string,
  anneeId: string,
  e: EpreuveLue,
  autorises: Map<string, boolean>,
  etape: Avancement,
  sansAutorisation: { reste: number },
): Promise<{ numeros: Map<string, string>; crees: number }> {
  const lignes = await db.ligneProgramme.findMany({
    where: lignesComposant(anneeId, e.semestre, e.codeMatiere),
    select: { inscription: { select: { etudiant: { select: { matricule: true } } } } },
  });
  const inscrits = lignes.map((l) => l.inscription.etudiant.matricule);
  const composent = inscrits.filter((m) => autorises.get(m));
  // Semestre en cours : sur la première épreuve partielle, un étudiant non autorisé a composé quand même (É-12).
  const intrus =
    etape === 'partiel' && sansAutorisation.reste > 0 ? inscrits.find((m) => !autorises.get(m)) : undefined;
  if (intrus) {
    sansAutorisation.reste -= 1;
    composent.push(intrus);
  }
  const numeros = numerosAnonymat(`S${e.semestre}|${e.codeMatiere}`, composent);
  const parNumero = new Map([...numeros].map(([matricule, numero]) => [numero, matricule]));
  if (etape === 'vide' || composent.length === 0 || e.enTetesTermines) return { numeros: parNumero, crees: 0 };
  if (e.intervalles.length === 0)
    await api.put(ose, `/epreuves/${e.id}/intervalle`, {
      debut: '0001',
      fin: String(Math.max(composent.length + 20, 50)).padStart(4, '0'),
    });
  const existants = new Set(
    (await api.get<{ numeroAnonymat: string }[]>(ose, `/epreuves/${e.id}/copies`)).map((x) => x.numeroAnonymat),
  );
  const ordre = [...numeros].sort(([a], [b]) => (a === intrus ? -1 : b === intrus ? 1 : 0));
  const aSaisir = ordre.slice(0, etape === 'partiel' ? Math.ceil(composent.length * 0.6) : undefined);
  let crees = 0;
  // RG-59 : le nombre d'émargés de la feuille de présence est saisi avant tout en-tête.
  if (aSaisir.some(([, numero]) => !existants.has(numero)))
    await api.put(ose, `/epreuves/${e.id}/presents`, {
      nombre: aSaisir.length + existants.size,
      reference: `EMARGEMENT S${e.semestre}-${e.codeMatiere}`,
    });
  for (const [matricule, numero] of aSaisir) {
    if (existants.has(numero)) continue;
    await api.post(ose, `/epreuves/${e.id}/copies`, { numeroAnonymat: numero, matricule });
    crees += 1;
  }
  if (etape === 'complet') {
    // RG-56 : le nombre de présents relevé sur la feuille d'émargement égale le nombre de copies non annulées.
    const copies = await api.get<unknown[]>(ose, `/epreuves/${e.id}/copies`);
    await api.put(ose, `/epreuves/${e.id}/presents`, {
      nombre: copies.length,
      reference: `EMARGEMENT S${e.semestre}-${e.codeMatiere}`,
    });
    await api.post(ose, `/epreuves/${e.id}/terminer-en-tetes`);
  }
  return { numeros: parNumero, crees };
}

// Notes par anonymat (É-11) : l'opérateur ne voit que les numéros ; la note vient de la correspondance connue du
// scénario (les copies corrigées portent le numéro). « partiel » : 60 % des copies, saisie non terminée.
async function notes(
  api: ClientEssai,
  osn: string,
  e: EpreuveLue,
  parNumero: Map<string, string>,
  semestre: number,
  etape: Avancement,
): Promise<number> {
  if (etape === 'vide' || e.notesTerminees) return 0;
  const vue = await api.get<{ copies: CopieAnonymeLue[] }>(osn, `/epreuves/${e.id}/notes`);
  const sansNote = vue.copies.filter((x) => x.version === 0);
  const cible = etape === 'partiel' ? Math.ceil(vue.copies.length * 0.6) : vue.copies.length;
  const aSaisir = sansNote.slice(0, Math.max(0, cible - (vue.copies.length - sansNote.length)));
  let saisies = 0;
  for (const copie of aSaisir) {
    const matricule = parNumero.get(copie.numeroAnonymat);
    const n = noteExamenEssai(matricule ?? copie.numeroAnonymat, e.codeMatiere, `S${semestre}`);
    await api.put(
      osn,
      `/copies/${copie.id}/note`,
      n.absent ? { absent: true, version: 0 } : { note: n.note, version: 0 },
    );
    saisies += 1;
  }
  if (etape === 'complet') await api.post(osn, `/epreuves/${e.id}/terminer-notes`);
  return saisies;
}

// Double pointage de la commission de contrôle (RG-31) : associations par un opérateur, notes par RE.
async function pointer(api: ClientEssai, c: { re: string; pointage: string }, e: EpreuveLue, semestre: number) {
  const lue = await api.get<EpreuveLue>(c.re, `/epreuves/${e.id}`);
  if (!lue.associationsPointees)
    await api.post(c.pointage, `/epreuves/${e.id}/pointage-associations`, { reference: `COMMISSION S${semestre}` });
  if (!lue.notesPointees)
    await api.post(c.re, `/epreuves/${e.id}/pointage-notes`, {
      referenceFicheReport: `FR-S${semestre}-${e.codeMatiere}`,
    });
}

// Semestre 1 : contrôle de toutes les épreuves, levée d'anonymat, calcul par le moteur.
async function mener(api: ClientEssai, re: string, sessionId: string): Promise<void> {
  let s = await api.get<SessionLue>(re, `/sessions/${sessionId}`);
  if (s.etat === 'SAISIE') s = await api.post<SessionLue>(re, `/sessions/${sessionId}/controler`);
  if (s.etat === 'CONTROLEE') {
    await api.post(re, `/sessions/${sessionId}/lever-anonymat`, {
      motif: 'Levée après contrôle et double pointage de toutes les épreuves',
      confirmation: 'LEVER',
    });
    s = await api.get<SessionLue>(re, `/sessions/${sessionId}`);
  }
  if (s.etat === 'ANONYMAT_LEVE') await api.post(re, `/sessions/${sessionId}/calculer`);
}

// Semestre 2 : une épreuve complète et pointée marquée contrôlée ; sur une épreuve en cours, un en-tête au
// matricule inconnu et une copie d'un étudiant non autorisé, pour l'écran de contrôle (É-12).
async function anomaliesEtControle(
  api: ClientEssai,
  c: { re: string; enTetes: string },
  epreuves: EpreuveLue[],
): Promise<void> {
  const lues = await Promise.all(epreuves.map((e) => api.get<EpreuveLue>(c.re, `/epreuves/${e.id}`)));
  const prete = lues.find((e) => e.notesTerminees && e.notesPointees && e.associationsPointees && !e.controlee);
  if (prete && !lues.some((e) => e.controlee))
    await api.post(c.re, `/sessions/${prete.sessionId}/controler`, { epreuveId: prete.id });
  const enCours = lues.find((e) => !e.enTetesTermines && e.compteurs.copies > 0);
  if (!enCours) return;
  const copies = await api.get<{ numeroAnonymat: string }[]>(c.enTetes, `/epreuves/${enCours.id}/copies`);
  if (copies.some((x) => x.numeroAnonymat === '0999')) return;
  // Matricule mal recopié sur la copie, numéro hors de la plage : deux anomalies que RE traite à l'écran.
  await api.post(c.enTetes, `/epreuves/${enCours.id}/copies`, { numeroAnonymat: '0999', matricule: '25EM9999Z' });
}

// Éditions du centre des éditions : listes d'étudiants et d'autorisés (GS ; la liste des paiements, de la phase 3,
// est refusée avant), PV des notes de deux UE du semestre 1 calculé (RE). Chacune demandée une seule fois : rien si le compte a déjà la même édition.
async function editions(
  db: PrismaClient,
  api: ClientEssai,
  c: { gs: string; re: string },
  anneeId: string,
): Promise<number> {
  const demandes: [string, object][] = [
    [c.gs, { type: 'LISTE_ETUDIANTS', parametres: { niveau: 'L1' } }],
    [c.gs, { type: 'LISTE_AUTORISES', parametres: { semestre: 1, niveau: 'L1' } }],
    [c.gs, { type: 'LISTE_ETUDIANTS', parametres: { niveau: 'M1', specialite: 'CCA' }, format: 'xlsx' }],
  ];
  const s1 = await db.session.findFirst({ where: { anneeId, semestre: 1, type: 'NORMALE' } });
  if (s1 && !['OUVERTE', 'SAISIE', 'CONTROLEE', 'ANONYMAT_LEVE'].includes(s1.etat)) {
    const ues = await db.ue.findMany({
      where: { semestre: 1, formation: { anneeId, niveau: { code: 'L1' } } },
      orderBy: { code: 'asc' },
      take: 2,
    });
    for (const ue of ues)
      demandes.push([c.re, { type: 'RESULTATS_MATIERE', parametres: { session: s1.id, ue: ue.id } }]);
  }
  const cle = (type: unknown, parametres: unknown) => JSON.stringify([type, parametres]);
  const deja = new Map<string, Set<string>>();
  for (const compte of [c.gs, c.re]) {
    const editions = await api.get<{ type: string; parametres: object }[]>(compte, '/editions?auteur=moi&limite=50');
    deja.set(compte, new Set(editions.map((e) => cle(e.type, e.parametres))));
  }
  let demandees = 0;
  for (const [compte, corps] of demandes) {
    const { type, parametres } = corps as { type: string; parametres: object };
    if (deja.get(compte)!.has(cle(type, parametres))) continue;
    await api.post(compte, '/editions', corps);
    demandees += 1;
  }
  return demandees;
}
