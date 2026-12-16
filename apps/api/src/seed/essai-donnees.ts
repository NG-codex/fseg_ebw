// Données FICTIVES du jeu d'essai (`pnpm db:seed:essai`) : étudiants de tous les niveaux, personnel et
// enseignants, pour un essai d'utilisation par l'équipe métier. Générées de façon déterministe (mêmes noms, mêmes
// matricules, mêmes paiements à chaque exécution) ; aucun nom réel. Le jeu d'essai s'ajoute au jeu de
// développement (etudiants.ts) sans le modifier : ses matricules continuent la numérotation de celui-ci.
import type { SituationPaiement } from './etudiants.js';

export type NiveauEssai = 'L1' | 'L2' | 'L3' | 'M1' | 'M2';
export type StatutEssai = 'NOUVEAU' | 'REDOUBLANT' | 'PASSAGE_CONDITIONNEL';

// Acquis historiques (RG-20) : toutes les UE de la formation indiquée, sauf celles dont l'indice (UE triées par
// code) figure dans `sauf`. Repris des PV antérieurs, validés par le responsable des examens.
export interface AcquisEssai {
  niveau: 'L1' | 'L2' | 'L3';
  specialite: string | null;
  anneeLibelle: string;
  sauf: number[];
}

export interface EtudiantEssai {
  matricule: string;
  noms: string;
  prenoms: string;
  sexe: 'M' | 'F';
  dateNaissance: Date;
  lieuNaissance: string;
  nationalite: string;
  region: string | null;
  niveau: NiveauEssai;
  specialite: string | null; // null : tronc commun (L1, L2)
  statut: StatutEssai;
  nouveau: boolean; // entré à la faculté cette année : frais médicaux payés avec la préinscription (RG-52)
  fraisMedicauxPayes: boolean;
  paiement: SituationPaiement;
  acquis: AcquisEssai[];
}

const NOMS = [
  'ABEGA',
  'ADA',
  'AKOA',
  'ANGONG',
  'ASSOUMOU',
  'AVOM',
  'BEKONO',
  'BIYIK',
  'EDZOA',
  'EFFA',
  'EKOTTO',
  'ELLA',
  'ENAMA',
  'ENGOLO',
  'ESSAMA',
  'EYENGA',
  'FOUDA',
  'KOUNA',
  'MBIDA',
  'MBOUDOU',
  'MEDJO',
  'MESSI',
  'MEYE',
  'MINKO',
  'MVONDO',
  'NDZANA',
  'NGAH',
  'NGUELE',
  'NNA',
  'NOAH',
  'NSO',
  'NYOBE',
  'OBIANG',
  'OLINGA',
  'OMGBA',
  'ONDOA',
  'OYONO',
  'SIMO',
  'TCHOUA',
  'ZE',
];
const PRENOMS_F = [
  'Aline',
  'Anne-Marie',
  'Bernadette',
  'Carine',
  'Chantal',
  'Danielle',
  'Édith',
  'Flore',
  'Gisèle',
  'Hortense',
  'Irène',
  'Jeannette',
  'Laure',
  'Marlyse',
  'Murielle',
  'Odile',
  'Prisca',
  'Rachel',
  'Solange',
  'Thérèse',
  'Ursule',
  'Viviane',
];
const PRENOMS_M = [
  'Alain',
  'Bertrand',
  'Christian',
  'Daniel',
  'Emmanuel',
  'Franck',
  'Gaston',
  'Guy',
  'Ismaël',
  'Joël',
  'Léonce',
  'Martin',
  'Nestor',
  'Olivier',
  'Paul',
  'Raoul',
  'Rodrigue',
  'Samuel',
  'Thierry',
  'Ulrich',
  'Vincent',
  'Yannick',
];
// Lieu de naissance → région (Cameroun) ; les étudiants étrangers ont une région nulle.
const LIEUX: [string, string][] = [
  ['Ebolowa', 'Sud'],
  ['Sangmélima', 'Sud'],
  ['Kribi', 'Sud'],
  ['Ambam', 'Sud'],
  ['Ebolowa', 'Sud'],
  ['Yaoundé', 'Centre'],
  ['Mbalmayo', 'Centre'],
  ['Douala', 'Littoral'],
  ['Bafoussam', 'Ouest'],
  ['Bertoua', 'Est'],
  ['Bamenda', 'Nord-Ouest'],
  ['Garoua', 'Nord'],
];

