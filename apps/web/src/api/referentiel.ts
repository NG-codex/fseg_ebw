import type { CycleRef, FiliereRef, Formation, Maquette, NiveauRef, Session, SpecialiteRef } from '@fseg/contrats';
import { useQueries, useQuery } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { api } from './client';

/**
 * Lists of the academic settings shared by several screens (context selector, filters, forms). Every query is
 * disabled in the screen preview (`actif`), where the lists stay empty.
 */
export const referentielKeys = {
  cycles: ['referentiel', 'cycles'] as const,
  niveaux: ['referentiel', 'niveaux'] as const,
  filieres: ['referentiel', 'filieres'] as const,
  specialites: ['referentiel', 'specialites'] as const,
  formations: (anneeId: string | undefined) => ['formations', anneeId ?? null] as const,
  maquette: (formationId: string | undefined) => ['formations', formationId ?? null, 'ues'] as const,
  sessions: (anneeId: string | undefined) => ['sessions', { annee: anneeId ?? null }] as const,
};

const LONG = 5 * 60_000;

/** `GET /referentiel/cycles` (any signed-in account). */
export function useCycles() {
  return useQuery({
    queryKey: referentielKeys.cycles,
    queryFn: () => api.get<CycleRef[]>('/referentiel/cycles'),
    enabled: actif(),
    staleTime: LONG,
  });
}

/** `GET /referentiel/niveaux` (any signed-in account). */
export function useNiveaux() {
  return useQuery({
    queryKey: referentielKeys.niveaux,
    queryFn: () => api.get<NiveauRef[]>('/referentiel/niveaux'),
    enabled: actif(),
    staleTime: LONG,
  });
}

/** `GET /referentiel/filieres` (any signed-in account). */
export function useFilieres() {
  return useQuery({
    queryKey: referentielKeys.filieres,
    queryFn: () => api.get<FiliereRef[]>('/referentiel/filieres'),
    enabled: actif(),
    staleTime: LONG,
  });
}

/** `GET /referentiel/specialites` (any signed-in account). */
export function useSpecialites() {
  return useQuery({
    queryKey: referentielKeys.specialites,
    queryFn: () => api.get<SpecialiteRef[]>('/referentiel/specialites'),
    enabled: actif(),
    staleTime: LONG,
  });
}

/** `GET /formations?annee=` (F-02 L). */
export function useFormations(anneeId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: referentielKeys.formations(anneeId),
    queryFn: () => api.get<Formation[]>('/formations', { params: { annee: anneeId } }),
    enabled: actif(!!anneeId && enabled),
    staleTime: LONG,
  });
}

/** `GET /formations/{id}/ues` (F-03 L): the formation, its teaching units and their courses. */
export function useMaquette(formationId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: referentielKeys.maquette(formationId),
    queryFn: () => api.get<Maquette>(`/formations/${formationId}/ues`),
    enabled: actif(!!formationId && enabled),
    staleTime: LONG,
  });
}

/** Curricula of several formations (search of a teaching unit or a course by its code). */
export function useMaquettes(formationIds: string[], enabled: boolean) {
  return useQueries({
    queries: formationIds.map((id) => ({
      queryKey: referentielKeys.maquette(id),
      queryFn: () => api.get<Maquette>(`/formations/${id}/ues`),
      enabled: actif(enabled),
      staleTime: LONG,
    })),
  });
}

/** `GET /sessions?annee=` (F-76 L). */
export function useSessions(anneeId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: referentielKeys.sessions(anneeId),
    queryFn: () => api.get<Session[]>('/sessions', { params: { annee: anneeId } }),
    enabled: actif(!!anneeId && enabled),
  });
}
