import type { DecisionCollective, DecisionJuryVue, Session, TransitionDeliberation } from '@fseg/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { api } from './client';
import { invalidateSession, useTransitionSession } from './sessions';

/** Decisions of a session: under ['sessions', id] so that one invalidation of the session refreshes them too. */
export const decisionsKey = (id: string | undefined) => ['sessions', id ?? null, 'decisions'] as const;

/** `POST /sessions/{id}/pv-provisoire` (F-33 E): CALCULEE → PV_PROVISOIRE for a deliberated session (resit, RG-10). */
export function usePvProvisoire(session: Pick<Session, 'id' | 'anneeId' | 'version'>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Omit<TransitionDeliberation, 'version'>) =>
      api.post<Session>(`/sessions/${session.id}/pv-provisoire`, { ...body, version: session.version }),
    onSuccess: () => invalidateSession(queryClient, session.id, session.anneeId),
  });
}

/** `POST /sessions/{id}/deliberer` (F-34 E): PV_PROVISOIRE → DELIBEREE, the jury closes its deliberation. */
export function useDeliberer(session: Pick<Session, 'id' | 'anneeId' | 'version'>) {
  return useTransitionSession(session, 'deliberer');
}

/** `GET /sessions/{id}/decisions` (F-34 L): decisions of the jury of a session, in their order of application. */
export function useDecisionsJury(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: decisionsKey(id),
    queryFn: () => api.get<DecisionJuryVue[]>(`/sessions/${id}/decisions`),
    enabled: actif(!!id && enabled),
  });
}

/**
 * `POST /sessions/{id}/decisions` (F-34 E, RG-13): collective decision of the jury, with the version of the session
 * read (invariant 10). The engine recalculates the session in the same transaction: the session, its results and
 * its decisions are read again.
 */
export function useDeciderJury(session: Pick<Session, 'id' | 'anneeId' | 'version'>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Omit<DecisionCollective, 'version'>) =>
      api.post<DecisionJuryVue[]>(`/sessions/${session.id}/decisions`, { ...body, version: session.version }),
    onSuccess: (decisions) => {
      queryClient.setQueryData(decisionsKey(session.id), decisions);
      invalidateSession(queryClient, session.id, session.anneeId);
    },
  });
}