function personne(
  i: number,
  anneeNaissance: number,
): Pick<EtudiantEssai, 'noms' | 'prenoms' | 'sexe' | 'dateNaissance' | 'lieuNaissance' | 'nationalite' | 'region'> {
  const sexe = i % 2 === 0 ? 'F' : 'M';
  const prenoms = sexe === 'F' ? PRENOMS_F : PRENOMS_M;
  const premier = NOMS[i % NOMS.length]!;
  const second = NOMS[(i * 3 + 7 + Math.floor(i / NOMS.length) * 11) % NOMS.length]!;
  const [lieu, region] = LIEUX[(i * 5) % LIEUX.length]!;
  // Quelques étudiants des pays voisins d'Ebolowa.
  const etranger = i % 29 === 11 ? ['Gabonaise', 'Oyem'] : i % 37 === 19 ? ['Équato-guinéenne', 'Bata'] : null;
  return {
    noms: premier === second ? premier : `${premier} ${second}`,
    prenoms: prenoms[Math.floor(i / 2) % prenoms.length]!,
    sexe,
    dateNaissance: new Date(Date.UTC(anneeNaissance + (i % 3), (i * 5) % 12, 1 + ((i * 11) % 28))),
    lieuNaissance: etranger ? etranger[1]! : lieu,
    nationalite: etranger ? etranger[0]! : 'Camerounaise',
    region: etranger ? null : region,
  };
}

// Situation de paiement des droits universitaires (RG-08, RG-09, RG-29) : surtout des étudiants en règle, et
// quelques cas à traiter pendant l'essai (sous le seuil, rien payé, moratoire validé ou en attente).
function situation(i: number): SituationPaiement {
  const k = i % 20;
  if (k < 10) return { droits: [50000] };
  if (k < 15) return { droits: [25000] };
  if (k < 17) return { droits: [25000, 25000] };
  if (k === 17) return { droits: [] };
  if (k === 18) return { droits: [], moratoire: 'VALIDE' };
  return { droits: [10000], moratoire: 'NON_VALIDE' };
}

// Effectifs du jeu d'essai par formation (clé « niveau|spécialité ») et par statut : 305 étudiants.
interface Groupe {
  niveau: NiveauEssai;
  specialite: string | null;
  statut: StatutEssai;
  effectif: number;
  entree: string; // préfixe du matricule : année d'entrée + EM (RG-34)
  lettre: 'A' | 'B' | 'D' | 'C' | 'E'; // niveau d'entrée : A L1, B L2, D L3, C M1, E M2 (Q31, Q56)
  anneeNaissance: number;
  acquis: (j: number) => AcquisEssai[];
}

const SPECIALITES_L3 = ['AED', 'IES', 'CCA', 'EMI', 'MSO'];
export const SPECIALITES_MASTER = ['CCA', 'IES', 'EMI']; // spécialités de Master des maquettes 2025-2026

