// Connexion et compte connecté (É-01, contrat de l'interface § 2.1).
import { z } from 'zod';

export const ConnexionSchema = z.object({
  identifiant: z.string().trim().min(1),
  motDePasse: z.string().min(1),
});
export type Connexion = z.infer<typeof ConnexionSchema>;

// Mot de passe : 10 caractères au moins, au moins une lettre et un chiffre (É-01).
export const NouveauMotDePasseSchema = z
  .string()
  .min(10, 'erreurs.motDePasse.tropCourt')
  .regex(/\p{L}/u, 'erreurs.motDePasse.lettreEtChiffre')
  .regex(/\d/, 'erreurs.motDePasse.lettreEtChiffre');

// L'ancien mot de passe est exigé, sauf au changement obligatoire de la première connexion.
export const ChangementMotDePasseSchema = z
  .object({
    ancienMotDePasse: z.string().optional(),
    nouveauMotDePasse: NouveauMotDePasseSchema,
    confirmation: z.string(),
  })
  .refine((c) => c.nouveauMotDePasse === c.confirmation, {
    message: 'erreurs.motDePasse.confirmation',
    path: ['confirmation'],
  });
export type ChangementMotDePasse = z.infer<typeof ChangementMotDePasseSchema>;

export const LangueInterfaceSchema = z.enum(['fr', 'en']);
export const ChangementLangueSchema = z.object({ langue: LangueInterfaceSchema });

// Compte connecté. Les codes de profil sont des chaînes, jamais une liste figée : la FSEG peut en ajouter dans
// docs/habilitations.yaml sans changer le code (invariant 11).
export const MoiSchema = z.object({
  id: z.string(),
  identifiant: z.string(),
  nom: z.string(),
  prenoms: z.string(),
  langue: LangueInterfaceSchema,
  doitChangerMotDePasse: z.boolean(),
  profils: z.array(
    z.object({
      code: z.string(),
      libelle: z.string(),
      libelleEn: z.string(),
      perimetre: z.record(z.string(), z.unknown()).nullable(),
    }),
  ),
  droits: z.record(z.string(), z.array(z.enum(['L', 'E', 'V']))),
  // Menu allégé (DA-79) : entrées du menu latéral affichées malgré des droits de lecture seule (clés de menu.ts).
  // Absent : toutes les entrées accessibles s'affichent.
  menuLecture: z.array(z.string()).optional(),
  phaseLivree: z.number().int().min(1).max(3),
});
export type Moi = z.infer<typeof MoiSchema>;
