// Identité de l'établissement (É-21, F-57, contrat de l'interface § 2.3) : en-tête, logos, pied de page et
// signataires de tous les documents, en versions validées par le responsable de la faculté (invariant 9).
import { z } from 'zod';

// Types de document (énumération TypeDocument du modèle de données) : signataires et mentions par type.
export const TypeDocumentSchema = z.enum([
  'LISTE_ETUDIANTS',
  'LISTE_PAIEMENTS',
  'LISTE_AUTORISES',
  'NOTES_TD',
  'LISTE_ANONYMATS',
  'LISTE_NOTES_ANONYMAT',
  'RESULTATS_MATIERE',
  'ADMIS_RATTRAPAGE',
  'PV_UE',
  'PV_RECAPITULATIF',
  'PV_SYNTHESE_SEMESTRIELLE',
  'PV_SYNTHESE_GENERALE',
  'PV_RECAPITULATIF_CYCLE',
  'LISTE_JURY',
  'LISTE_ADMIS',
  'LISTE_REDOUBLANTS',
  'LISTE_DETTES',
  'LISTE_RESULTATS_RETENUS',
  'LISTE_MORATOIRES',
  'FICHE_PREINSCRIPTION',
  'LISTE_DOSSIERS_PREINSCRIPTION',
  'LISTE_PREINSCRITS',
  'PROGRAMME_ETUDIANT',
  'CLASSEMENT',
  'RELEVE_NOTES',
  'RECU_PAIEMENT',
  'CERTIFICAT_SCOLARITE',
  'PROFIL_ACADEMIQUE',
  'LISTE_MATIERES',
  'GRILLE_MODULES',
  'STATISTIQUES',
  'SYNTHESE_PILOTAGE',
  'FEUILLE_PRESENCE',
  'PV_NOTES_TD',
]);
export type TypeDocument = z.infer<typeof TypeDocumentSchema>;

// Ligne d'en-tête ou de pied : casse conservée ; 80 caractères au plus (É-21 critère 4 : 8 lignes de 60 acceptées).
const ligne = z.string().trim().min(1, 'erreurs.etablissement.ligneVide').max(80, 'erreurs.etablissement.ligneLongue');
const texte = (max: number) => z.string().trim().min(1).max(max);

// Nom d'un logo déposé par POST /etablissement/logos (identifiant et extension, jamais un chemin).
export const FichierLogoSchema = z.string().regex(/^[0-9a-f-]{36}\.(png|jpg)$/, 'erreurs.etablissement.logoInconnu');

export const PositionPiedSchema = z.enum(['GAUCHE', 'CENTRE', 'DROITE']);
const element = (actif: boolean, position: z.infer<typeof PositionPiedSchema>) =>
  z.object({ actif: z.boolean(), position: PositionPiedSchema }).default({ actif, position });

// Éléments automatiques du pied (É-21, maquette V04) : valeurs par défaut de la maquette.
export const ElementsPiedSchema = z.object({
  pagination: element(true, 'DROITE'),
  dateEdition: element(true, 'GAUCHE'),
  referenceCalcul: element(true, 'GAUCHE'),
  versionEntete: element(false, 'CENTRE'),
  empreinte: element(false, 'DROITE'),
});
export type ElementsPied = z.infer<typeof ElementsPiedSchema>;

export const SignataireSchema = z.object({
  qualite: texte(80), // « Le Doyen »
  qualiteEn: texte(80), // « The Dean » : saisie à la main en version 1.0 (RG-41 en 1.1)
  nom: z.string().trim().max(80).nullable().default(null),
});
export type Signataire = z.infer<typeof SignataireSchema>;

export const MentionPiedSchema = z.object({ fr: z.string().trim().max(300), en: z.string().trim().max(300) });

// Champs d'une version (brouillon) ; la colonne anglaise se saisit à la main en version 1.0 (RG-41 en 1.1).
export const EtablissementChampsSchema = z.object({
  langueSaisie: z.enum(['fr', 'en']).default('fr'),
  nomUniversiteFr: texte(150),
  nomUniversiteEn: texte(150),
  nomFaculteFr: texte(150),
  nomFaculteEn: texte(150),
  sigleUniversite: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{1,15}$/, 'erreurs.etablissement.sigle'),
  sigleFaculte: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{1,15}$/, 'erreurs.etablissement.sigle'),
  lignesEnteteFr: z
    .array(ligne)
    .min(1, 'erreurs.etablissement.lignesEntete')
    .max(8, 'erreurs.etablissement.lignesEntete'),
  lignesEnteteEn: z
    .array(ligne)
    .min(1, 'erreurs.etablissement.lignesEntete')
    .max(8, 'erreurs.etablissement.lignesEntete'),
  disposition: z.enum(['TEXTE_LOGO_TEXTE', 'LOGO_TEXTE_LOGO']).default('TEXTE_LOGO_TEXTE'), // É-21 critère 7
  logoCentre: FichierLogoSchema.nullable().default(null),
  logoCentreSecond: FichierLogoSchema.nullable().default(null),
  logoGauche: FichierLogoSchema.nullable().default(null),
  logoDroit: FichierLogoSchema.nullable().default(null),
  coordonneesEntete: z.string().trim().max(200).nullable().default(null),
  lignesPiedFr: z.array(ligne).max(3, 'erreurs.etablissement.lignesPied').default([]),
  lignesPiedEn: z.array(ligne).max(3, 'erreurs.etablissement.lignesPied').default([]),
  dispositionPied: z.enum(['DEUX_COLONNES', 'CENTREE']).default('DEUX_COLONNES'),
  mentionsPiedParType: z.partialRecord(TypeDocumentSchema, MentionPiedSchema).default({}),
  elementsPied: ElementsPiedSchema.default(ElementsPiedSchema.parse({})),
  signataires: z.partialRecord(TypeDocumentSchema, z.array(SignataireSchema).max(6)).default({}),
  dateEffet: z.coerce.date(),
});

