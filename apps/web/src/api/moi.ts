import type { ChangementMotDePasse, Connexion, Moi } from '@fseg/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { APERCU } from '../apercu/apercu';
import i18n, { applyLanguage, type Language } from '../i18n';
import { api, ApiError } from './client';

export const moiQueryKey = ['moi'] as const;

/** Signed-in account (`GET /moi`). `null` when nobody is signed in (401). */
export function useMoi() {
  return useQuery({
    queryKey: moiQueryKey,
    queryFn: async (): Promise<Moi | null> => {
      if (APERCU) {
        const { compteApercu } = await import('../apercu/compte');
        return compteApercu(i18n.language === 'en' ? 'en' : 'fr');
      }
      try {
        const moi = await api.get<Moi>('/moi');
        await applyLanguage(moi.langue);
        return moi;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/** `POST /auth/connexion` (returns `Moi` and sets the session cookie), then reloads the account. */
export function useConnexion() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: Connexion) => api.post<Moi>('/auth/connexion', body),
    onSuccess: () => client.invalidateQueries({ queryKey: moiQueryKey }),
  });
}

/** `POST /auth/deconnexion`, then forgets every cached query. */
export function useDeconnexion() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<void>('/auth/deconnexion'),
    onSettled: () => {
      client.clear();
      client.setQueryData(moiQueryKey, null);
    },
  });
}

/** `POST /auth/mot-de-passe` (mandatory or voluntary password change). */
export function useChangementMotDePasse() {
  const client = useQueryClient();
  return useMutation({
    // The whole body, confirmation included: the server validates it with the same schema as the form.
    mutationFn: (body: ChangementMotDePasse) => api.post<void>('/auth/mot-de-passe', body),
    onSuccess: () => client.invalidateQueries({ queryKey: moiQueryKey }),
  });
}

/** FR | EN switch: immediate on screen, then stored in the account (`PATCH /moi/langue`, `fr` or `en`). */
export function useChangerLangue() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (langue: Language) => {
      await applyLanguage(langue);
      const moi = client.getQueryData<Moi | null>(moiQueryKey);
      if (moi) {
        if (!APERCU) await api.patch<void>('/moi/langue', { langue });
        client.setQueryData<Moi | null>(moiQueryKey, { ...moi, langue });
      }
    },
  });
}
