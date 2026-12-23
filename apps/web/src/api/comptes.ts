import type {
  AffectationDemande,
  AffectationSignalee,
  Compte,
  CompteCree,
  CompteCreation,
  CompteModification,
  ComptesRequete,
  HabilitationsVue,
} from '@fseg/contrats';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { api } from './client';

/** TanStack Query keys of the accounts module (É-20). */
export const comptesKeys = {
  all: ['utilisateurs'] as const,
  liste: (filtres: FiltresComptes) => ['utilisateurs', 'liste', filtres] as const,
  detail: (id: string | null | undefined) => ['utilisateurs', 'detail', id ?? null] as const,
  habilitations: ['habilitations'] as const,
  signalees: ['utilisateurs', 'affectations-signalees'] as const,
};

/** Filters of `GET /utilisateurs` (contract `ComptesRequete`): the list is not paginated by the server. */
export type FiltresComptes = Omit<ComptesRequete, 'sansConnexionDepuis'> & { sansConnexionDepuis?: number };

/**
 * A profile sent to the server: `AffectationDemande` with its validity dates as calendar strings
 * ("YYYY-MM-DD", coerced by the server), `motif` = derogation motif of a conditional cumul (RG-50).
 */
export type AffectationEnvoyee = Omit<AffectationDemande, 'valideDu' | 'valideAu'> & {
  valideDu?: string | null;
  valideAu?: string | null;
};

export type CreationCompte = Omit<CompteCreation, 'profils'> & { profils: AffectationEnvoyee[] };

/** `GET /utilisateurs?q&profil&statut&sansConnexionDepuis` (F-52 L): every account matching the filters. */
export function useComptes(filtres: FiltresComptes, enabled = true) {
  return useQuery({
    queryKey: comptesKeys.liste(filtres),
    queryFn: () => api.get<Compte[]>('/utilisateurs', { params: { ...filtres } }),
    placeholderData: keepPreviousData,
    enabled: actif(enabled),
  });
}

/** `GET /utilisateurs/{id}` (F-52 L): an account with what a deletion would do (mockup V52). */
export function useCompte(id: string | null | undefined) {
  return useQuery({
    queryKey: comptesKeys.detail(id),
    queryFn: () => api.get<Compte>(`/utilisateurs/${id}`),
    enabled: actif(!!id),
  });
}

/** `GET /habilitations` (F-53 L): profiles, composite profiles and cumul rules of habilitations.yaml (invariant 11). */
export function useHabilitations(enabled = true) {
  return useQuery({
    queryKey: comptesKeys.habilitations,
    queryFn: () => api.get<HabilitationsVue>('/habilitations'),
    staleTime: 30 * 60_000,
    enabled: actif(enabled),
  });
}

/** `GET /affectations-profils` (F-53 L): profiles waiting for the faculty head, or reported to them. */
export function useAffectationsSignalees(enabled = true) {
  return useQuery({
    queryKey: comptesKeys.signalees,
    queryFn: () => api.get<AffectationSignalee[]>('/affectations-profils'),
    enabled: actif(enabled),
  });
}

function useInvalider() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: comptesKeys.all });
}

/** `POST /utilisateurs` (F-52 E): the provisional password is returned once. */
export function useCreerCompte() {
  const invalider = useInvalider();
  return useMutation({
    mutationFn: (d: CreationCompte) => api.post<CompteCree>('/utilisateurs', d),
    onSuccess: invalider,
  });
}

/**
 * Edit of an account, in the order of the routes: identity (`PATCH /utilisateurs/{id}`, F-52 E), new or changed
 * profiles (`POST /utilisateurs/{id}/affectations`, F-53 E), removed profiles (`DELETE /affectations-profils/{id}`
 * with a motif, F-53 E). Each step is its own transaction on the server.
 */
export type ModificationCompte = {
  id: string;
  identite?: CompteModification;
  ajouts: AffectationEnvoyee[];
  retraits: string[];
  motifRetrait?: string;
};

export function useModifierCompte() {
  const invalider = useInvalider();
  return useMutation({
    mutationFn: async ({ id, identite, ajouts, retraits, motifRetrait }: ModificationCompte) => {
      if (identite) await api.patch<Compte>(`/utilisateurs/${id}`, identite);
      for (const a of ajouts) await api.post<Compte>(`/utilisateurs/${id}/affectations`, a);
      for (const r of retraits) await api.delete<Compte>(`/affectations-profils/${r}`, { motif: motifRetrait });
    },
    onSettled: invalider,
  });
}

/** `POST /utilisateurs/{id}/desactiver` or `/activer` (F-52 E): motif required (RG-46). */
export function useChangerStatutCompte() {
  const invalider = useInvalider();
  return useMutation({
    mutationFn: ({
      id,
      action,
      motif,
      version,
    }: {
      id: string;
      action: 'activer' | 'desactiver';
      motif: string;
      version: number;
    }) => api.post<Compte>(`/utilisateurs/${id}/${action}`, { motif, version }),
    onSuccess: invalider,
  });
}

/** `DELETE /utilisateurs/{id}` (F-52 E): motif and identifier typed again (RG-46). */
export function useSupprimerCompte() {
  const invalider = useInvalider();
  return useMutation({
    mutationFn: ({
      id,
      motif,
      identifiant,
      version,
    }: {
      id: string;
      motif: string;
      identifiant: string;
      version: number;
    }) =>
      api.delete<{ effacement: 'PHYSIQUE' | 'LOGIQUE' }>(`/utilisateurs/${id}`, {
        motif,
        confirmationIdentifiant: identifiant,
        version,
      }),
    onSuccess: invalider,
  });
}

/** `POST /utilisateurs/{id}/mot-de-passe` (F-52 E): a new provisional password, shown once. */
export function useReinitialiserMotDePasse() {
  const invalider = useInvalider();
  return useMutation({
    mutationFn: (id: string) => api.post<{ motDePasseProvisoire: string }>(`/utilisateurs/${id}/mot-de-passe`),
    onSuccess: invalider,
  });
}

/** `POST /utilisateurs/{id}/debloquer` (F-52 E): lifts the block after failed sign-ins. */
export function useDebloquerCompte() {
  const invalider = useInvalider();
  return useMutation({
    mutationFn: (id: string) => api.post<Compte>(`/utilisateurs/${id}/debloquer`),
    onSuccess: invalider,
  });
}

/**
 * `POST /affectations-profils/{id}/valider` (F-53 V): a profile waiting for the Dean takes effect; the motif of the
 * Dean is required by the server for a profile held on an incompatible cumul (DA-64).
 */
export function useValiderAffectation() {
  const invalider = useInvalider();
  return useMutation({
    mutationFn: ({ id, motif }: { id: string; motif?: string }) =>
      api.post<Compte>(`/affectations-profils/${id}/valider`, motif ? { motif } : {}),
    onSuccess: invalider,
  });
}

/** `POST /affectations-profils/{id}/refuser` (F-53 V): the Dean refuses a profile waiting for them, with a motif. */
export function useRefuserAffectation() {
  const invalider = useInvalider();
  return useMutation({
    mutationFn: ({ id, motif }: { id: string; motif: string }) =>
      api.post<Compte>(`/affectations-profils/${id}/refuser`, { motif }),
    onSuccess: invalider,
  });
}
