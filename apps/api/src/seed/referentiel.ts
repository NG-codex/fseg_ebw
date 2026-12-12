// Référentiel du jeu de données de développement (I0-03) : structure des formations (RG-32) et rattachement des
// 10 maquettes officielles 2025-2026 (docs/referentiel/maquettes-2025-2026.json) à cette structure.
// Ce sont des DONNÉES de démonstration, pas des règles : chaque année, la faculté charge sa maquette par
// l'import (É-05) ou le modèle Excel (É-27). Codes de filières et de spécialités PROVISOIRES (Q29, Q80).

export const CYCLES = [
  { code: 'LIC', libelle: 'Licence', libelleEn: 'Bachelor', actif: true },
  { code: 'MAS', libelle: 'Master', libelleEn: 'Master', actif: true },
  { code: 'DOC', libelle: 'Doctorat', libelleEn: 'Doctorate', actif: false }, // ouvert à la FSEG, non géré (Q28)
] as const;

export const NIVEAUX = [
  { code: 'L1', libelle: 'Licence 1', libelleEn: 'Bachelor year 1', ordre: 1, cycle: 'LIC' },
  { code: 'L2', libelle: 'Licence 2', libelleEn: 'Bachelor year 2', ordre: 2, cycle: 'LIC' },
  { code: 'L3', libelle: 'Licence 3', libelleEn: 'Bachelor year 3', ordre: 3, cycle: 'LIC' },
  { code: 'M1', libelle: 'Master 1', libelleEn: 'Master year 1', ordre: 4, cycle: 'MAS' },
  { code: 'M2', libelle: 'Master 2', libelleEn: 'Master year 2', ordre: 5, cycle: 'MAS' },
] as const;

// Tronc commun L1-L2 : code SEG (Q29). À partir du niveau 3 : filières Économie et Gestion, avec spécialités.
export const FILIERES = [
  {
    code: 'SEG',
    libelle: 'Sciences économiques et de gestion (tronc commun)',
    libelleEn: 'Economics and management (common core)',
  },
  { code: 'ECO', libelle: 'Économie', libelleEn: 'Economics' },
  { code: 'GES', libelle: 'Gestion', libelleEn: 'Management' },
] as const;

export const SPECIALITES = [
  { code: 'AED', filiere: 'ECO', libelle: 'Analyse économique et décentralisation' },
  { code: 'IES', filiere: 'ECO', libelle: 'Ingénierie économique et statistique' },
  { code: 'CCA', filiere: 'GES', libelle: 'Comptabilité, contrôle, audit' },
  { code: 'EMI', filiere: 'GES', libelle: 'Entrepreneuriat et management de l’innovation' },
  { code: 'MSO', filiere: 'GES', libelle: 'Marketing, stratégie, organisation' },
] as const;

// Les maquettes ne donnent pas le semestre des UE (Q54, réponse attendue le 18/12/2026). Semestre 2 déduit des
// codes et des totaux de crédits (30 + 30 pour chaque maquette, sauf Master 1 CCA : 40 + 20) : PROVISOIRE.
// Toute UE absente de ces listes est au semestre 1.
interface RattachementMaquette {
  niveau: string;
  filiere: string;
  specialite: string | null;
  uesSemestre2: string[];
}

const L3_SEMESTRE_2 = [
  'FII3412',
  'RPP3412',
  'TEE3412',
  'COE3412',
  'DFE3412',
  'FCG3412',
  'GPI3412',
  'ECS3413',
  'MBD3412',
  'MAA3412',
  'TDV3412',
  'AUF3412',
  'COA3412',
];

export const MAQUETTES: Record<string, RattachementMaquette> = {
  'matiere l1.PDF': { niveau: 'L1', filiere: 'SEG', specialite: null, uesSemestre2: ['APE1402', 'ENV1402', 'OAD1402'] },
  'matiere licence 2.PDF': {
    niveau: 'L2',
    filiere: 'SEG',
    specialite: null,
    uesSemestre2: ['ECG214', 'ECG224', 'ECG234', 'ECG244', 'ECG254'],
  },
  'matiere aed lic 3.PDF': { niveau: 'L3', filiere: 'ECO', specialite: 'AED', uesSemestre2: L3_SEMESTRE_2 },
  'matiere ies lic 3.PDF': { niveau: 'L3', filiere: 'ECO', specialite: 'IES', uesSemestre2: L3_SEMESTRE_2 },
  'matiere emi lic 3.PDF': { niveau: 'L3', filiere: 'GES', specialite: 'EMI', uesSemestre2: L3_SEMESTRE_2 },
  'matiere mso lic 3.PDF': { niveau: 'L3', filiere: 'GES', specialite: 'MSO', uesSemestre2: L3_SEMESTRE_2 },
  'matriere cca lic 3.PDF': { niveau: 'L3', filiere: 'GES', specialite: 'CCA', uesSemestre2: L3_SEMESTRE_2 },
  'matiere cca master 1.PDF': { niveau: 'M1', filiere: 'GES', specialite: 'CCA', uesSemestre2: ['AFG4422', 'AUD4422'] },
  'matiere ies master 1.PDF': { niveau: 'M1', filiere: 'ECO', specialite: 'IES', uesSemestre2: ['ENV4412', 'MCD4412'] },
  'matiere master 1 emi.PDF': { niveau: 'M1', filiere: 'GES', specialite: 'EMI', uesSemestre2: ['DVE4422', 'ENV4422'] },
};

// Structure du fichier docs/referentiel/maquettes-2025-2026.json.
export interface MaquetteSource {
  fichier: string;
  cycle: string;
  niveau: string;
  specialite: string;
  ues: {
    code: string;
    intitule: string;
    credits: number;
    matieres: { code: string; intitule: string; ee: number; td: number; tpe: number; credits: number }[];
  }[];
}
