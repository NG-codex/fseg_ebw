// Tableau de bord (É-02, I1-11, I2-10) : cartes « À faire » calculées par le serveur selon les droits de
// l'utilisateur (jamais selon un code de profil), sessions de l'année, indicateurs clés. Schémas stricts (DA-42) :
// la réponse est servie aussi aux opérateurs de saisie anonyme et ne peut porter aucun champ d'identité.
import { z } from 'zod';

export const TableauDeBordRequeteSchema = z.object({ annee: z.string().uuid().optional() });
export type TableauDeBordRequete = z.infer<typeof TableauDeBordRequeteSchema>;

export const CodeCarteSchema = z.enum([
  // Exécution (scolarité)
  'IMPORTS_EN_ATTENTE',
  'ETUDIANTS_SECOURS_NON_CONFIRMES',
  'REQUETES_NON_TRANSMISES',
  'DOSSIERS_PREINSCRIPTION',
  'PROGRAMMES_A_GENERER',
  // Saisie (en-têtes, notes de TD, notes d'examen)
  'EN_TETES_MANQUANTS',
  'NOTES_TD_MANQUANTES',
  'COPIES_SANS_NOTE',
  // Contrôle (examens)
  'EPREUVES_A_CONTROLER',
  'NOTES_TD_A_VALIDER',
  'REQUETES_A_TRAITER',
  'PROGRAMMES_A_VALIDER',
  'ACQUIS_A_VALIDER',
  'SECOURS_A_VALIDER', // saisies de secours à valider (F-08 bis V, point 10.8-b)
  // Jury
  'SESSIONS_PV_PROVISOIRE',
  // Validations (responsable de la faculté et validateurs)
  'ANNULATIONS_PAIEMENT',
  'ANNEES_A_VALIDER',
  'JEUX_REGLES_A_VALIDER',
  'PROFILS_A_VALIDER',
  'AFFECTATIONS_A_VALIDER',
  'ETABLISSEMENT_A_VALIDER',
  'MORATOIRES_A_VALIDER',
  'CORRECTIONS_A_VALIDER',
  'PUBLICATIONS_A_DECIDER', // demandes de publication en attente (F-40 V, point 6.36-b)
  // Demandes de correction (RG-57) : à qui peut les traiter
  'DEMANDES_CORRECTION',
]);
export type CodeCarte = z.infer<typeof CodeCarteSchema>;

// Détail d'une carte par épreuve ou par matière : code, intitulés et compteur, jamais d'identité d'étudiant.
export const DetailCarteSchema = z
  .object({
    id: z.string(), // épreuve ou matière
    code: z.string(), // code de la matière
    intitule: z.string(),
    intituleEn: z.string().nullable(),
    compteur: z.number().int(),
  })
  .strict();
export type DetailCarte = z.infer<typeof DetailCarteSchema>;

export const CarteSchema = z
  .object({
    code: CodeCarteSchema,
    compteur: z.number().int().positive(), // une carte à 0 n'est pas servie (É-02 critère 3)
    ecran: z.string(), // écran cible, ex. « E-05 »
    filtres: z.record(z.string(), z.string()), // filtres à pré-remplir sur l'écran cible
    details: z.array(DetailCarteSchema), // par épreuve ou par matière ; vide sinon
    complements: z.record(z.string(), z.number().int()), // ex. { doublonsPossibles: 2 }
  })
  .strict();
export type Carte = z.infer<typeof CarteSchema>;

export const SessionTableauSchema = z
  .object({
    id: z.string(),
    semestre: z.number().int(),
    type: z.enum(['NORMALE', 'RATTRAPAGE']),
    etat: z.string(),
    progression: z.number().int().min(0).max(100), // rang de l'état dans le cycle de vie, en pourcentage
  })
  .strict();
export type SessionTableau = z.infer<typeof SessionTableauSchema>;

// « À qui le tour » (É-02, DA-72) : pour chaque épreuve en cours (anonymat non levé) des sessions ouvertes au circuit
// des examens (OUVERTE, SAISIE, CONTROLEE), l'étape où elle en est et le droit attendu pour la faire avancer
// (décision de l'utilisateur du 23/12/2026 : émargés et en-têtes par l'opérateur des en-têtes, notes par l'opérateur
// des notes, contrôle puis levée par le responsable des examens). Le rôle attendu est un droit, jamais un code de
// profil (invariant 11) ; l'interface l'écrit en profils grâce à `roles`. Aucune identité d'étudiant (invariant 3).
export const EtapeCircuitSchema = z.enum(['EMARGES', 'EN_TETES', 'NOTES', 'CONTROLE', 'LEVEE']);
export type EtapeCircuit = z.infer<typeof EtapeCircuitSchema>;

export const DroitAttenduSchema = z
  .object({ fonction: z.string().regex(/^F-\d+[a-z]*$/), niveau: z.enum(['E', 'V', 'L']) })
  .strict();
export type DroitAttendu = z.infer<typeof DroitAttenduSchema>;

export const EpreuveCircuitSchema = z
  .object({
    epreuveId: z.string(),
    sessionId: z.string(),
    semestre: z.number().int(),
    type: z.enum(['NORMALE', 'RATTRAPAGE']),
    code: z.string(), // code de la matière de l'épreuve
    intitule: z.string(),
    intituleEn: z.string().nullable(),
    etape: EtapeCircuitSchema,
    renvoi: z.boolean(), // étape rouverte par un renvoi en saisie du responsable des examens (RG-60), pas encore revalidée
    attendu: DroitAttenduSchema, // droit qui fait avancer l'étape
    pourMoi: z.boolean(), // le compte a ce droit : l'épreuve l'attend
  })
  .strict();
export type EpreuveCircuit = z.infer<typeof EpreuveCircuitSchema>;

// Profils qui portent un droit attendu (habilitations.yaml), avec leurs libellés dans les deux langues.
export const RoleAttenduSchema = z
  .object({
    fonction: DroitAttenduSchema.shape.fonction,
    niveau: DroitAttenduSchema.shape.niveau,
    profils: z.array(z.object({ code: z.string(), libelle: z.string(), libelleEn: z.string().nullable() }).strict()),
  })
  .strict();
export type RoleAttendu = z.infer<typeof RoleAttenduSchema>;

export const AQuiLeTourSchema = z
  .object({
    epreuves: z.array(EpreuveCircuitSchema), // celles qui attendent le compte d'abord
    roles: z.array(RoleAttenduSchema),
  })
  .strict();
export type AQuiLeTour = z.infer<typeof AQuiLeTourSchema>;

export const TableauDeBordSchema = z
  .object({
    utilisateur: z.object({ nom: z.string(), prenoms: z.string() }).strict(),
    profils: z.array(z.object({ code: z.string(), libelle: z.string() }).strict()),
    annee: z.object({ id: z.string(), libelle: z.string() }).strict().nullable(),
    cartes: z.array(CarteSchema),
    sessions: z.array(SessionTableauSchema),
    // Indicateurs clés (droit F-47 L) : inscrits, autorisés à composer (payants ou sous moratoire) par semestre.
    indicateurs: z
      .object({ inscrits: z.number().int(), payantsS1: z.number().int(), payantsS2: z.number().int() })
      .strict()
      .nullable(),
    // « À qui le tour » : servi au compte qui a un droit du circuit des examens (F-20 E, F-23 E, F-25 V, F-26 E).
    aQuiLeTour: AQuiLeTourSchema.nullable(),
  })
  .strict();
export type TableauDeBord = z.infer<typeof TableauDeBordSchema>;
