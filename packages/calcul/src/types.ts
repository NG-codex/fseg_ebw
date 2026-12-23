// Types du moteur de calcul des résultats (docs/regles-de-gestion.md § 3 ; dossier de conception, partie 30).
// Notes, moyennes, crédits et pondérations sont des Decimal (decimal.js), jamais des number (invariant 8).
import type { Decimal } from 'decimal.js';

export type ModeTd = 'PRESENCE_ET_CC' | 'CC_SEUL';
// RG-65 : calcul de la note finale de matière choisi pour la session (PONDERE : maquette, RG-02 ; SIMPLE : moyenne
// arithmétique des notes de la matière, sans poids).
export type ModeCalcul = 'PONDERE' | 'SIMPLE';
export type TypeLigneProgramme = 'COURANTE' | 'REPRISE' | 'DETTE';
export type StatutInscriptionCalcul = 'NOUVEAU' | 'REDOUBLANT' | 'PASSAGE_CONDITIONNEL';
export type StatutResultat = 'VALIDE' | 'NON_VALIDE' | 'ABSENT' | 'INCOMPLET';
export type PorteeDecision = 'NOTE_EXAMEN' | 'MATIERE' | 'UE' | 'SEMESTRE' | 'CREDITS_ANNUELS';

// Tranche de la grille de notation (RG-27), en chaînes décimales comme dans JeuRegles.
export interface TrancheGrilleCalcul {
  min: string;
  cote: string;
  points: string;
  mentionFr: string;
  mentionEn: string;
  abrege: string;
}

// Partie du jeu de règles lue par le moteur. `JeuRegles` (@fseg/contrats) en est un sur-ensemble et s'y affecte
// directement : le moteur ne dépend ni de Zod ni des contrats.
export interface ReglesCalcul {
  td: { presenceMax: number; controleContinuMax: number; ccSeulMax: number }; // RG-01
  arrondi: { decimales: number; mode: 'HALF_UP' }; // RG-04
  grilleNotation: readonly TrancheGrilleCalcul[]; // RG-27
  seuilValidation: { matiere: string; ue: string }; // RG-05
  ponderationUe: 'CREDITS' | 'COEFFICIENTS'; // RG-05, Q25
  statistiques: { tranchesNotes: readonly string[]; tranchesCredits: readonly string[] }; // RG-28
  classement: { ordre: 'DECROISSANT' | 'CROISSANT' }; // RG-17
  mentionRattrapage: string; // RG-23b
  redoublement: {
    conserveAcquis: 'AUCUN' | 'UE' | 'UE_ET_MATIERE'; // RG-20
    tdMatiereReprise: 'CONSERVE' | 'REFAIT' | 'MEILLEURE'; // RG-21
  };
}

// ---------- Entrées ----------

export interface MatiereCalcul {
  id: string;
  code: string;
  ueId: string;
  credits: Decimal;
  coefficient: Decimal | null; // utilisé seulement si ponderationUe = COEFFICIENTS (à défaut : les crédits)
  // Pondération de la maquette, en pourcentages dont la somme vaut 100 (RG-02) ; poidsTd = 0 : matière sans TD (RG-03).
  poidsEe: Decimal;
  poidsTd: Decimal;
  poidsTpe: Decimal;
  modeTd: ModeTd;
}

export interface UeCalcul {
  id: string;
  code: string;
  credits: Decimal;
  semestre: 1 | 2;
}

// Note de TD saisie (RG-01) : présence et participation (vide en CC_SEUL) et contrôle continu.
export interface SaisieTd {
  presence: Decimal | null;
  cc: Decimal | null;
}

// Copie d'examen : ABSENT = note vide, jamais 0 (RG-06) ; PRESENT sans note = note manquante.
export interface CopieExamen {
  presence: 'PRESENT' | 'ABSENT';
  note: Decimal | null;
}

