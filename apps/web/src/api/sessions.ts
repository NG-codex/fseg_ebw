import type {
  ApercuPublication,
  ApercuReouverture,
  ChangementModeCalcul,
  DemandePublicationCreation,
  DemandeReouvertureCreation,
  PublicationSession,
  RefusPublication,
  RefusReouverture,
  ResultatsMatiere,
  ResultatsRequete,
  ResultatsUe,
  ResultatsUeRequete,
  Session,
  SessionCreation,
  StatistiquesCredits,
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
  apercuPublication: (id: string | undefined) => ['sessions', id ?? null, 'publication', 'apercu'] as const,
  apercuReouverture: (id: string | undefined) => ['sessions', id ?? null, 'reouverture', 'apercu'] as const,
  resultatsMatiere: (id: string | undefined, filtres: ResultatsRequete) =>
    ['sessions', id ?? null, 'resultats', 'matiere', filtres] as const,
  resultatsUe: (id: string | undefined, filtres: Partial<ResultatsUeRequete>) =>
    ['sessions', id ?? null, 'resultats', 'ue', filtres] as const,
  statistiquesCredits: (id: string | undefined, formation: string | undefined) =>
    ['sessions', id ?? null, 'resultats', 'credits', formation ?? null] as const,
};

/**
 * Refreshes a session after a write: its own data, the session list of its year (shared referential) and the
 * dashboard, read by the header to show the session the year is at (test report 6.33-b).
 */
export function invalidateSession(queryClient: QueryClient, id: string, anneeId: string | undefined) {
  void queryClient.invalidateQueries({ queryKey: sessionsKeys.session(id) });
  void queryClient.invalidateQueries({ queryKey: referentielKeys.sessions(anneeId) });
  void queryClient.invalidateQueries({ queryKey: ['tableau-de-bord'] });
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
 * `POST /sessions/{id}/publier` (F-40 V, RG-30): publishes a calculated session with a motif, on a pending request
 * (409 otherwise); the server creates in the same transaction the withheld results of the students who have not paid
 * what is required, and closes the request.
 */
export function usePublierSession(session: Pick<Session, 'id' | 'anneeId' | 'version'>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Omit<PublicationSession, 'version'>) =>
      api.post<Session>(`/sessions/${session.id}/publier`, { ...body, version: session.version }),
    onSuccess: () => invalidateSession(queryClient, session.id, session.anneeId),
  });
}

/**
 * `GET /sessions/{id}/publication/apercu` (F-40 L): withheld results the publication would create, per motif (nothing
 * is written), and the pending publication request (W-07, DA-63). Read only where the session can be published.
 */
export function useApercuPublication(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: sessionsKeys.apercuPublication(id),
    queryFn: () => api.get<ApercuPublication>(`/sessions/${id}/publication/apercu`),
    enabled: actif(!!id && enabled),
  });
}

/**
 * `POST /sessions/{id}/publication/demande` (F-40 E): the head of examinations asks for the publication with a motif;
 * the session does not change, one request at most is pending.
 */
export function useDemanderPublication(session: Pick<Session, 'id' | 'anneeId' | 'version'>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Omit<DemandePublicationCreation, 'version'>) =>
      api.post<ApercuPublication>(`/sessions/${session.id}/publication/demande`, {
        ...body,
        version: session.version,
      }),
    onSuccess: () => invalidateSession(queryClient, session.id, session.anneeId),
  });
}

/** `POST /sessions/{id}/publication/refus` (F-40 V): refusal of the pending request, with a motif; session unchanged. */
export function useRefuserPublication(session: Pick<Session, 'id' | 'anneeId'>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: RefusPublication) =>
      api.post<ApercuPublication>(`/sessions/${session.id}/publication/refus`, body),
    onSuccess: () => invalidateSession(queryClient, session.id, session.anneeId),
  });
}

/**
 * `POST /sessions/{id}/verrouiller` (F-36 V, RG-26): PUBLIEE → VERROUILLEE with a motif; the server creates the
 * acquired courses and units of the session in the same transaction.
 */
export function useVerrouillerSession(session: Pick<Session, 'id' | 'anneeId' | 'version'>) {
  return useTransitionSession(session, 'verrouiller');
}

/**
 * `POST /sessions/{id}/rouvrir` (F-78 V, RG-14): the dean accepts the pending reopening request with a motif, never
 * his own: VERROUILLEE → DELIBEREE (resit) or CALCULEE (normal session); the acquired courses and units of the session
 * are cancelled with that motif (never deleted) and created again at the next locking. Refused in a closed year.
 */
export function useRouvrirSession(session: Pick<Session, 'id' | 'anneeId' | 'version'>) {
  return useTransitionSession(session, 'rouvrir');
}

/**
 * `GET /sessions/{id}/reouverture/apercu` (F-78 L): pending reopening request, acquired courses and units the
 * reopening would cancel, state reached, closed year (nothing is written). Read only for a locked session.
 */
export function useApercuReouverture(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: sessionsKeys.apercuReouverture(id),
    queryFn: () => api.get<ApercuReouverture>(`/sessions/${id}/reouverture/apercu`),
    enabled: actif(!!id && enabled),
  });
}

/**
 * `POST /sessions/{id}/reouverture/demande` (F-78 E): the head of examinations asks for the reopening of a locked
 * session with a motif; the session stays locked, one request at most is pending; the dean is notified.
 */
export function useDemanderReouverture(session: Pick<Session, 'id' | 'anneeId' | 'version'>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Omit<DemandeReouvertureCreation, 'version'>) =>
      api.post<ApercuReouverture>(`/sessions/${session.id}/reouverture/demande`, {
        ...body,
        version: session.version,
      }),
    onSuccess: () => invalidateSession(queryClient, session.id, session.anneeId),
  });
}

/** `POST /sessions/{id}/reouverture/refus` (F-78 V): refusal of the pending reopening request, with a motif. */
export function useRefuserReouverture(session: Pick<Session, 'id' | 'anneeId'>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: RefusReouverture) =>
      api.post<ApercuReouverture>(`/sessions/${session.id}/reouverture/refus`, body),
    onSuccess: () => invalidateSession(queryClient, session.id, session.anneeId),
  });
}

/** State change of the session with a motif and the version read (`{ motif, version }`), then refresh. */
export function useTransitionSession(session: Pick<Session, 'id' | 'anneeId' | 'version'>, action: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Omit<PublicationSession, 'version'>) =>
      api.post<Session>(`/sessions/${session.id}/${action}`, { ...body, version: session.version }),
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
/**
 * `GET /sessions/{id}/resultats/credits` (F-30 L, RG-28): annual credit statistics of a formation, by bands, as the
 * engine filed them with the last calculation (semester-2 session); preparation sheet of the jury (É-15).
 */
export function useStatistiquesCredits(id: string | undefined, formation: string | undefined, enabled = true) {
  return useQuery({
    queryKey: sessionsKeys.statistiquesCredits(id, formation),
    queryFn: () => api.get<StatistiquesCredits>(`/sessions/${id}/resultats/credits`, { params: { formation } }),
    enabled: actif(!!id && !!formation && enabled),
  });
}

export function useResultatsUe(id: string | undefined, filtres: Partial<ResultatsUeRequete>, enabled = true) {
  return useQuery({
    queryKey: sessionsKeys.resultatsUe(id, filtres),
    queryFn: () => api.get<ResultatsUe>(`/sessions/${id}/resultats/ue`, { params: filtres }),
    enabled: actif(!!id && !!filtres.formation && enabled),
  });
}