// Les lignes françaises et anglaises vont par paires (traduction ligne à ligne, aperçu en deux colonnes).
const apparie = (e: Lignes) => e.lignesEnteteFr.length === e.lignesEnteteEn.length;
const pieds = (e: Lignes) => e.lignesPiedFr.length === e.lignesPiedEn.length;

type Lignes = { lignesEnteteFr: string[]; lignesEnteteEn: string[]; lignesPiedFr: string[]; lignesPiedEn: string[] };
const controles = <S extends z.ZodType<Lignes>>(schema: S) =>
  schema
    .refine(apparie, { message: 'erreurs.etablissement.lignesAppariees', path: ['lignesEnteteEn'] })
    .refine(pieds, { message: 'erreurs.etablissement.lignesAppariees', path: ['lignesPiedEn'] });

export const EtablissementSaisieSchema = controles(EtablissementChampsSchema);
export type EtablissementSaisie = z.infer<typeof EtablissementSaisieSchema>;

// PATCH d'un brouillon : le contenu complet du formulaire remplace celui du brouillon ; version lue obligatoire.
export const EtablissementModificationSchema = controles(
  EtablissementChampsSchema.extend({ version: z.number().int() }),
);
export type EtablissementModification = z.infer<typeof EtablissementModificationSchema>;

export const StatutEtablissementSchema = z.enum(['BROUILLON', 'SOUMISE', 'VALIDEE']);

export const EtablissementVersionSchema = EtablissementChampsSchema.extend({
  id: z.string(),
  numero: z.number().int(),
  version: z.number().int(),
  statut: StatutEtablissementSchema,
  enVigueur: z.boolean(),
  dateEffet: z.string(),
  creePar: z.string(),
  creeLe: z.string(),
  soumiseLe: z.string().nullable(),
  validePar: z.string().nullable(),
  valideLe: z.string().nullable(),
  /**
   * Correction request (RG-57, object ETABLISSEMENT) whose filing returned the submitted version to draft: number,
   * motif, author and date, shown to the registrar on É-21.
   */
  renvoi: z
    .object({ demandeId: z.string().uuid(), numero: z.string(), motif: z.string(), par: z.string(), le: z.string() })
    .nullable(),
});
export type EtablissementVersion = z.infer<typeof EtablissementVersionSchema>;

const logos = z.object({
  centre: z.string().nullable(),
  centreSecond: z.string().nullable(),
  gauche: z.string().nullable(),
  droit: z.string().nullable(),
});

// GET /etablissement/entete-public (sans connexion, page de connexion É-01) : identité seulement, adresses des logos.
export const EntetePublicSchema = z.object({
  nomUniversiteFr: z.string(),
  nomUniversiteEn: z.string(),
  nomFaculteFr: z.string(),
  nomFaculteEn: z.string(),
  sigleUniversite: z.string(),
  sigleFaculte: z.string(),
  lignesEnteteFr: z.array(z.string()),
  lignesEnteteEn: z.array(z.string()),
  disposition: z.enum(['TEXTE_LOGO_TEXTE', 'LOGO_TEXTE_LOGO']),
  logos,
});
export type EntetePublic = z.infer<typeof EntetePublicSchema>;

// POST /etablissement/logos : PNG ou JPEG, 2 Mo au plus, 300 × 300 pixels au moins (É-21 critère 3).
export const LogoDeposeSchema = z.object({
  fichier: FichierLogoSchema,
  url: z.string(),
  largeur: z.number().int(),
  hauteur: z.number().int(),
});
export type LogoDepose = z.infer<typeof LogoDeposeSchema>;

// POST /etablissement/apercu : contenu (brouillon en cours) et type de document choisi dans la liste.
export const ApercuRequeteSchema = z.object({
  typeDocument: TypeDocumentSchema,
  contenu: EtablissementSaisieSchema,
});
export type ApercuRequete = z.infer<typeof ApercuRequeteSchema>;

// POST /etablissement/apercu/rendu?format=png|pdf : la page d'exemple rendue par le moteur d'édition (image de la
// première page, par défaut, ou PDF A4), avec l'en-tête, le cartouche, les signataires et le pied du brouillon.
export const ApercuRenduRequeteSchema = z.object({ format: z.enum(['png', 'pdf']).default('png') });

// Données de l'aperçu d'un document : en-tête, signataires et pied du type choisi (É-21 critères 9 et 10).
// L'image de l'aperçu est rendue par POST /etablissement/apercu/rendu (moteur d'édition).
export const ApercuSchema = z.object({
  typeDocument: TypeDocumentSchema,
  entete: z.object({
    disposition: z.enum(['TEXTE_LOGO_TEXTE', 'LOGO_TEXTE_LOGO']),
    lignesFr: z.array(z.string()),
    lignesEn: z.array(z.string()),
    coordonnees: z.string().nullable(),
    logos,
  }),
  signataires: z.array(SignataireSchema),
  pied: z.object({
    disposition: z.enum(['DEUX_COLONNES', 'CENTREE']),
    lignesFr: z.array(z.string()),
    lignesEn: z.array(z.string()),
    mention: MentionPiedSchema.nullable(),
    elements: z.array(
      z.object({
        element: z.enum(['pagination', 'dateEdition', 'referenceCalcul', 'versionEntete', 'empreinte']),
        position: PositionPiedSchema,
      }),
    ),
  }),
});
export type Apercu = z.infer<typeof ApercuSchema>;
