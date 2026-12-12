// 60 étudiants FICTIFS du jeu de développement (I0-03), générés de façon déterministe : mêmes noms, mêmes
// matricules et mêmes paiements à chaque exécution. Aucun nom réel. Les situations de paiement couvrent les cas
// des règles RG-08, RG-09, RG-29 et RG-52 (exemples E10, E11), pour les listes d'autorisation de la phase 1.

const NOMS = [
  'ABENA',
  'ATANGANA',
  'BELINGA',
  'EBODE',
  'ESSOMBA',
  'ETOA',
  'MBALLA',
  'MBARGA',
  'MEBENGA',
  'MENDO',
  'NDONGO',
  'NGONO',
  'NKOLO',
  'NTSAMA',
  'OBAMA',
  'ONANA',
  'OWONA',
  'TSALA',
  'ZAMBO',
  'ZOA',
];
const PRENOMS_F = [
  'Claire',
  'Brigitte',
  'Estelle',
  'Josiane',
  'Mireille',
  'Nadège',
  'Pauline',
  'Sandrine',
  'Vanessa',
  'Yolande',
];
const PRENOMS_M = ['Arnaud', 'Boris', 'Cédric', 'Didier', 'Fabrice', 'Hervé', 'Junior', 'Landry', 'Patrick', 'Serge'];
const LIEUX = ['Ebolowa', 'Sangmélima', 'Kribi', 'Yaoundé', 'Ambam', 'Mvangan', 'Lolodorf', 'Djoum'];

export type SituationPaiement =
  | { droits: number[]; annule?: number } // montants des reçus de droits ; `annule` = indice d'un reçu annulé
  | { droits: number[]; moratoire: 'VALIDE' | 'NON_VALIDE' };

export interface EtudiantFictif {
  matricule: string;
  noms: string;
  prenoms: string;
  sexe: 'M' | 'F';
  dateNaissance: Date;
  lieuNaissance: string;
  niveau: 'L1' | 'L3';
  specialite: string | null;
  ancien: boolean; // RG-52 : un ancien paie 3 000 FCFA de frais médicaux à l'inscription
  fraisMedicauxPayes: boolean;
  paiement: SituationPaiement;
}

function personne(i: number): Pick<EtudiantFictif, 'noms' | 'prenoms' | 'sexe' | 'dateNaissance' | 'lieuNaissance'> {
  const sexe = i % 2 === 0 ? 'F' : 'M';
  const prenoms = (sexe === 'F' ? PRENOMS_F : PRENOMS_M)[(i * 7) % 10]!;
  return {
    noms: `${NOMS[i % NOMS.length]!} ${NOMS[(i * 3 + 5) % NOMS.length]!}`,
    prenoms,
    sexe,
    dateNaissance: new Date(Date.UTC(2003 + (i % 5), (i * 5) % 12, 1 + ((i * 11) % 28))),
    lieuNaissance: LIEUX[i % LIEUX.length]!,
  };
}

// L1 (nouveaux, entrés en 2026) : bordereau de préinscription payé, sauf trois cas de « préinscription non payée ».
function situationL1(i: number): SituationPaiement {
  if (i < 16) return { droits: [50000] }; // droits annuels en une fois : autorisé S1 et S2
  if (i < 28) return { droits: [25000] }; // première tranche : autorisé S1 seulement
  if (i < 32) return { droits: [15000, 10000] }; // E10 : deux reçus cumulés, autorisé S1
  if (i < 34) return { droits: [25000, 25000], annule: 1 }; // E11 : un reçu annulé, non autorisé S2
  if (i < 37) return { droits: [10000] }; // sous le seuil : non autorisé
  if (i < 39) return { droits: [], moratoire: 'VALIDE' }; // RG-29 : moratoire validé par RF, autorisé S1
  return { droits: [], moratoire: 'NON_VALIDE' }; // moratoire saisi, sans effet avant validation
}

export function etudiantsFictifs(): EtudiantFictif[] {
  const liste: EtudiantFictif[] = [];
  for (let i = 0; i < 40; i++) {
    liste.push({
      ...personne(i),
      matricule: `26EM${String(i + 1).padStart(4, '0')}A`, // RG-34 : entrée en L1 en 2026
      niveau: 'L1',
      specialite: null,
      ancien: false,
      fraisMedicauxPayes: ![5, 20, 30].includes(i),
      paiement: situationL1(i),
    });
  }
  const specialitesL3 = ['AED', 'IES', 'CCA', 'EMI', 'MSO'];
  for (let j = 0; j < 20; j++) {
    liste.push({
      ...personne(40 + j),
      matricule: `24EM${String(j + 1).padStart(4, '0')}A`, // entré en L1 en 2024, en L3 cette année
      niveau: 'L3',
      specialite: specialitesL3[j % specialitesL3.length]!,
      ancien: true,
      fraisMedicauxPayes: j < 15,
      paiement: j === 19 ? { droits: [] } : { droits: [j % 2 === 0 ? 50000 : 25000] },
    });
  }
  return liste;
}

// Dernier numéro utilisé par année d'entrée dans les matricules ci-dessus (compteur RG-34).
export const DERNIERS_NUMEROS: Record<string, number> = { '26EM': 40 };
