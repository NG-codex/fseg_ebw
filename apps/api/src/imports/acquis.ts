// Import ACQUIS_HISTORIQUES (É-05, É-22, F-59, RG-26) : acquis repris de PV antérieurs à l'application, une ligne par
// acquis (matricule, année d'acquisition, niveau UE ou MATIERE, code, note retenue, crédits, référence du PV). Mêmes
// contrôles que la saisie à l'écran (schéma AcquisCreationSchema partagé, acquis déjà présent refusé) ; chaque ligne
// acceptée crée un acquis HISTORIQUE « en attente de validation » par le responsable des examens, qui le valide ou
// l'annule depuis la fiche du parcours (quatre yeux : pas par l'auteur de l'import). Import partiel : les lignes
// rejetées sont écartées et listées dans le rapport des rejets.
// Colonne facultative RÉSULTAT (DA-83) : le PV papier se recopie tel quel. V, ou vide : acquis ; NV : matière non
// validée, qui devient une dette pour un passage conditionnel (dettes.ts, RG-22) ; sa note est alors facultative.
import { Decimal } from '@fseg/calcul';
import { AcquisCreationSchema, type AcquisCreation } from '@fseg/contrats';
import { lireNote } from '../notes-td/notes-td.regles.js';
import type { ChampAttendu, Correspondance } from './correspondance.js';
import { normaliser } from './correspondance.js';
import { type ContexteDettes, resoudreDette } from './dettes.js';
import type { Difference, Message } from './etudiants.js';
import { type Cellule, texte } from './lecture-fichier.js';

const a = (...entetes: string[]) => entetes.map(normaliser);

export const CHAMPS_ACQUIS: ChampAttendu[] = [
  { champ: 'matricule', obligatoire: true, alias: a('MATRICULE', 'MAT', 'N MATRICULE') },
  { champ: 'nomsPrenoms', obligatoire: false, alias: a('NOMS ET PRÉNOMS', 'NOM(S) ET PRÉNOM(S)', 'NOMS', 'NOM') },
  {
    champ: 'anneeLibelle',
    obligatoire: true,
    alias: a("ANNÉE D'ACQUISITION", 'ANNÉE', 'ANNEE ACADEMIQUE', 'ANNÉE ACADÉMIQUE', 'ANNEE'),
  },
  { champ: 'niveau', obligatoire: true, alias: a('NIVEAU', 'NIVEAU (UE/MATIERE)', 'TYPE', 'UE OU MATIERE') },
  { champ: 'code', obligatoire: true, alias: a('CODE', 'CODE UE', 'CODE MATIÈRE', 'CODE MATIERE', 'CODE UE/MATIERE') },
  {
    champ: 'noteFinale',
    obligatoire: true,
    alias: a('NOTE RETENUE', 'NOTE', 'NOTE FINALE', 'MOYENNE', 'NOTE/20', 'MOYENNE/20'),
  },
  {
    champ: 'resultat',
    obligatoire: false,
    alias: a('RÉSULTAT', 'RÉSULTAT (V ou NV)', 'V/NV', 'DÉCISION', 'RESULT', 'RESULT (V or NV)'),
  },
  { champ: 'noteTd', obligatoire: false, alias: a('NOTE TD', 'NOTE TD/20', 'TD') },
  { champ: 'creditsAcquis', obligatoire: false, alias: a('CRÉDITS', 'CREDITS', 'CRÉDITS ACQUIS', 'CREDITS ACQUIS') },
  {
    champ: 'referencePv',
    obligatoire: true,
    alias: a('RÉFÉRENCE DU PV', 'REFERENCE DU PV', 'RÉFÉRENCE PV', 'REF PV', 'PV', 'N PV'),
  },
];

export interface ApercuAcquis {
  niveau: string | null;
  code: string | null;
  anneeLibelle: string | null;
  noteFinale: string | null;
  resultat: string | null; // V, NV, ou la valeur lue si elle n'est pas reconnue
  creditsAcquis: string | null;
  referencePv: string | null;
}

