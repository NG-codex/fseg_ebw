import type {
  Affectation,
  AffectationCloture,
  AffectationCreation,
  AffectationsDecision,
  Enseignant,
  EnseignantCreation,
  EnseignantDetail,
  RepriseAffectations,
} from '@fseg/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { api } from './client';

/** Filters of `GET /affectations` (the teacher sees only their own, server side). */
export type AffectationsParams = { annee?: string; formation?: string; ue?: string; enseignant?: string };

/** Query keys of the « enseignants » module (teachers and their assignments to matières). */
export const enseignantsKeys = {
  all: ['enseignants'] as const,
  liste: (anneeId: string | undefined) => ['enseignants', 'liste', anneeId ?? null] as const,
  detail: (id: string | undefined, anneeId: string | undefined) =>
    ['enseignants', 'detail', id ?? null, anneeId ?? null] as const,
  affectations: ['affectations'] as const,
  affectationsDe: (params: AffectationsParams) => ['affectations', params] as const,
};

/** `GET /enseignants?annee=` (F-49 L): teachers, with their number of matières and hours of the year. */
export function useEnseignants(anneeId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: enseignantsKeys.liste(anneeId),
    queryFn: () => api.get<Enseignant[]>('/enseignants', { params: { annee: anneeId } }),
    enabled: actif(enabled),
  });
}

/** `GET /enseignants/{id}?annee=` (F-49 L): one teacher and their assignments of the year. */
export function useEnseignantDetail(id: string | undefined, anneeId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: enseignantsKeys.detail(id, anneeId),
    queryFn: () => api.get<EnseignantDetail>(`/enseignants/${id}`, { params: { annee: anneeId } }),
    enabled: actif(enabled && !!id),
  });
}

/** Teacher as sent by the form: new (`POST /enseignants`) or modified with the version read (`PATCH`). */
export type EnregistrementEnseignant = EnseignantCreation & { id?: string; version?: number };

/** `POST /enseignants` and `PATCH /enseignants/{id}` (F-49 E). */
export function useEnregistrerEnseignant() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version, ...body }: EnregistrementEnseignant) =>
      id
        ? api.patch<EnseignantDetail>(`/enseignants/${id}`, { ...body, version })
        : api.post<EnseignantDetail>('/enseignants', body),
    onSuccess: () => client.invalidateQueries({ queryKey: enseignantsKeys.all }),
  });
}

/** `GET /affectations?annee=&formation=&ue=&enseignant=` (F-67 L). */
export function useAffectations(params: AffectationsParams, enabled = true) {
  return useQuery({
    queryKey: enseignantsKeys.affectationsDe(params),
    queryFn: () => api.get<Affectation[]>('/affectations', { params }),
    enabled: actif(enabled),
  });
}

/** Writes on assignments (F-67); assignments, teachers and maquettes (responsible teacher) are reloaded. */
export function useEcrituresAffectations() {
  const client = useQueryClient();
  const reload = () => {
    void client.invalidateQueries({ queryKey: enseignantsKeys.affectations });
    void client.invalidateQueries({ queryKey: enseignantsKeys.all });
    // Prefix of referentielKeys.formations / .maquette: the maquettes show the responsible teacher of each matière.
    void client.invalidateQueries({ queryKey: ['formations'] });
  };
  return {
    proposer: useMutation({
      mutationFn: (body: AffectationCreation) => api.post<Affectation[]>('/affectations', body),
      onSuccess: reload,
    }),
    valider: useMutation({
      mutationFn: (body: AffectationsDecision) => api.post<Affectation[]>('/affectations/valider', body),
      onSuccess: reload,
    }),
    cloturer: useMutation({
      mutationFn: ({ id, ...body }: AffectationCloture & { id: string }) =>
        api.post<Affectation>(`/affectations/${id}/cloturer`, body),
      onSuccess: reload,
    }),
    annuler: useMutation({
      mutationFn: ({ id, ...body }: { id: string; motif: string; version?: number }) =>
        api.post<Affectation>(`/affectations/${id}/annuler`, body),
      onSuccess: reload,
    }),
    reprendre: useMutation({
      mutationFn: (body: RepriseAffectations) =>
        api.post<{ creees: number; ignorees: number }>('/affectations/reprendre', body),
      onSuccess: reload,
    }),
  };
}
