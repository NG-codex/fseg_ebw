import type { Session, TransitionDeliberation } from '@fseg/contrats';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { invalidateSession, useTransitionSession } from './sessions';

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