const GROUPES: Groupe[] = [
  {
    niveau: 'L1',
    specialite: null,
    statut: 'NOUVEAU',
    effectif: 72,
    entree: '26EM',
    lettre: 'A',
    anneeNaissance: 2006,
    acquis: () => [],
  },
  // Redoublants de L1 : trois UE de L1 sur cinq acquises en 2025-2026.
  {
    niveau: 'L1',
    specialite: null,
    statut: 'REDOUBLANT',
    effectif: 8,
    entree: '25EM',
    lettre: 'A',
    anneeNaissance: 2005,
    acquis: (j) => [{ niveau: 'L1', specialite: null, anneeLibelle: '2025-2026', sauf: [j % 5, (j + 2) % 5] }],
  },
  {
    niveau: 'L2',
    specialite: null,
    statut: 'NOUVEAU',
    effectif: 50,
    entree: '25EM',
    lettre: 'A',
    anneeNaissance: 2005,
    acquis: () => [{ niveau: 'L1', specialite: null, anneeLibelle: '2025-2026', sauf: [] }],
  },
  // Passage conditionnel (RG-22) : une UE de L1 non validée, dette à inscrire au programme dans É-22.
  {
    niveau: 'L2',
    specialite: null,
    statut: 'PASSAGE_CONDITIONNEL',
    effectif: 6,
    entree: '25EM',
    lettre: 'A',
    anneeNaissance: 2005,
    acquis: (j) => [{ niveau: 'L1', specialite: null, anneeLibelle: '2025-2026', sauf: [j % 5] }],
  },
  {
    niveau: 'L2',
    specialite: null,
    statut: 'REDOUBLANT',
    effectif: 4,
    entree: '24EM',
    lettre: 'A',
    anneeNaissance: 2004,
    acquis: (j) => [
      { niveau: 'L1', specialite: null, anneeLibelle: '2024-2025', sauf: [] },
      { niveau: 'L2', specialite: null, anneeLibelle: '2025-2026', sauf: [j % 11, (j + 4) % 11, (j + 7) % 11] },
    ],
  },
  ...SPECIALITES_L3.flatMap((specialite): Groupe[] => [
    {
      niveau: 'L3',
      specialite,
      statut: 'NOUVEAU',
      effectif: 16,
      entree: '24EM',
      lettre: 'A',
      anneeNaissance: 2004,
      acquis: () => [],
    },
    {
      niveau: 'L3',
      specialite,
      statut: 'REDOUBLANT',
      effectif: 1,
      entree: '23EM',
      lettre: 'A',
      anneeNaissance: 2003,
      acquis: () => [{ niveau: 'L3', specialite, anneeLibelle: '2025-2026', sauf: [1, 5] }],
    },
    // Entrée directe en L3 (titulaire d'un BTS ou d'un DUT, préinscription 2026).
    {
      niveau: 'L3',
      specialite,
      statut: 'NOUVEAU',
      effectif: 1,
      entree: '26EM',
      lettre: 'D',
      anneeNaissance: 2003,
      acquis: () => [],
    },
  ]),
  ...SPECIALITES_MASTER.flatMap((specialite): Groupe[] => [
    {
      niveau: 'M1',
      specialite,
      statut: 'NOUVEAU',
      effectif: 10,
      entree: '23EM',
      lettre: 'A',
      anneeNaissance: 2003,
      acquis: () => [],
    },
    // Entrée directe en M1 (licence d'une autre université, préinscription 2026).
    {
      niveau: 'M1',
      specialite,
      statut: 'NOUVEAU',
      effectif: 5,
      entree: '26EM',
      lettre: 'C',
      anneeNaissance: 2002,
      acquis: () => [],
    },
    {
      niveau: 'M2',
      specialite,
      statut: 'NOUVEAU',
      effectif: 10,
      entree: '25EM',
      lettre: 'C',
      anneeNaissance: 2001,
      acquis: () => [],
    },
  ]),
];

// Premier numéro libre par préfixe : le jeu de développement occupe déjà 26EM0001 à 0040 et 24EM0001 à 0020.
const PREMIER_NUMERO: Record<string, number> = { '26EM': 41, '24EM': 21 };

