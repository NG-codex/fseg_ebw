import type { TableauDeBord } from '@fseg/contrats';
import { useQuery } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { api } from './client';

/**
 * `GET /tableau-de-bord?annee=` (any signed-in account; open year by default): "To do" cards of the account's
 * rights, sessions of the year and, with F-47 L, the key figures (É-02).
 */
export function useTableauDeBord(anneeId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['tableau-de-bord', anneeId ?? null],
    queryFn: () => api.get<TableauDeBord>('/tableau-de-bord', { params: { annee: anneeId } }),
    enabled: actif(enabled),
    staleTime: 60_000,
  });
}
