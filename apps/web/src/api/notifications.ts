import type { MesNotifications } from '@fseg/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { api } from './client';

const CLE = ['notifications'];

/** `GET /notifications` (any signed-in account): the account's notifications of the OSE / OSN / RE circuit. */
export function useMesNotifications() {
  return useQuery({
    queryKey: CLE,
    queryFn: () => api.get<MesNotifications>('/notifications'),
    enabled: actif(true),
    refetchInterval: 60_000,
  });
}

/** `POST /notifications/{id}/lu` or `POST /notifications/tout-lu`. */
export function useMarquerLu() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string | null) =>
      api.post<{ nonLues: number }>(id ? `/notifications/${id}/lu` : '/notifications/tout-lu'),
    onSuccess: () => client.invalidateQueries({ queryKey: CLE }),
  });
}
