// Types de documents disponibles (É-17, I1-10, I2-09) : droits, formats, paramètres, code de la référence, gabarit.
// Ajouter un document = ajouter une entrée ici, son gabarit dans gabarits/ et la construction de ses données.
import {
  ParametresCertificatScolariteSchema,
  ParametresFeuillePresenceSchema,
  ParametresRecuPaiementSchema,
  ParametresReleveNotesSchema,
  ParametresListeAutorisesSchema,
  ParametresListeEpreuveSchema,
  ParametresNotesTdSchema,
  ParametresPvNotesTdSchema,
  ParametresPvFormationSchema,
  ParametresPvSemestrielSchema,
  ParametresPvAnnuelSchema,
  ParametresListeEtudiantsSchema,
  ParametresListePaiementsSchema,
  ParametresListeJurySchema,
  ParametresResultatsMatiereSchema,
  type EntreeCatalogue,
  type TypeEditionDisponible,
  type z,
} from '@fseg/contrats';

type Declaration = Omit<EntreeCatalogue['parametres'][number], 'libelle'>;

export interface Droit {
  fonction: `F-${string}`;
  niveau: 'E' | 'V';
}

// Segment de la référence d'un document provisoire, quel que soit son type : FSEG-PROV-2026-0001 (DA-82).
export const CODE_PROVISOIRE = 'PROV';

export interface DefinitionType {
  groupe: EntreeCatalogue['groupe'];
  fonction: `F-${string}`; // habilitations.yaml : droit E pour éditer, L pour consulter un document édité
  // Fonction de lecture distincte (droit L pour consulter et télécharger), quand la donnée imprimée relève d'une
  // autre fonction que l'édition (liste des paiements : situation financière F-14).
  fonctionLecture?: `F-${string}`;
  // Autre droit qui permet d'éditer (ex. F-25 V : le responsable des examens imprime la liste des notes, É-12).
  ouDroit?: Droit;
  // Droit exigé en plus (ex. F-20 V : la correspondance anonymat ↔ étudiant, DA-42) pour éditer et télécharger.
  etDroit?: Droit;
  // Données : listes de l'incrément 1 (ListesService), listes de contrôle de la session (ListesControleService),
  // PV des notes (PvService) ou documents de l'étudiant (DocumentsEtudiantService).
  source: 'listes' | 'controle' | 'pv' | 'documents' | 'jury';
  // Demandé depuis la situation de l'étudiant (É-07), jamais depuis le catalogue du centre des éditions : le reçu
  // d'un paiement et le certificat d'une inscription n'ont pas de paramètre à choisir dans un formulaire.
  horsCatalogue?: boolean;
  confidentiel: boolean; // correspondance anonymat ↔ étudiant : téléchargement réservé à etDroit (DA-42)
  definitiveImposee: boolean; // toujours définitive : référence, empreinte et archive (RG-53)
  formats: ('pdf' | 'xlsx')[];
  langues: ('fr' | 'en')[];
  definitivePermise: boolean;
  // Phase de livraison prévue par le cahier d'analyse (LISTE_PAIEMENTS : phase 3) : un type d'une phase au-delà de
  // la phase livrée (PHASE_LIVREE) n'est ni au catalogue ni demandable.
  phase: number;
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
  source: 'listes',
  confidentiel: false,
  definitiveImposee: false,
  fonction: 'F-43',
  formats: ['pdf', 'xlsx'],
  langues: ['fr', 'en'],
  definitivePermise: true,
  codeReference: 'LST',
  gabarit: 'liste.html',
  paysage: false,
  publie: false,
} as const satisfies Partial<DefinitionType>;

const controle = {
  groupe: 'LISTES',
  source: 'controle',
  confidentiel: false,
  definitivePermise: true,
  definitiveImposee: true,
  phase: 1,
  codeReference: 'CTL',
  gabarit: 'liste.html',
  paysage: false,
  publie: false,
} as const satisfies Partial<DefinitionType>;
const epreuve: Declaration = {
  nom: 'epreuve',
  type: 'epreuve',
  obligatoire: true,
  source: '/sessions/{session}/epreuves',
};

// PV de synthèse (I3-05) : mêmes droits et même référence que les autres PV, A4 paysage.
const synthese = {
  groupe: 'PV',
  source: 'pv',
  confidentiel: false,
  definitiveImposee: false,
  fonction: 'F-41',
  formats: ['pdf', 'xlsx'],
  langues: ['fr', 'en'],
  definitivePermise: true,
  phase: 1,
  codeReference: 'PV',
  gabarit: 'pv-synthese.html',
  paysage: true,
  publie: false,
} as const satisfies Partial<DefinitionType>;

