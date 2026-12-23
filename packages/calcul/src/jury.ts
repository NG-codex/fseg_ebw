// Jury de synthèse (RG-44) : synthèse d'un parcours (année ou cycle) à partir des résultats de semestre produits
// par le moteur, admission provisoire et listes (initiale, additive, rectificative) : fonctions pures.
// Aucune valeur métier n'est écrite ici (invariant 7) : arrondi et grille viennent du jeu de règles. La règle de
// passage (RG-12) n'est pas fixée : l'admission retenue ici est la capitalisation de tous les crédits du parcours.
// A CONFIRMER (Q7) : passage avec dettes (L1 vers L2, Q17) et critères du jury non transmis.
import { Decimal } from 'decimal.js';
import { classer } from './classement.js';
import { apprecier } from './grille.js';
import { arrondir } from './notes.js';
import type { ReglesCalcul } from './types.js';

// Résultat d'un semestre tel que le moteur l'a produit (dernière exécution de la session qui fait foi).
export interface PeriodeJury {
  credits: Decimal; // crédits du semestre
  creditsAcquis: Decimal | null;
  moyenne: Decimal | null; // moyenne délibérée, à défaut calculée ; null : non calculée (absence)
}

// Une année du parcours : ses semestres et le bilan de l'année du moteur (crédits acquis, décision CREDITS_ANNUELS
// comprise, RG-13) ; sans bilan, la somme des crédits acquis des semestres.
export interface AnneeJury {
  semestres: readonly PeriodeJury[];
  creditsAcquisAnnee: Decimal | null;
}

export interface SyntheseJury {
  credits: Decimal;
  creditsAcquis: Decimal;
  pourcentage: Decimal; // % de crédits capitalisés, arrondi comme une moyenne
  moyenne: Decimal | null; // moyenne sur 20 pondérée par les crédits ; null si une période n'a pas de moyenne
  mentionFr: string | null;
  mentionEn: string | null;
  admis: boolean;
}

const CENT = new Decimal(100);

// Synthèse d'un parcours (une année pour un jury de passage, les années du cycle pour un jury de diplomation) :
// Σ crédits, Σ crédits acquis, moyenne = Σ (moyenne du semestre × crédits) / Σ crédits, arrondie (RG-04), mention
// de la grille (RG-27, sans cote ni moyenne sur 4 : RG-44). Admis : 100 % des crédits capitalisés et une moyenne
// calculée (A CONFIRMER, Q7). Sans semestre ou sans crédit : non admis.
export function synthetiserParcours(
  annees: readonly AnneeJury[],
  r: Pick<ReglesCalcul, 'arrondi' | 'grilleNotation'>,
): SyntheseJury {
  let credits = new Decimal(0);
  let acquis = new Decimal(0);
  let somme: Decimal | null = new Decimal(0);
  for (const a of annees) {
    let acquisSemestres = new Decimal(0);
    for (const p of a.semestres) {
      credits = credits.plus(p.credits);
      acquisSemestres = acquisSemestres.plus(p.creditsAcquis ?? 0);
      somme = somme === null || p.moyenne === null ? null : somme.plus(p.moyenne.times(p.credits));
    }
    acquis = acquis.plus(a.creditsAcquisAnnee ?? acquisSemestres);
  }
  const pourcentage = credits.isZero() ? new Decimal(0) : arrondir(acquis.times(CENT).div(credits), r);
  const moyenne = somme === null || credits.isZero() ? null : arrondir(somme.div(credits), r);
  const a = moyenne === null ? null : apprecier(moyenne, r.grilleNotation);
  return {
    credits,
    creditsAcquis: acquis,
    pourcentage,
    moyenne,
    mentionFr: a?.mentionFr ?? null,
    mentionEn: a?.mentionEn ?? null,
    admis: moyenne !== null && acquis.gte(credits),
  };
}

export interface CandidatJury {
  etudiantId: string;
  nom: string; // ordre alphabétique des ex aequo
  synthese: SyntheseJury;
}

export interface LigneListeJury {
  etudiantId: string;
  rang: number;
}

// Liste par ordre de mérite (RG-17 : moyenne décroissante, ex aequo au même rang, ordre alphabétique) des seuls
// admis. Un étudiant déjà présent sur une liste précédente du même jury (`exclus`) n'y figure pas : la liste
// additive ne contient que les nouveaux admis (RG-44).
export function listerAdmis(
  candidats: readonly CandidatJury[],
  exclus: ReadonlySet<string> = new Set(),
): LigneListeJury[] {
  const admis = candidats.filter((c) => c.synthese.admis && !exclus.has(c.etudiantId));
  return classer(
    admis.map((c) => ({ inscriptionId: c.etudiantId, nom: c.nom, moyenne: c.synthese.moyenne })),
    'DECROISSANT',
  ).map((l) => ({ etudiantId: l.inscriptionId, rang: l.rang }));
}

export interface ValeursListees {
  etudiantId: string;
  pourcentage: string;
  moyenne: string | null;
  mentionFr: string | null;
}

export interface Rectification {
  retraits: string[]; // ne remplissent plus les conditions : retirés par la liste rectificative
  corrections: string[]; // toujours admis, mais pourcentage, moyenne ou mention ont changé
}

// Liste rectificative (RG-44) : écarts entre une liste signée (jamais modifiée) et la situation actuelle. Un étudiant
// absent des candidats (plus de résultat) ou non admis est retiré ; un admis dont une valeur imprimée a changé est
// corrigé. Les valeurs comparées sont celles imprimées (moyenne à deux décimales, pourcentage, mention).
export function rectifierListe(signee: readonly ValeursListees[], candidats: readonly CandidatJury[]): Rectification {
  const actuels = new Map(candidats.map((c) => [c.etudiantId, c.synthese]));
  const retraits: string[] = [];
  const corrections: string[] = [];
  for (const l of signee) {
    const s = actuels.get(l.etudiantId);
    if (!s?.admis) retraits.push(l.etudiantId);
    else if (
      s.pourcentage.toFixed(2) !== l.pourcentage ||
      s.moyenne!.toFixed(2) !== l.moyenne ||
      s.mentionFr !== l.mentionFr
    )
      corrections.push(l.etudiantId);
  }
  return { retraits, corrections };
}
