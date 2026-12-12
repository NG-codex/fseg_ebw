// Tâches différées (contrat de l'interface § 1 : une édition, un import ou un calcul long renvoie 202 { tacheId } ;
// l'interface interroge GET /taches/{id} toutes les deux secondes tant que l'état vaut EN_ATTENTE ou EN_COURS).
import { z } from 'zod';
import { ErreurApiSchema } from './commun.js';

export const EtatTacheSchema = z.enum(['EN_ATTENTE', 'EN_COURS', 'TERMINEE', 'ECHEC']);
export type EtatTache = z.infer<typeof EtatTacheSchema>;

export const TacheSchema = z.object({
  id: z.string(),
  etat: EtatTacheSchema,
  pourcentage: z.number().int().min(0).max(100),
  resultat: z.unknown().optional(), // ex. { editionId, reference }
  erreur: ErreurApiSchema.optional(), // motif de l'échec, dans la langue de l'utilisateur
});
export type Tache = z.infer<typeof TacheSchema>;
