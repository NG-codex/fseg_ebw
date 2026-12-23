import type { Requete, RequeteCreation, RequetesFiltre, RequeteTraitement } from '@fseg/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { api } from './client';
import { etudiantsKeys } from './etudiants';
import { sessionsKeys } from './sessions';

/**
 * Client of the students' requests (É-16, F-37 to F-39, RG-15, `packages/contrats/src/requetes.ts`). Recording
 * (F-37 E) and handling (F-38 V) are checked by the server, with the state of the session (published) and the
 * deadline; the screen only hides what the account cannot do (invariant 4).
 */
export const requetesKeys = {
  toutes: ['requetes'] as const,
  liste: (filtres: RequetesFiltre) => ['requetes', 'liste', filtres] as const,
  detail: (id: string | null) => ['requetes', id] as const,
};

/** `GET /requetes?sessionId=&matiereId=&inscriptionId=&statut=` (F-39 L), most recent first. */
export function useRequetes(filtres: RequetesFiltre, enabled = true) {
  return useQuery({
    queryKey: requetesKeys.liste(filtres),
    queryFn: () => api.get<Requete[]>('/requetes', { params: { ...filtres } }),
    enabled: actif(enabled),
  });
}

/** `GET /requetes/{id}` (F-39 L): one request, with its decision once handled. */
export function useRequete(id: string | null) {
  return useQuery({
    queryKey: requetesKeys.detail(id),
    queryFn: () => api.get<Requete>(`/requetes/${id}`),
    enabled: actif(!!id),
  });
}

/** Reloads the lists of requests and the requests tab of the student records (É-06). */
function useInvalidateRequetes() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: requetesKeys.toutes }),
      client.invalidateQueries({ queryKey: etudiantsKeys.all }),
    ]);
}

/** `POST /requetes` (F-37 E): records a request on a published session, before its deadline. */
export function useEnregistrerRequete() {
  const invalidate = useInvalidateRequetes();
  return useMutation({
    mutationFn: (body: RequeteCreation) => api.post<Requete>('/requetes', body),
    onSuccess: () => invalidate(),
  });
}

/**
 * `POST /requetes/{id}/traiter` (F-38 V): « Fondée » (proposed mark optional) or « Non fondée », motif required, with
 * the version read (409 `VERSION_PERIMEE` otherwise). An upheld request with a mark makes the server write a new
 * version of the exam mark and recompute the session (RG-15) in the same transaction: the session data (follow-up,
 * results) is reloaded too.
 */
export function useTraiterRequete() {
  const invalidate = useInvalidateRequetes();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: RequeteTraitement }) =>
      api.post<Requete>(`/requetes/${id}/traiter`, body),
    onSuccess: (r) => void client.invalidateQueries({ queryKey: sessionsKeys.session(r.sessionId) }),
    onSettled: () => invalidate(),
  });
}
