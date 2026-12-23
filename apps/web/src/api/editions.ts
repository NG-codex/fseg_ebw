import type {
  DemandeEdition,
  Edition,
  EditionCreee,
  EntreeCatalogue,
  Epreuve,
  Tache,
  VerificationEdition,
} from '@fseg/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { useDroits } from '../droits/useDroits';
import { api } from './client';

/** TanStack Query keys of the documents centre (É-17). */
export const editionsKeys = {
  catalogue: ['editions', 'catalogue'] as const,
  recentes: ['editions', 'recentes'] as const,
  tache: (id: string | null) => ['taches', id] as const,
  verification: (reference: string | null) => ['editions', 'verification', reference] as const,
  epreuves: (sessionId: string | null) => ['editions', 'epreuves', sessionId] as const,
};

/** Number of editions shown in « Mes dernières éditions ». */
const LIMITE_RECENTES = 10;

/** True while a deferred task is still running (contract § 1: polled every 2 seconds). */
export const tacheEnCours = (tache: Pick<Tache, 'etat'> | undefined) =>
  tache?.etat === 'EN_ATTENTE' || tache?.etat === 'EN_COURS';

/** `GET /editions/catalogue` (F-44 L): documents the account may produce, already filtered by its rights (criterion 3). */
export function useCatalogueEditions(enabled = true) {
  return useQuery({
    queryKey: editionsKeys.catalogue,
    queryFn: () => api.get<EntreeCatalogue[]>('/editions/catalogue'),
    enabled: actif(enabled),
    staleTime: 5 * 60_000,
  });
}

/**
 * True if the account may produce this type of document: the catalogue (`GET /editions/catalogue`, F-44 L) lists
 * only the types it may edit. Used by the shortcuts of the entry screens (attendance sheet on É-10 and É-12).
 */
export function usePeutEditer(type: EntreeCatalogue['type']) {
  const { can } = useDroits();
  const { data } = useCatalogueEditions(can('F-44'));
  return !!data?.some((e) => e.type === type);
}

/** `GET /editions?auteur=moi&limite=10` (F-44 L): « Mes dernières éditions », most recent first. */
export function useMesEditions() {
  return useQuery({
    queryKey: editionsKeys.recentes,
    queryFn: () => api.get<Edition[]>('/editions', { params: { auteur: 'moi', limite: LIMITE_RECENTES } }),
    enabled: actif(true),
  });
}

/** `GET /editions?etudiant=` (F-44 L): documents produced for one student (receipts, certificates, transcripts). */
export function useDocumentsEtudiant(etudiantId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['editions', 'etudiant', etudiantId] as const,
    queryFn: () => api.get<Edition[]>('/editions', { params: { etudiant: etudiantId, limite: 50 } }),
    enabled: actif(!!etudiantId && enabled),
  });
}

/** `POST /editions` (right of the type, F-44 E): 202 with the edition and its deferred task. */
export function useLancerEdition() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (demande: DemandeEdition) => api.post<EditionCreee>('/editions', demande),
    onSuccess: () => void client.invalidateQueries({ queryKey: editionsKeys.recentes }),
  });
}

/** `GET /taches/{id}` (signed-in account): progress of the production, polled every 2 seconds while it runs. */
export function useTache(id: string | null) {
  return useQuery({
    queryKey: editionsKeys.tache(id),
    queryFn: () => api.get<Tache>(`/taches/${id}`),
    enabled: actif(!!id),
    refetchInterval: (query) => (!query.state.data || tacheEnCours(query.state.data) ? 2000 : false),
  });
}

/** `GET /editions/{id}/fichier` (F-44 L): the produced file (PDF or Excel) and its name. */
export function telechargerEdition(id: string) {
  return api.download(`/editions/${id}/fichier`);
}

/** `GET /editions/verification?reference=` (F-44 L): final document found by its printed reference (M-06). */
export function useVerificationDocument(reference: string | null) {
  return useQuery({
    queryKey: editionsKeys.verification(reference),
    queryFn: () => api.get<VerificationEdition>('/editions/verification', { params: { reference } }),
    enabled: actif(!!reference),
    retry: false,
  });
}

/** `GET /sessions/{id}/epreuves` (F-28 L): épreuves of a session, for the control lists (parameter `epreuve`). */
export function useEpreuvesEdition(sessionId: string | null, enabled = true) {
  return useQuery({
    queryKey: editionsKeys.epreuves(sessionId),
    queryFn: () => api.get<Epreuve[]>(`/sessions/${sessionId}/epreuves`),
    enabled: actif(!!sessionId && enabled),
  });
}