export interface LigneAcquis {
  ligne: number;
  statut: 'ACCEPTEE' | 'REJETEE';
  apercu: {
    matricule: string | null;
    noms: string | null;
    prenoms: string | null;
    dateNaissance: null;
    niveau: null;
    specialite: null;
    acquis: ApercuAcquis;
  };
  motifs: Message[];
  avertissements: Message[];
  differences: Difference[];
  signature: string; // comparée à l'exécution : la base ne doit pas avoir changé depuis l'aperçu
  // Présents si la ligne est acceptée :
  etudiantId?: string;
  acquis?: AcquisCreation;
  dette?: { inscriptionId: string; matiereId: string; referencePv: string }; // matière non validée (RG-22)
}

// État de la base utile à l'analyse, chargé une fois par lot.
export interface ContexteAcquis {
  etudiants: Map<string, { id: string; noms: string; prenoms: string }>; // matricule (majuscules) → étudiant
  existants: Map<string, string>; // `${etudiantId}|${niveau}|${code}` → année de l'acquis non annulé déjà présent
  dettes: ContexteDettes;
  seuils: { matiere: string; ue: string } | null; // seuils de validation (RG-05) ; null sans jeu de règles
}

const NIVEAUX: Record<string, 'UE' | 'MATIERE'> = { UE: 'UE', MATIERE: 'MATIERE', EC: 'MATIERE', COURSE: 'MATIERE' };

const RESULTATS: Record<string, 'V' | 'NV'> = {
  V: 'V',
  VALIDE: 'V',
  VALIDEE: 'V',
  ACQUIS: 'V',
  ACQUISE: 'V',
  PASSED: 'V',
  NV: 'NV',
  'NON VALIDE': 'NV',
  'NON VALIDEE': 'NV',
  'NON ACQUIS': 'NV',
  'NON ACQUISE': 'NV',
  FAILED: 'NV',
};

const cleExistant = (etudiantId: string, niveau: string, code: string) => `${etudiantId}|${niveau}|${code}`;

// Valeur d'une cellule de crédits : nombre écrit avec un point (virgule acceptée) ; vide = null.
function lireCredits(c: Cellule | undefined): string | null {
  if (c === null || c === undefined || c === '') return null;
  if (typeof c === 'number') return String(Math.round(c * 100) / 100);
  return texte(c)?.replace(',', '.') ?? null;
}

