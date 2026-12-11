// Jeu de règles par défaut du jeu de données de développement : valeurs de docs/regles-de-gestion.md § 1.
// C'est le seul endroit du code où ces valeurs sont écrites (invariant 7) ; l'application les lit ensuite en base.
import type { JeuRegles } from '@fseg/contrats';

// RG-27 : grille de notation transmise le 08/12/2026, sur 20, par minimum croissant.
// Limite de l'échec à 7 (Q22-bis, close le 10/12/2026), modifiable ici ou à l'écran É-04.
const GRILLE_NOTATION: JeuRegles['grilleNotation'] = [
  { min: '0', cote: 'F', points: '0', mentionFr: 'Échec', mentionEn: 'Failed', abrege: 'E / F' },
  { min: '6', cote: 'E', points: '0', mentionFr: 'Échec', mentionEn: 'Failed', abrege: 'E / F' },
  { min: '7', cote: 'D', points: '1', mentionFr: 'Insuffisant', mentionEn: 'Poor', abrege: 'I / P' },
  { min: '8', cote: 'D+', points: '1.3', mentionFr: 'Insuffisant', mentionEn: 'Poor', abrege: 'I / P' },
  { min: '9', cote: 'C-', points: '1.7', mentionFr: 'Insuffisant', mentionEn: 'Poor', abrege: 'I / P' },
  { min: '10', cote: 'C', points: '2', mentionFr: 'Passable', mentionEn: 'Average', abrege: 'P / A' },
  { min: '11', cote: 'C+', points: '2.3', mentionFr: 'Passable', mentionEn: 'Average', abrege: 'P / A' },
  { min: '12', cote: 'B-', points: '2.7', mentionFr: 'Assez-bien', mentionEn: 'Fairly good', abrege: 'AB / FG' },
  { min: '13', cote: 'B', points: '3', mentionFr: 'Assez-bien', mentionEn: 'Fairly good', abrege: 'AB / FG' },
  { min: '14', cote: 'B+', points: '3.3', mentionFr: 'Bien', mentionEn: 'Good', abrege: 'B / G' },
  { min: '15', cote: 'A-', points: '3.7', mentionFr: 'Bien', mentionEn: 'Good', abrege: 'B / G' },
  { min: '16', cote: 'A', points: '3.8', mentionFr: 'Très bien', mentionEn: 'Very good', abrege: 'TB / VG' },
  { min: '18', cote: 'A+', points: '4', mentionFr: 'Excellent', mentionEn: 'Excellent', abrege: 'Ex' },
];

export const JEU_REGLES_PAR_DEFAUT: JeuRegles = {
  td: { presenceMax: 8, controleContinuMax: 12, ccSeulMax: 20 },
  ponderation: 'PAR_MATIERE',
  matiereSansTd: 'NOTE_EXAMEN',
  arrondi: { decimales: 2, mode: 'HALF_UP' },
  grilleNotation: GRILLE_NOTATION,
  seuilValidation: { matiere: '10', ue: '10' },
  ponderationUe: 'CREDITS', // A CONFIRMER (Q25)
  validation: 'UE_AVEC_COMPENSATION',
  statistiques: {
    tranchesNotes: ['0', '2', '4', '6', '8', '10', '12', '14', '16', '18', '20'],
    tranchesCredits: ['0', '15', '20', '25', '30', '35', '40', '43', '45', '50', '55', '60'],
  },
  retenue: { seuilPublication: 'DROITS_ANNUELS', pvJuryInclutRetenus: true },
  absenceExamen: 'NON_VALIDE_SANS_NOTE', // absence en rattrapage : A CONFIRMER (Q4-bis)
  rattrapage: { eligibles: 'MATIERES_NON_VALIDEES', remplace: 'EXAMEN', conserveTd: true }, // A CONFIRMER (Q6-bis)
  droitsUniversitaires: { semestre1Min: 25000, semestre2Min: 50000, total: 50000, cumul: true },
  fraisPreinscription: { bordereau: 11000, dontPreinscription: 6000, dontFraisMedicaux: 5000 },
  fraisMedicaux: { nouveau: 5000, ancien: 3000 },
  classement: { exAequo: 'MEME_RANG_ORDRE_ALPHABETIQUE', ordre: 'DECROISSANT' },
  deliberation: { sessions: ['RATTRAPAGE'], individuelles: false },
  mentionRattrapage: '(R)',
  arrieres: { reportes: true, bloqueInscription: false }, // A CONFIRMER (Q66)
  saisieTdParEnseignant: false,
  delaiRequetesJours: 7,
  capitalisation: null, // RG-12 bloquée (Q7)
  redoublement: {
    conserveAcquis: 'UE_ET_MATIERE',
    tdMatiereReprise: 'REFAIT',
    pvMatiereReprise: 'ANNEE_EN_COURS',
    mentionPv: null,
    droits: 'IDENTIQUES',
    redoublementsMax: null,
  },
  dettes: { autorisees: null, maxUe: null, maxCredits: null }, // A CONFIRMER (Q17-bis)
};