// Documents de l'étudiant (F-42 « Éditer les documents étudiant ») : un document par étudiant, imprimé sur sa page.
const documentEtudiant = {
  groupe: 'DOCUMENTS_ETUDIANT',
  source: 'documents',
  confidentiel: false,
  fonction: 'F-42',
  formats: ['pdf'],
  langues: ['fr', 'en'],
  definitivePermise: true,
  paysage: false,
  phase: 1,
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
  // Liste des paiements (E-02) : donnée financière. Éditée au droit F-47 E (statistiques des paiements : GS), lue au
  // droit F-14 L (situation financière : GS, RE, RF) ; F-43 (OSE, ENS) n'y donne pas accès.
  LISTE_PAIEMENTS: {
    ...liste,
    fonction: 'F-47',
    fonctionLecture: 'F-14',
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
  // Feuille de présence d'une épreuve (décisions du 18/12/2026 et du 23/12/2026) : imprimée à la demande par GS et RE,
  // par matière (l'épreuve) et, au choix, par formation ; inscrits à la matière (session normale, non-autorisés
  // signalés) ou admis au rattrapage autorisés ; signature à la remise et observations. La salle n'est qu'imprimée.
  FEUILLE_PRESENCE: {
    ...liste,
    formats: [...liste.formats],
    langues: [...liste.langues],
    phase: 1,
    schema: ParametresFeuillePresenceSchema,
    parametres: [
      { nom: 'session', type: 'session', obligatoire: true, source: '/sessions' },
      epreuve,
      { nom: 'formation', type: 'formation', obligatoire: false, source: null },
      { nom: 'salle', type: 'texte', obligatoire: false, source: null },
    ],
  },
  // PV des notes par matière (partie 50, G1) : un PV par matière, ou par matière d'une UE. Édité au droit F-41 E
  // (RE, GS, SJ, RF ; décision de l'utilisateur du 23/12/2026), lu par l'enseignant pour ses matières (F-41 L).
  RESULTATS_MATIERE: {
    groupe: 'PV',
    source: 'pv',
    confidentiel: false,
    definitiveImposee: false,
    fonction: 'F-41',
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
  // PV des notes de TD (RG-64, décision de l'utilisateur du 23/12/2026) : une matière, une UE ou une formation et un
  // semestre ; un PV par matière à TD ; refusé tant que les notes de TD ne sont pas saisies et validées.
  PV_NOTES_TD: {
    groupe: 'PV',
    source: 'pv',
    confidentiel: false,
    definitiveImposee: false,
    fonction: 'F-41',
    formats: ['pdf', 'xlsx'],
    langues: ['fr', 'en'],
    definitivePermise: true,
    phase: 1,
    codeReference: 'PV',
    gabarit: 'pv.html',
    paysage: false,
    publie: false,
    schema: ParametresPvNotesTdSchema,
    parametres: [
      annee,
      { nom: 'formation', type: 'formation', obligatoire: false, source: null },
      { nom: 'semestre', type: 'semestre', obligatoire: false, source: null },
      { nom: 'ue', type: 'ue', obligatoire: false, source: null },
      { nom: 'matiere', type: 'matiere', obligatoire: false, source: null },
    ],
  },
  // PV par formation (décision de l'utilisateur du 23/12/2026) : récapitulatif d'une formation pour une session (un
  // semestre), une ligne par étudiant (moyennes des UE, du semestre, crédits, décision) ; mêmes droits et même refus
  // qu'un PV des notes (F-41, RG-63) ; A4 portrait, comme le PV des notes (la feuille de style impose le portrait).
  PV_RECAPITULATIF: {
    groupe: 'PV',
    source: 'pv',
    confidentiel: false,
    definitiveImposee: false,
    fonction: 'F-41',
    formats: ['pdf', 'xlsx'],
    langues: ['fr', 'en'],
    definitivePermise: true,
    phase: 1,
    codeReference: 'PV',
    gabarit: 'pv.html',
    paysage: false,
    publie: false,
    schema: ParametresPvFormationSchema,
    parametres: [
      annee,
      { nom: 'session', type: 'session', obligatoire: true, source: '/sessions' },
      { nom: 'formation', type: 'formation', obligatoire: true, source: null },
    ],
  },
  // Document du jury de synthèse (RG-44, DA-75) : une liste du jury, imprimée pour signature (A4 paysage, maquette
  // liste-jury). Demandé depuis la page du jury (F-43 E), jamais depuis le catalogue ; définitif permis.
  LISTE_JURY: {
    groupe: 'LISTES',
    source: 'jury',
    horsCatalogue: true,
    confidentiel: false,
    definitiveImposee: false,
    fonction: 'F-43',
    formats: ['pdf', 'xlsx'],
    langues: ['fr', 'en'],
    definitivePermise: true,
    phase: 1,
    codeReference: 'JUR',
    gabarit: 'liste-jury.html',
    paysage: true,
    publie: false,
    schema: ParametresListeJurySchema,
    parametres: [{ nom: 'liste', type: 'texte', obligatoire: true, source: null }],
  },
  // PV de synthèse (I3-05, W-09 ; maquettes PV-semestriel, PV-annuel, PV-cycle) : A4 paysage, F-41 comme les autres
  // PV ; refusés (409 PV_INCOMPLET) tant que les sessions des semestres ne sont pas délibérées. PV semestriel : une
  // formation et un semestre ; PV annuel (RG-16) : une formation, les deux semestres et la décision de fin d'année ;
  // PV du cycle (RG-38) : une formation de la dernière année du cycle.
  PV_SYNTHESE_SEMESTRIELLE: {
    ...synthese,
    formats: [...synthese.formats],
    langues: [...synthese.langues],
    schema: ParametresPvSemestrielSchema,
    parametres: [
      annee,
      { nom: 'formation', type: 'formation', obligatoire: true, source: null },
      { nom: 'semestre', type: 'semestre', obligatoire: true, source: null },
    ],
  },
  PV_SYNTHESE_GENERALE: {
    ...synthese,
    formats: [...synthese.formats],
    langues: [...synthese.langues],
    schema: ParametresPvAnnuelSchema,
    parametres: [annee, { nom: 'formation', type: 'formation', obligatoire: true, source: null }],
  },
  PV_RECAPITULATIF_CYCLE: {
    ...synthese,
    formats: [...synthese.formats],
    langues: [...synthese.langues],
    schema: ParametresPvAnnuelSchema,
    parametres: [annee, { nom: 'formation', type: 'formation', obligatoire: true, source: null }],
  },
  // Listes de contrôle imprimées en fin de saisie (RG-53, E-04 à E-06) : PDF seulement, toujours définitives
  // (référence « CTL » et réimpressions numérotées), jamais publiées.
  NOTES_TD: {
    ...controle,
    fonction: 'F-19',
    formats: ['pdf'],
    langues: ['fr', 'en'],
    schema: ParametresNotesTdSchema,
    parametres: [{ nom: 'matiere', type: 'matiere', obligatoire: true, source: null }],
  },
  LISTE_ANONYMATS: {
    ...controle,
    fonction: 'F-22',
    etDroit: { fonction: 'F-20', niveau: 'V' },
    confidentiel: true,
    formats: ['pdf'],
    langues: ['fr', 'en'],
    schema: ParametresListeEpreuveSchema,
    parametres: [epreuve],
  },
  LISTE_NOTES_ANONYMAT: {
    ...controle,
    fonction: 'F-24',
    ouDroit: { fonction: 'F-25', niveau: 'V' },
    formats: ['pdf'],
    langues: ['fr', 'en'],
    schema: ParametresListeEpreuveSchema,
    parametres: [epreuve],
  },
  // Reçu de la faculté pour un paiement enregistré (É-07) : toujours définitif (référence imprimée, archive).
  RECU_PAIEMENT: {
    ...documentEtudiant,
    formats: [...documentEtudiant.formats],
    langues: [...documentEtudiant.langues],
    horsCatalogue: true,
    definitiveImposee: true,
    codeReference: 'RC',
    gabarit: 'liste.html',
    publie: false,
    schema: ParametresRecuPaiementSchema,
    parametres: [],
  },
  // Certificat de scolarité de l'année (É-07, RG-54) : toujours définitif.
  CERTIFICAT_SCOLARITE: {
    ...documentEtudiant,
    formats: [...documentEtudiant.formats],
    langues: [...documentEtudiant.langues],
    horsCatalogue: true,
    definitiveImposee: true,
    codeReference: 'CS',
    gabarit: 'document-etudiant.html',
    publie: false,
    schema: ParametresCertificatScolariteSchema,
    parametres: [],
  },
  // Relevé de notes (maquette releve-notes, RG-55) : celui d'un étudiant (É-07) ou ceux d'un niveau (centre des
  // éditions) ; document publié (résultats retenus exclus, invariant 14) ; définitif après publication des sessions.
  RELEVE_NOTES: {
    ...documentEtudiant,
    formats: [...documentEtudiant.formats],
    langues: [...documentEtudiant.langues],
    definitiveImposee: false,
    codeReference: 'RN',
    gabarit: 'document-etudiant.html',
    publie: true,
    schema: ParametresReleveNotesSchema,
    parametres: [
      annee,
      { nom: 'niveau', type: 'niveau', obligatoire: true, source: null },
      { nom: 'specialite', type: 'specialite', obligatoire: false, source: null },
    ],
  },
};

// Fonction dont le droit L permet de consulter et de télécharger un document édité du type.
export const fonctionLecture = (def: DefinitionType): `F-${string}` => def.fonctionLecture ?? def.fonction;

export function estTypeDisponible(type: string): type is TypeEditionDisponible {
  return Object.hasOwn(TYPES, type);
}