export function analyserLigneAcquis(
  numero: number,
  cellules: Cellule[],
  correspondance: Correspondance,
  ctx: ContexteAcquis,
  dejaVus: Map<string, number>,
): LigneAcquis {
  const valeur = (champ: string): Cellule | undefined => {
    const i = Object.entries(correspondance).find(([, c]) => c === champ)?.[0];
    return i === undefined ? undefined : cellules[Number(i)];
  };
  const motifs: Message[] = [];
  const err = (cle: string, params?: Record<string, unknown>) =>
    motifs.push({ cle: `erreurs.imports.ligne.${cle}`, ...(params ? { params } : {}) });

  const matricule = texte(valeur('matricule'))?.toUpperCase() ?? null;
  const etudiant = matricule ? ctx.etudiants.get(matricule) : undefined;
  const niveauLu = texte(valeur('niveau'));
  const niveau = niveauLu ? (NIVEAUX[normaliser(niveauLu)] ?? null) : null;
  const code = texte(valeur('code'))?.toUpperCase() ?? null;
  const anneeLibelle = texte(valeur('anneeLibelle'));
  const noteFinale = lireNote(valeur('noteFinale'));
  const noteTd = lireNote(valeur('noteTd'));
  const creditsAcquis = lireCredits(valeur('creditsAcquis'));
  const referencePv = texte(valeur('referencePv'));
  const resultatLu = texte(valeur('resultat'));
  const resultat = resultatLu ? (RESULTATS[normaliser(resultatLu)] ?? null) : 'V';
  const nonValidee = resultat === 'NV';
  const avertissements: Message[] = [];

  const apercu: LigneAcquis['apercu'] = {
    matricule,
    noms: etudiant?.noms ?? texte(valeur('nomsPrenoms')),
    prenoms: etudiant?.prenoms ?? null,
    dateNaissance: null,
    niveau: null,
    specialite: null,
    acquis: {
      niveau: niveau ?? niveauLu,
      code,
      anneeLibelle,
      noteFinale: noteFinale ?? texte(valeur('noteFinale')),
      resultat: resultat ?? resultatLu,
      creditsAcquis,
      referencePv,
    },
  };

  if (!matricule) err('matriculeVide');
  else if (!etudiant) err('matriculeInconnu', { matricule });
  if (!niveauLu) err('champObligatoire', { champ: 'niveau' });
  else if (!niveau) err('niveauAcquis', { valeur: niveauLu });
  if (!code) err('champObligatoire', { champ: 'code' });
  if (!anneeLibelle) err('champObligatoire', { champ: 'anneeLibelle' });
  if (!resultat) err('resultatInconnu', { valeur: resultatLu });
  if (nonValidee && niveau === 'UE') err('detteUe', { code });
  if (noteFinale === null && !nonValidee) err('champObligatoire', { champ: 'noteFinale' });
  for (const [champ, v] of [
    ['noteFinale', noteFinale],
    ['noteTd', noteTd],
  ] as const)
    if (v === undefined) err('noteIllisible', { valeur: texte(valeur(champ)), champ });
  if (!referencePv) err('champObligatoire', { champ: 'referencePv' });

  // Mêmes règles de forme que la saisie à l'écran (code, année, note sur 20, crédits, référence du PV).
  let acquis: AcquisCreation | undefined;
  if (!motifs.length) {
    const r = AcquisCreationSchema.safeParse({
      niveau,
      code,
      anneeLibelle,
      noteFinale: noteFinale ?? null,
      noteTd: noteTd ?? null,
      creditsAcquis,
      referencePv,
    });
    if (r.success) acquis = r.data;
    else
      for (const issue of r.error.issues) {
        const champ = String(issue.path[0] ?? '');
        if (issue.message.startsWith('erreurs.')) motifs.push({ cle: issue.message, params: { champ } });
        else err('valeurInvalide', { champ });
      }
  }

  if (acquis && etudiant) {
    const cle = cleExistant(etudiant.id, acquis.niveau, acquis.code);
    const premiere = dejaVus.get(cle);
    if (premiere !== undefined) err('acquisDouble', { code: acquis.code, matricule, premiere });
    else dejaVus.set(cle, numero);
    const annee = ctx.existants.get(cle);
    if (annee !== undefined) motifs.push({ cle: 'erreurs.acquis.existant', params: { code: acquis.code, annee } });
  }

  // Matière non validée : dette d'un passage conditionnel, reprise d'office d'un redoublant, sinon refus.
  let dette: LigneAcquis['dette'];
  let signature = acquis && etudiant ? `${etudiant.id}|${acquis.niveau}|${acquis.code}` : '';
  if (acquis && etudiant && !motifs.length) {
    if (nonValidee) {
      const r = resoudreDette(etudiant.id, matricule!, acquis.code, ctx.dettes, (ue) =>
        ctx.existants.has(cleExistant(etudiant.id, 'UE', ue)),
      );
      if ('motif' in r) motifs.push(r.motif);
      else if ('reprise' in r) {
        avertissements.push({ cle: 'erreurs.imports.ligne.repriseDOffice', params: { code: acquis.code } });
        signature = `REPRISE|${signature}`;
      } else {
        dette = { ...r, referencePv: acquis.referencePv };
        signature = `DETTE|${r.inscriptionId}|${r.matiereId}`;
      }
    } else if (!resultatLu && ctx.seuils && acquis.noteFinale != null) {
      const seuil = acquis.niveau === 'UE' ? ctx.seuils.ue : ctx.seuils.matiere;
      if (new Decimal(acquis.noteFinale).lessThan(seuil))
        avertissements.push({ cle: 'erreurs.imports.ligne.noteSousSeuil', params: { note: noteFinale, seuil } });
    }
  }

  const accepte = !motifs.length;
  return {
    ligne: numero,
    statut: accepte ? 'ACCEPTEE' : 'REJETEE',
    apercu,
    motifs,
    avertissements,
    differences: [],
    signature: accepte ? signature : 'REJETEE',
    ...(accepte ? { etudiantId: etudiant!.id, ...(nonValidee ? { dette } : { acquis: acquis! }) } : {}),
  };
}