export function etudiantsEssai(): EtudiantEssai[] {
  const suivant = new Map<string, number>();
  const liste: EtudiantEssai[] = [];
  for (const g of GROUPES) {
    for (let j = 0; j < g.effectif; j++) {
      const i = liste.length;
      const numero = suivant.get(g.entree) ?? PREMIER_NUMERO[g.entree] ?? 1;
      suivant.set(g.entree, numero + 1);
      const nouveau = g.entree === '26EM';
      liste.push({
        ...personne(i + 100, g.anneeNaissance),
        matricule: `${g.entree}${String(numero).padStart(4, '0')}${g.lettre}`,
        niveau: g.niveau,
        specialite: g.specialite,
        statut: g.statut,
        nouveau,
        fraisMedicauxPayes: nouveau || i % 9 !== 4,
        paiement: situation(i),
        acquis: g.acquis(j),
      });
    }
  }
  return liste;
}

// Dernier numéro utilisé par préfixe dans le jeu d'essai (compteur RG-34, jamais en dessous).
export function derniersNumerosEssai(): Record<string, number> {
  const derniers: Record<string, number> = {};
  for (const e of etudiantsEssai()) {
    const prefixe = e.matricule.slice(0, 4);
    derniers[prefixe] = Math.max(derniers[prefixe] ?? 0, Number(e.matricule.slice(4, 8)));
  }
  return derniers;
}

// Personnel administratif fictif : deux comptes par profil de habilitations.yaml (hors enseignants), puis un par
// profil composé, dans l'ordre de cette liste.
export const PERSONNEL: { nom: string; prenoms: string }[] = [
  { nom: 'ATEBA', prenoms: 'Roger' },
  { nom: 'BILOA', prenoms: 'Hélène' },
  { nom: 'EVINA', prenoms: 'Georgette' },
  { nom: 'MANGA', prenoms: 'Jean-Claude' },
  { nom: 'NKODO', prenoms: 'Philomène' },
  { nom: 'ZANGA', prenoms: 'Patrice' },
  { nom: 'OWONO', prenoms: 'Lucienne' },
  { nom: 'ABOMO', prenoms: 'Fidèle' },
  { nom: 'ESSIANE', prenoms: 'Marthe' },
  { nom: 'MEKA', prenoms: 'Benoît' },
  { nom: 'NDJANA', prenoms: 'Colette' },
  { nom: 'ONGUENE', prenoms: 'Firmin' },
  { nom: 'MEBARA', prenoms: 'Agathe' },
  { nom: 'BIWOLE', prenoms: 'Siméon' },
  { nom: 'AYISSI', prenoms: 'Pélagie' },
  { nom: 'ELOUNDOU', prenoms: 'Gervais' },
  { nom: 'NGOA', prenoms: 'Cécile' },
  { nom: 'TSIMI', prenoms: 'Armand' },
];

