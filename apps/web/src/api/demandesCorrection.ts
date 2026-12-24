import type {
  DemandeCorrection,
  DemandeCorrectionCreation,
  ObjetDemandeCorrection,
  StatutDemandeCorrection,
} from '@fseg/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { api } from './client';

/**
 * Client of the correction requests (RG-57, É-30, `packages/contrats/src/demandes-correction.ts`). The server checks
 * the right of each object (section `demandes_correction` of habilitations.yaml) and tells, on each request, what
 * the account may do with it (`actions`): the screen never decides from a profile code (invariant 11).
 */
export type FiltresDemandes = {
  statut?: StatutDemandeCorrection;
  objet?: ObjetDemandeCorrection;
  epreuve?: string;
  matiere?: string;
  /** Only the requests of the account. */
  mien?: boolean;
};

export const demandesKeys = {
  toutes: ['demandes-correction'] as const,
  liste: (filtres: FiltresDemandes) => ['demandes-correction', 'liste', filtres] as const,
  detail: (id: string | null) => ['demandes-correction', id] as const,
};

/** `GET /demandes-correction?statut=&objet=&epreuve=&matiere=&mien=`: the account's requests and those it may handle. */
export function useDemandesCorrection(filtres: FiltresDemandes) {
  return useQuery({
    queryKey: demandesKeys.liste(filtres),
    queryFn: () =>
      api.get<DemandeCorrection[]>('/demandes-correction', {
        params: {
          statut: filtres.statut,
          objet: filtres.objet,
          epreuve: filtres.epreuve,
          matiere: filtres.matiere,
          mien: filtres.mien ? 'true' : undefined,
        },
      }),
    enabled: actif(true),
  });
}

/** `GET /demandes-correction/{id}`: one request, with the actions the account may take on it. */
export function useDemandeCorrection(id: string | null) {
  return useQuery({
    queryKey: demandesKeys.detail(id),
    queryFn: () => api.get<DemandeCorrection>(`/demandes-correction/${id}`),
    enabled: actif(!!id),
  });
}

/**
 * Reloads what a request can change: the requests, the épreuves, marks and TD grids it may correct, and the
 * institution's versions (a request on the institution returns the submitted version to draft, É-21).
 */
function useInvalidateApresDemande() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: demandesKeys.toutes }),
      client.invalidateQueries({ queryKey: ['epreuves'] }),
      client.invalidateQueries({ queryKey: ['sessions'] }),
      client.invalidateQueries({ queryKey: ['matieres'] }),
      client.invalidateQueries({ queryKey: ['tableau-de-bord'] }),
      client.invalidateQueries({ queryKey: ['etablissement'] }),
    ]);
}

/** `POST /demandes-correction`: files a request (body discriminated on `objet`, motif of at least 10 characters). */
export function useDeposerDemande() {
  const invalidate = useInvalidateApresDemande();
  return useMutation({
    mutationFn: (body: DemandeCorrectionCreation) => api.post<DemandeCorrection>('/demandes-correction', body),
    onSuccess: () => invalidate(),
  });
}

export type ActionDemande = 'appliquer' | 'traiter' | 'refuser' | 'annuler';

/**
 * `POST /demandes-correction/{id}/appliquer|traiter|refuser|annuler`: applies an exam request (server correction),
 * marks a maquette or institution request handled, refuses it (motif required) or cancels it (its author). A stale
 * version (409 `VERSION_PERIMEE`) or a changed datum reloads the request.
 */
export function useActionDemande() {
  const invalidate = useInvalidateApresDemande();
  return useMutation({
    mutationFn: ({ demande, action, motif }: { demande: DemandeCorrection; action: ActionDemande; motif?: string }) =>
      api.post<DemandeCorrection>(`/demandes-correction/${demande.id}/${action}`, {
        version: demande.version,
        ...(motif && action !== 'annuler' ? { motif } : {}),
      }),
    onSettled: () => invalidate(),
  });
}
