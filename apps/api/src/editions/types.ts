// Types de documents disponibles (É-17, I1-10) : droit, formats, paramètres, code de la référence, gabarit.
// Ajouter un document = ajouter une entrée ici, son gabarit dans gabarits/ et la construction de ses données.
import {
  ParametresListeAutorisesSchema,
  ParametresListeEtudiantsSchema,
  ParametresListePaiementsSchema,
  ParametresResultatsMatiereSchema,
  type EntreeCatalogue,
  type TypeEditionDisponible,
  type z,
} from '@fseg/contrats';

type Declaration = Omit<EntreeCatalogue['parametres'][number], 'libelle'>;

export interface DefinitionType {
  groupe: EntreeCatalogue['groupe'];
  fonction: `F-${string}`; // habilitations.yaml : droit E pour éditer, L pour consulter un document édité
  formats: ('pdf' | 'xlsx')[];
  langues: ('fr' | 'en')[];
  definitivePermise: boolean;
  phase: number; // phase de livraison prévue par le cahier d'analyse (LISTE_PAIEMENTS : phase 3)
  codeReference: string; // segment de la référence d'un document définitif : FSEG-LST-2026-0001
  gabarit: string; // fichier de gabarits/
  paysage: boolean;
  // Document publié (résultats affichés, relevés, liste des admis affichée) : les inscriptions dont les résultats
  // sont retenus en sont exclues (invariant 14, RG-30). Aucune liste de l'incrément 1 n'est publiée ; le PV des
  // notes suit le jeu de règles (`retenue.pvJuryInclutRetenus`, RG-30).
  publie: boolean;
  schema: z.ZodType;
  parametres: Declaration[];
}

const annee: Declaration = { nom: 'annee', type: 'annee', obligatoire: false, source: '/annees' };
const formation: Declaration[] = [
  annee,
  { nom: 'niveau', type: 'niveau', obligatoire: false, source: null },
  { nom: 'specialite', type: 'specialite', obligatoire: false, source: null },
];

const liste = {
  groupe: 'LISTES',
  fonction: 'F-43',
  formats: ['pdf', 'xlsx'],
  langues: ['fr', 'en'],
  definitivePermise: true,
  codeReference: 'LST',
  gabarit: 'liste.html',
  paysage: false,
  publie: false,
} as const satisfies Partial<DefinitionType>;

export const TYPES: Record<TypeEditionDisponible, DefinitionType> = {
  LISTE_ETUDIANTS: {
    ...liste,
    formats: [...liste.formats],
    langues: [...liste.langues],
    phase: 1,
    schema: ParametresListeEtudiantsSchema,
    parametres: formation,
  },
  LISTE_PAIEMENTS: {
    ...liste,
    formats: [...liste.formats],
    langues: [...liste.langues],
    phase: 3,
    schema: ParametresListePaiementsSchema,
    parametres: [
      ...formation,
      { nom: 'du', type: 'date', obligatoire: false, source: null },
      { nom: 'au', type: 'date', obligatoire: false, source: null },
      { nom: 'banque', type: 'texte', obligatoire: false, source: null },
    ],
  },
  LISTE_AUTORISES: {
    ...liste,
    formats: [...liste.formats],
    langues: [...liste.langues],
    phase: 1,
    schema: ParametresListeAutorisesSchema,
    parametres: [{ nom: 'semestre', type: 'semestre', obligatoire: true, source: null }, ...formation],
  },
  // PV des notes par matière (partie 50, G1) : un PV par matière, ou par matière d'une UE.
  RESULTATS_MATIERE: {
    groupe: 'PV',
    fonction: 'F-29',
    formats: ['pdf', 'xlsx'],
    langues: ['fr', 'en'],
    definitivePermise: true,
    phase: 1,
    codeReference: 'PV',
    gabarit: 'pv.html',
    paysage: false,
    publie: false,
    schema: ParametresResultatsMatiereSchema,
    parametres: [
      { nom: 'session', type: 'session', obligatoire: true, source: '/sessions' },
      { nom: 'ue', type: 'ue', obligatoire: false, source: null },
      { nom: 'matiere', type: 'matiere', obligatoire: false, source: null },
    ],
  },
};

export function estTypeDisponible(type: string): type is TypeEditionDisponible {
  return Object.hasOwn(TYPES, type);
}