// Enseignants fictifs : chacun reçoit un compte du profil des enseignants et la responsabilité de plusieurs
// matières (RG-40). Noms de famille distincts : ils forment l'identifiant du compte.
export const ENSEIGNANTS: { nom: string; prenoms: string; grade: string; departement: string }[] = [
  { nom: 'ABESSOLO', prenoms: 'Joseph', grade: 'Professeur', departement: 'Économie' },
  { nom: 'BELLA', prenoms: 'Martine', grade: 'Maître de conférences', departement: 'Gestion' },
  { nom: 'EDOU', prenoms: 'Pascal', grade: 'Chargé de cours', departement: 'Économie' },
  { nom: 'ESSONO', prenoms: 'Clarisse', grade: 'Chargé de cours', departement: 'Gestion' },
  { nom: 'MBALLA', prenoms: 'Hubert', grade: 'Maître de conférences', departement: 'Économie' },
  { nom: 'MENGUE', prenoms: 'Sylvie', grade: 'Assistant', departement: 'Gestion' },
  { nom: 'NGONO', prenoms: 'Albert', grade: 'Chargé de cours', departement: 'Économie' },
  { nom: 'NKOULOU', prenoms: 'Eugénie', grade: 'Professeur', departement: 'Gestion' },
  { nom: 'OBAM', prenoms: 'Michel', grade: 'Assistant', departement: 'Économie' },
  { nom: 'ONANA', prenoms: 'Régine', grade: 'Chargé de cours', departement: 'Gestion' },
  { nom: 'OWONA', prenoms: 'Denis', grade: 'Maître de conférences', departement: 'Économie' },
  { nom: 'TCHANGA', prenoms: 'Brigitte', grade: 'Chargé de cours', departement: 'Gestion' },
  { nom: 'ZOGO', prenoms: 'Félix', grade: 'Assistant', departement: 'Économie' },
  { nom: 'AMOUGOU', prenoms: 'Thérèse', grade: 'Chargé de cours', departement: 'Gestion' },
  { nom: 'BIDZOGO', prenoms: 'Laurent', grade: 'Chargé de cours', departement: 'Économie' },
  { nom: 'EBOGO', prenoms: 'Pauline', grade: 'Assistant', departement: 'Gestion' },
  { nom: 'MBENTI', prenoms: 'Charles', grade: 'Maître de conférences', departement: 'Gestion' },
  { nom: 'NDONGO', prenoms: 'Agnès', grade: 'Chargé de cours', departement: 'Économie' },
  { nom: 'OLOMO', prenoms: 'Étienne', grade: 'Chargé de cours', departement: 'Gestion' },
  { nom: 'ZAMBO', prenoms: 'Henriette', grade: 'Assistant', departement: 'Économie' },
];

// Maquettes de M2 FICTIVES (décision de l'équipe de l'interface du 15/12/2026) : la FSEG n'a pas fourni de maquette
// de M2 (`docs/referentiel/` n'en contient pas). Inventées sur le modèle des maquettes de M1 (codes à quatre
// chiffres, pondérations EE/TD de la maquette officielle, 30 crédits par semestre), elles ne servent qu'au jeu
// d'essai et seront remplacées par les maquettes officielles dès leur réception (É-05 ou É-27).
export interface MaquetteM2 {
  specialite: string;
  ues: {
    code: string;
    intitule: string;
    semestre: 1 | 2;
    matieres: { code: string; intitule: string; ee: number; td: number; credits: number }[];
  }[];
}

const m = (code: string, intitule: string, credits: number, avecTd: boolean) => ({
  code,
  intitule,
  ee: avecTd ? 70 : 100,
  td: avecTd ? 30 : 0,
  credits,
});