export interface LigneProgrammeCalcul {
  matiereId: string;
  type: TypeLigneProgramme;
  dispensee: boolean; // matière acquise : note de l'acquis reprise telle quelle (RG-20)
  noteTdReportee: Decimal | null; // TD de l'acquis ou du dernier résultat (RG-21)
}

export interface AcquisCalcul {
  noteFinale: Decimal;
  creditsAcquis: Decimal | null; // null : crédits de la matière
}

export interface InscriptionCalcul {
  id: string;
  nom: string; // noms et prénoms : ordre alphabétique des ex aequo (RG-17)
  // Formation de l'inscription (niveau, filière, spécialité) : cible des décisions SEMESTRE et CREDITS_ANNUELS
  // (RG-13) et regroupement des statistiques annuelles des crédits (RG-28). Absente : « ANNEE » (toute la session).
  formationId?: string;
  statut: StatutInscriptionCalcul;
  programmeValide: boolean; // programme validé par RE (obligatoire hors NOUVEAU, RG-19, E17)
  programme: LigneProgrammeCalcul[]; // seules ces matières sont calculées (RG-19)
  notesTd: Record<string /* matiereId */, SaisieTd | undefined>;
  notesTpe?: Record<string /* matiereId */, Decimal | undefined>; // seulement si poidsTpe > 0 (Q53)
  examens: Record<string /* matiereId */, CopieExamen | undefined>; // session normale
  examensRattrapage?: Record<string /* matiereId */, CopieExamen | undefined>; // session de rattrapage (RG-11)
  acquis: Record<string /* matiereId de l'année */, AcquisCalcul | undefined>; // matières dispensées (RG-20)
  creditsAutresSemestres?: Decimal; // crédits acquis à l'autre semestre de l'année (session de semestre 2)
}

export interface DecisionJury {
  id: string;
  type: 'COLLECTIVE' | 'INDIVIDUELLE';
  portee: PorteeDecision;
  // Matière (NOTE_EXAMEN, MATIERE), UE, formation (SEMESTRE, CREDITS_ANNUELS). Visent aussi toute la session :
  // « S1 » / « S2 » (SEMESTRE) et l'identifiant de la session (CREDITS_ANNUELS, décisions saisies avant le 23/12/2026).
  referenceId: string;
  inscriptionId: string | null; // décision individuelle
  borneInferieure: Decimal | null; // incluse ; null : sans borne
  borneSuperieure: Decimal | null; // exclue (RG-13) ; null : sans borne
  noteAttribuee: Decimal | null;
  creditsAttribues: Decimal | null; // CREDITS_ANNUELS
  ordre: number;
  statut: 'ACTIVE' | 'ANNULEE';
}

export interface EntreeCalcul {
  // modeCalcul : RG-65 (PONDERE par défaut) ; le rattrapage reprend celui de la session normale.
  session: { id: string; semestre: 1 | 2; type: 'NORMALE' | 'RATTRAPAGE'; modeCalcul?: ModeCalcul };
  matieres: MatiereCalcul[];
  ues: UeCalcul[];
  inscriptions: InscriptionCalcul[];
  decisions: DecisionJury[];
}

// ---------- Sorties ----------

export interface Appreciation {
  cote: string;
  points: Decimal;
  mentionFr: string;
  mentionEn: string;
  abrege: string;
}

// Origine de l'acquisition d'une matière : note ≥ seuil, compensation dans l'UE validée (RG-05), dispense (RG-20)
// ou décision du jury (RG-13).
export type Acquisition = 'NOTE' | 'COMPENSATION' | 'DISPENSE' | 'DECISION_JURY';

interface ResultatCommun {
  inscriptionId: string;
  referenceId: string;
  noteCalculee: Decimal | null; // sans décision du jury
  noteDeliberee: Decimal | null; // après décisions, si elles changent la note (RG-13) ; sinon null
  decisionId: string | null; // dernière décision appliquée directement à ce résultat
  statut: StatutResultat;
  credits: Decimal;
  creditsAcquis: Decimal;
  appreciation: Appreciation | null; // RG-27, sur la note retenue (délibérée, sinon calculée)
}

