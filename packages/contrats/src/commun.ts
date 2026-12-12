// Formes communes à toutes les routes (contrat de l'interface, § 1).
import { z } from 'zod';

// Erreur renvoyée par l'API : `code` stable, `message` dans la langue de l'utilisateur.
export const ErreurApiSchema = z.object({
  code: z.string(),
  message: z.string(),
  champ: z.string().optional(),
  params: z.record(z.string(), z.unknown()).optional(),
  correlation: z.string().optional(), // à communiquer à l'administrateur pour une erreur interne
});
export type ErreurApi = z.infer<typeof ErreurApiSchema>;

// Paramètres de pagination d'une liste : page à partir de 1, taille 50 par défaut (200 au plus).
export const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  taille: z.coerce.number().int().min(1).max(200).default(50),
});
export type Pagination = z.infer<typeof PaginationSchema>;

export const pageDe = <T extends z.ZodType>(element: T) =>
  z.object({ elements: z.array(element), total: z.number().int(), page: z.number().int(), taille: z.number().int() });

// Motif d'une action sensible : 10 caractères au moins (règles d'interface, ChampMotif).
export const MotifSchema = z.string().trim().min(10, 'erreurs.motif.tropCourt');
