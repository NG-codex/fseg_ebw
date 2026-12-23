import type {
  ChangementModeCalcul,
  PublicationSession,
  ResultatsMatiere,
  ResultatsRequete,
  ResultatsUe,
  ResultatsUeRequete,
  Session,
  SessionCreation,
  SuiviSession,
} from '@fseg/contrats';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { api } from './client';
import { referentielKeys } from './referentiel';

/**
 * Client of the sessions and results routes (É-13, É-14): a session, its follow-up, calculation, resit, results.
 * Every key starts with ['sessions', id] so that one invalidation refreshes everything shown about a session.
 */
export const sessionsKeys = {
  session: (id: string | undefined) => ['sessions', id ?? null] as const,
  lecture: (id: string | undefined) => ['sessions', id ?? null, 'lecture'] as const,
  suivi: (id: string | undefined) => ['sessions', id ?? null, 'suivi'] as const,
  resultatsMatiere: (id: string | undefined, filtres: ResultatsRequete) =>
    ['sessions', id ?? null, 'resultats', 'matiere', filtres] as const,
  resultatsUe: (id: string | undefined, filtres: Partial<ResultatsUeRequete>) =>
    ['sessions', id ?? null, 'resultats', 'ue', filtres] as const,
};

/** Refreshes a session after a write: its own data, and the session list of its year (shared referential). */
export function invalidateSession(queryClient: QueryClient, id: string, anneeId: string | undefined) {
  void queryClient.invalidateQueries({ queryKey: sessionsKeys.session(id) });
  void queryClient.invalidateQueries({ queryKey: referentielKeys.sessions(anneeId) });
}

/** `GET /sessions/{id}` (F-28 L): state, time line, history and the actions allowed in the current state. */
export function useSession(id: string | undefined) {
  return useQuery({
    queryKey: sessionsKeys.lecture(id),
    queryFn: () => api.get<Session>(`/sessions/${id}`),
    enabled: actif(!!id),
  });
}

/** `GET /sessions/{id}/suivi` (F-28 L): completeness per épreuve, last calculation, summary, resit. */
export function useSuiviSession(id: string | undefined) {
  return useQuery({
    queryKey: sessionsKeys.suivi(id),
    queryFn: () => api.get<SuiviSession>(`/sessions/${id}/suivi`),
    enabled: actif(!!id),
  });
}

/** `POST /sessions` (F-76 E): session of a semester; its épreuves are built from the programmes (RG-19). */
export function useCreerSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SessionCreation) => api.post<Session>('/sessions', body),
    onSuccess: (session) => void queryClient.invalidateQueries({ queryKey: referentielKeys.sessions(session.anneeId) }),
  });
}

/** `POST /sessions/{id}/epreuves/generer` (F-76 E): builds the missing épreuves from the programmes, on demand. */
export function useGenererEpreuves(session: Pick<Session, 'id' | 'anneeId'>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ epreuvesCreees: number }>(`/sessions/${session.id}/epreuves/generer`),
    onSuccess: () => invalidateSession(queryClient, session.id, session.anneeId),
  });
}

/**
 * `POST /sessions/{id}/calculer` (F-27 E). Nothing is saved while a blocking anomaly remains: the server answers
 * 409 CALCUL_IMPOSSIBLE with the anomalies in `params.anomalies`.
 */
export function useCalculerSession(session: Pick<Session, 'id' | 'anneeId' | 'version'>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<SuiviSession>(`/sessions/${session.id}/calculer`, { version: session.version }),
    onSuccess: () => invalidateSession(queryClient, session.id, session.anneeId),
  });
}

/**
 * `POST /sessions/{id}/mode-calcul` (F-76 E, RG-65): changes the calculation mode of a normal session with a motif,
 * until publication; a session already calculated is recalculated by the server at once.
 */
export function useChangerModeCalcul(session: Pick<Session, 'id' | 'anneeId' | 'version'>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Omit<ChangementModeCalcul, 'version'>) =>
      api.post<Session>(`/sessions/${session.id}/mode-calcul`, { ...body, version: session.version }),
    onSuccess: () => invalidateSession(queryClient, session.id, session.anneeId),
  });
}

/**
 * `POST /sessions/{id}/publier` (F-40 V, RG-30): publishes a calculated session with a motif; the server creates in
 * the same transaction the withheld results of the students who have not paid what is required.
 */
export function usePublierSession(session: Pick<Session, 'id' | 'anneeId' | 'version'>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Omit<PublicationSession, 'version'>) =>
      api.post<Session>(`/sessions/${session.id}/publier`, { ...body, version: session.version }),
    onSuccess: () => invalidateSession(queryClient, session.id, session.anneeId),
  });
}

/** `POST /sessions/{id}/rattrapage` (F-32 V): resit session of the semester, from the published normal session. */
export function useCreerRattrapage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (normale: Pick<Session, 'id' | 'version'>) =>
      api.post<Session>(`/sessions/${normale.id}/rattrapage`, { version: normale.version }),
    onSuccess: (rattrapage, normale) => invalidateSession(queryClient, normale.id, rattrapage.anneeId),
  });
}

/** `GET /sessions/{id}/resultats?formation=&ue=&matiere=` (F-29 L): « Par matière » view. */
export function useResultatsMatiere(id: string | undefined, filtres: ResultatsRequete, enabled = true) {
  return useQuery({
    queryKey: sessionsKeys.resultatsMatiere(id, filtres),
    queryFn: () => api.get<ResultatsMatiere>(`/sessions/${id}/resultats`, { params: filtres }),
    enabled: actif(!!id && enabled),
  });
}

/** `GET /sessions/{id}/resultats/ue?formation=&ue=` (F-30 L): « Par UE » and « Semestre » views of a formation. */
export function useResultatsUe(id: string | undefined, filtres: Partial<ResultatsUeRequete>, enabled = true) {
  return useQuery({
    queryKey: sessionsKeys.resultatsUe(id, filtres),
    queryFn: () => api.get<ResultatsUe>(`/sessions/${id}/resultats/ue`, { params: filtres }),
    enabled: actif(!!id && !!filtres.formation && enabled),
  });
}
