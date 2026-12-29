import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { api } from './client';

/**
 * One line of the audit journal as served by `GET /journal`: the `JournalAudit` row as stored (no contract type
 * in @fseg/contrats yet), the author given by its account id only.
 */
export type LigneJournal = {
  id: string;
  date: string;
  utilisateurId: string | null;
  action: string;
  objet: string;
  objetId: string;
  ancienneValeur: unknown;
  nouvelleValeur: unknown;
  motif: string | null;
  adresseIp: string | null;
  poste: string | null;
  empreintePrecedente: string;
  empreinte: string;
};

export type PageJournal = { elements: LigneJournal[]; total: number; page: number; taille: number };

/** Query of `GET /journal`: period (ISO dates), author id, action and object codes, object id, page. */
export type FiltresJournal = {
  du?: string;
  au?: string;
  utilisateur?: string;
  action?: string;
  objet?: string;
  objetId?: string;
  /** Account id: its own lines and those of its profile assignments (decisions of the Dean, 10.3-a). */
  compte?: string;
  page?: number;
  taille?: number;
};

/** TanStack Query keys of the audit journal (É-20). */
export const auditKeys = {
  journal: (filtres: FiltresJournal) => ['journal', filtres] as const,
};

/** `GET /journal` (F-55 L): one page of the journal, read only; RE only sees the examination objects (server side). */
export function useJournal(filtres: FiltresJournal, enabled = true) {
  return useQuery({
    queryKey: auditKeys.journal(filtres),
    queryFn: () => api.get<PageJournal>('/journal', { params: { ...filtres } }),
    placeholderData: keepPreviousData,
    enabled: actif(enabled),
  });
}

/** Result of `POST /audit/verification`: first break of the fingerprint chain, if any (C17, DA-20). */
export type ResultatVerification = {
  valide: boolean;
  lignesVerifiees: number;
  derniereEmpreinte: string;
  rupture: { id: string; raison: 'EMPREINTE' | 'CHAINAGE' } | null;
};

/**
 * `POST /audit/verification` (F-55 L, no write): the server recomputes the fingerprint chain of the whole journal
 * and gives the first line changed outside the application.
 */
export function useVerifierJournal() {
  return useMutation({
    mutationFn: () => api.post<ResultatVerification>('/audit/verification'),
  });
}