export const MAQUETTES_M2_FICTIVES: MaquetteM2[] = [
  {
    specialite: 'CCA',
    ues: [
      {
        code: 'AUD5411',
        intitule: 'AUDIT ET COMMISSARIAT APPROFONDIS',
        semestre: 1,
        matieres: [
          m('ALA5411', 'AUDIT LEGAL APPROFONDI', 5, true),
          m('NEP5411', "NORMES D'EXERCICE PROFESSIONNEL", 5, false),
        ],
      },
      {
        code: 'CON5421',
        intitule: 'CONSOLIDATION ET REPORTING',
        semestre: 1,
        matieres: [m('CDC5421', 'CONSOLIDATION DES COMPTES', 6, true), m('REF5421', 'REPORTING FINANCIER', 4, false)],
      },
      {
        code: 'GOR5431',
        intitule: 'GOUVERNANCE ET RISQUES',
        semestre: 1,
        matieres: [m('GDR5431', 'GESTION DES RISQUES', 5, true), m('GDE5431', "GOUVERNANCE D'ENTREPRISE", 5, false)],
      },
      {
        code: 'FIS5442',
        intitule: 'FISCALITE INTERNATIONALE',
        semestre: 2,
        matieres: [m('FII5442', 'FISCALITE INTERNATIONALE', 5, true), m('PDT5442', 'PRIX DE TRANSFERT', 5, false)],
      },
      {
        code: 'PRO5452',
        intitule: 'PROJET PROFESSIONNEL',
        semestre: 2,
        matieres: [
          m('CAC5452', "CAS PRATIQUES D'AUDIT", 10, true),
          m('MEM5452', 'MEMOIRE PROFESSIONNEL CCA', 10, false),
        ],
      },
    ],
  },
  {
    specialite: 'IES',
    ues: [
      {
        code: 'ECO5411',
        intitule: 'ECONOMETRIE AVANCEE',
        semestre: 1,
        matieres: [
          m('EDP5411', 'ECONOMETRIE DES DONNEES DE PANEL', 5, true),
          m('SCH5411', 'SERIES CHRONOLOGIQUES', 5, true),
        ],
      },
      {
        code: 'EVP5421',
        intitule: 'EVALUATION DES POLITIQUES',
        semestre: 1,
        matieres: [
          m('EIP5421', "EVALUATION D'IMPACT DES POLITIQUES", 6, true),
          m('MEG5421', "MODELES D'EQUILIBRE GENERAL CALCULABLE", 4, false),
        ],
      },
      {
        code: 'DEN5431',
        intitule: 'DONNEES ET ENQUETES',
        semestre: 1,
        matieres: [
          m('TES5431', "TECHNIQUES D'ENQUETE ET SONDAGE", 5, true),
          m('ADM5431', 'ANALYSE DES DONNEES MASSIVES', 5, true),
        ],
      },
      {
        code: 'PRE5442',
        intitule: 'PROSPECTIVE ECONOMIQUE',
        semestre: 2,
        matieres: [
          m('PMA5442', 'PREVISION MACROECONOMIQUE', 5, true),
          m('FDV5442', 'FINANCEMENT DU DEVELOPPEMENT', 5, false),
        ],
      },
      {
        code: 'PRI5452',
        intitule: 'PROJET DE RECHERCHE',
        semestre: 2,
        matieres: [
          m('SEM5452', 'SEMINAIRE DE RECHERCHE APPLIQUEE', 10, true),
          m('MEI5452', 'MEMOIRE DE RECHERCHE IES', 10, false),
        ],
      },
    ],
  },
  {
    specialite: 'EMI',
    ues: [
      {
        code: 'STI5411',
        intitule: 'STRATEGIE ET INNOVATION',
        semestre: 1,
        matieres: [m('SDI5411', "STRATEGIE D'INNOVATION", 5, true), m('PIN5411', 'PROPRIETE INTELLECTUELLE', 5, false)],
      },
      {
        code: 'FEN5421',
        intitule: "FINANCEMENT DE L'ENTREPRISE",
        semestre: 1,
        matieres: [
          m('CRS5421', 'CAPITAL-RISQUE ET FINANCEMENT DES START-UP', 6, true),
          m('BPA5421', 'BUSINESS PLAN AVANCE', 4, true),
        ],
      },
      {
        code: 'MAN5431',
        intitule: 'MANAGEMENT',
        semestre: 1,
        matieres: [
          m('MDP5431', 'MANAGEMENT DE PROJETS', 5, true),
          m('LCC5431', 'LEADERSHIP ET CONDUITE DU CHANGEMENT', 5, false),
        ],
      },
      {
        code: 'ECS5442',
        intitule: 'ECOSYSTEMES ENTREPRENEURIAUX',
        semestre: 2,
        matieres: [
          m('EIN5442', 'ECOSYSTEMES ET INCUBATION', 5, true),
          m('TDG5442', 'TRANSFORMATION DIGITALE', 5, false),
        ],
      },
      {
        code: 'PRE5452',
        intitule: 'PROJET ENTREPRENEURIAL',
        semestre: 2,
        matieres: [
          m('PCE5452', "PROJET DE CREATION D'ENTREPRISE", 10, true),
          m('MEE5452', 'MEMOIRE PROFESSIONNEL EMI', 10, false),
        ],
      },
    ],
  },
];
