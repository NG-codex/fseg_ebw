// Paramétrage par modèle Excel (É-27, F-71, RG-45, I1-13) : génération du classeur, rapport d'analyse par feuille.
import { z } from 'zod';

// Feuilles du classeur, dans l'ordre d'application (RG-45 § 4 : ordre des dépendances).
export const FeuilleParametrageSchema = z.enum([
  'ETABLISSEMENT',
  'SIGNATAIRES',
  'ANNEE',
  'CYCLES',
  'NIVEAUX',
  'FILIERES',
  'SPECIALITES',
  'FORMATIONS',
  'UE',
  'MATIERES',
  'REGLES',
  'ENSEIGNANTS',
  'SALLES',
  'AFFECTATIONS',
  'COMPTES',
]);
export type FeuilleParametrage = z.infer<typeof FeuilleParametrageSchema>;

// GET /parametrage/modele : année (par défaut l'année ouverte), contenu, feuilles (séparées par des virgules ;
// toutes par défaut), langue des libellés de colonnes (par défaut celle de l'utilisateur).
export const ModeleParametrageRequeteSchema = z.object({
  annee: z.string().uuid().optional(),
  contenu: z.enum(['VIDE', 'ACTUEL']).default('ACTUEL'),
  feuilles: z
    .string()
    .optional()
    .transform((f, ctx) => {
      if (!f) return undefined;
      const liste = f.split(',').map((x) => x.trim().toUpperCase());
      const r = z.array(FeuilleParametrageSchema).min(1).safeParse(liste);
      if (!r.success) {
        ctx.addIssue({ code: 'custom', message: 'erreurs.parametrage.feuilleInconnue' });
        return z.NEVER;
      }
      return r.data;
    }),
  langue: z.enum(['FR', 'EN', 'fr', 'en']).optional(),
});
export type ModeleParametrageRequete = z.infer<typeof ModeleParametrageRequeteSchema>;

// GET /parametrage/modele/apercu (F-71 L) : ce que contiendra le classeur demandé, feuille par feuille (colonnes dans
// la langue choisie, avec leur nature, nombre de lignes et premières lignes réelles), pour le montrer avant le
// téléchargement. Rien n'est écrit ni journalisé.
export const NatureColonneParametrageSchema = z.enum(['obligatoire', 'facultative', 'liste', 'calculee']);
export const ApercuModeleParametrageSchema = z.object({
  annee: z.string(),
  feuilles: z.array(
    z.object({
      feuille: FeuilleParametrageSchema,
      nom: z.string(),
      colonnes: z.array(
        z.object({ libelle: z.string(), nature: NatureColonneParametrageSchema, obligatoire: z.boolean() }),
      ),
      total: z.number().int(),
      lignes: z.array(z.array(z.string())),
    }),
  ),
});
export type ApercuModeleParametrage = z.infer<typeof ApercuModeleParametrageSchema>;

export const StatutLigneParametrageSchema = z.enum([
  'CREATION',
  'MODIFICATION',
  'DESACTIVATION',
  'INCHANGEE',
  'ERREUR',
]);
export type StatutLigneParametrage = z.infer<typeof StatutLigneParametrageSchema>;

export const LigneParametrageSchema = z.object({
  ligne: z.number().int(), // numéro de ligne dans la feuille, comme Excel l'affiche
  cle: z.string(), // code de l'élément (ex. « L1 SEG / UE11 / ECO1101 »)
  statut: StatutLigneParametrageSchema,
  differences: z.array(
    z.object({ champ: z.string(), ancienne: z.string().nullable(), nouvelle: z.string().nullable() }),
  ),
  erreurs: z.array(z.object({ colonne: z.string().nullable(), message: z.string() })), // messages traduits
});
export type LigneParametrage = z.infer<typeof LigneParametrageSchema>;

const Compteurs = z.object({
  creations: z.number().int(),
  modifications: z.number().int(),
  desactivations: z.number().int(),
  inchangees: z.number().int(),
  erreurs: z.number().int(),
});

export const RapportFeuilleSchema = z.object({
  feuille: FeuilleParametrageSchema,
  nom: z.string(), // nom de l'onglet
  fonction: z.string(), // fonction de l'écran remplacé (RG-45 § 2)
  statut: z.enum(['TRAITEE', 'IGNOREE', 'ABSENTE']), // IGNOREE : faute du droit E sur la fonction
  compteurs: Compteurs,
  lignes: z.array(LigneParametrageSchema),
});
export type RapportFeuille = z.infer<typeof RapportFeuilleSchema>;

export const RapportParametrageSchema = z.object({
  versionModele: z.string(),
  annee: z.object({ id: z.string(), libelle: z.string() }),
  totaux: Compteurs.extend({ feuilles: z.number().int(), lignes: z.number().int() }),
  // Validations qui seront demandées après application (RG-45 § 5) : ETABLISSEMENT (nouvelle version de l'identité,
  // RF), ANNEE (ouverture, RF), JEU_REGLES (RE), AFFECTATIONS (RF), PROFILS (RF).
  validationsDemandees: z.array(z.enum(['ETABLISSEMENT', 'ANNEE', 'JEU_REGLES', 'AFFECTATIONS', 'PROFILS'])),
  applicable: z.boolean(), // aucune erreur
  feuilles: z.array(RapportFeuilleSchema),
});
export type RapportParametrage = z.infer<typeof RapportParametrageSchema>;