export interface ResultatMatiere extends ResultatCommun {
  niveau: 'MATIERE';
  ueId: string;
  type: TypeLigneProgramme;
  dispensee: boolean;
  noteTd: Decimal | null;
  noteTpe: Decimal | null;
  noteExamen: Decimal | null; // note d'examen retenue pour la session (note SR si recomposée)
  noteExamenDeliberee: Decimal | null; // décision NOTE_EXAMEN
  acquise: boolean;
  acquisition: Acquisition | null;
  recomposeRattrapage: boolean; // RG-23b : matière recomposée en session de rattrapage
  mentionRattrapage: string | null; // « (R) » si recomposée
  exclueDesMoyennes: boolean; // ligne DETTE (RG-23, RG-47)
}

export interface ResultatUe extends ResultatCommun {
  niveau: 'UE';
  parDecisionJury: boolean; // UE acquise par une décision CREDITS_ANNUELS
}

export interface ResultatSemestre extends ResultatCommun {
  niveau: 'SEMESTRE';
  mgp: Decimal | null; // moyenne pondérée sur 4 (RG-27) ; null si une UE n'a pas de moyenne
}

// Bilan de l'année (session du semestre 2) : crédits de ce semestre + creditsAutresSemestres.
export interface ResultatAnnee {
  niveau: 'ANNEE';
  inscriptionId: string;
  referenceId: 'ANNEE';
  creditsCalcules: Decimal;
  creditsAcquis: Decimal; // après décision CREDITS_ANNUELS
  decisionId: string | null;
  passage: null; // RG-12 BLOQUÉE (Q7) : anomalie REGLE_NON_DEFINIE
}

export type ResultatCalcule = ResultatMatiere | ResultatUe | ResultatSemestre | ResultatAnnee;

export interface TrancheStatistique {
  min: Decimal;
  max: Decimal;
  maxInclus: boolean;
  effectif: number;
  pourcentage: Decimal;
  effectifCumule: number;
  pourcentageCumule: Decimal;
}

export interface Statistique {
  niveau: 'MATIERE' | 'UE' | 'CREDITS_ANNUELS';
  referenceId: string;
  inscrits: number;
  presents: number;
  valides: number;
  tranches: TrancheStatistique[]; // du haut vers le bas, comme sur les fiches (RG-28)
}

export type CodeAnomalie =
  'NOTE_MANQUANTE' | 'HORS_BAREME' | 'PROGRAMME_NON_VALIDE' | 'REGLE_NON_DEFINIE' | 'MOYENNE_NON_CALCULEE';

export interface Anomalie {
  code: CodeAnomalie;
  bloquante: boolean; // NOTE_MANQUANTE, HORS_BAREME, PROGRAMME_NON_VALIDE : le service n'enregistre rien (F-28)
  inscriptionId?: string;
  matiereId?: string;
  detail: string;
}

export interface AcquisACreer {
  inscriptionId: string;
  niveau: 'MATIERE' | 'UE';
  reference: string; // id de la matière ou de l'UE
  code: string;
  noteFinale: Decimal | null; // note retenue (délibérée si décision) ; null pour une matière d'une UE acquise sans note
  noteTd: Decimal | null;
  creditsAcquis: Decimal;
}

export interface LigneClassement {
  inscriptionId: string;
  nom: string;
  moyenne: Decimal;
  rang: number;
}

export interface SortieCalcul {
  resultats: ResultatCalcule[];
  statistiques: Statistique[];
  classement: LigneClassement[];
  admisRattrapage: { inscriptionId: string; matiereIds: string[] }[];
  acquisACreer: AcquisACreer[];
  anomalies: Anomalie[];
  empreinteEntrees: string;
}
