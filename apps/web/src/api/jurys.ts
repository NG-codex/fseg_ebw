import type { ElementsDeliberation, JuryCreation, JuryVue, ListeJuryCreation, ListeJuryVue } from '@fseg/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { api } from './client';

/** Client of the summary board routes (RG-44, W-09): boards of a year, their lists and the signed copies. */
export const jurysKeys = {
  annee: (anneeId: string | undefined) => ['jurys', { annee: anneeId ?? null }] as const,
  tous: ['jurys'] as const,
  elements: (sessionId: string | undefined) => ['sessions', sessionId ?? null, 'elements-deliberation'] as const,
};

/** `GET /jurys?annee=` (F-43 L): boards of the year with their lists. */
export function useJurys(anneeId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: jurysKeys.annee(anneeId),
    queryFn: () => api.get<JuryVue[]>('/jurys', { params: { annee: anneeId } }),
    enabled: actif(!!anneeId && enabled),
  });
}

function useEcritureJury<T, R>(ecrire: (v: T) => Promise<R>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ecrire,
    onSuccess: () => void client.invalidateQueries({ queryKey: jurysKeys.tous }),
  });
}

/** `POST /jurys` (F-41 E). */
export const useCreerJury = () => useEcritureJury((d: JuryCreation) => api.post<JuryVue>('/jurys', d));

/** `POST /jurys/{id}/listes` (F-43 E): initial, additional after appeals or corrective list. */
export const useCreerListeJury = (juryId: string) =>
  useEcritureJury((d: ListeJuryCreation) => api.post<ListeJuryVue>(`/jurys/${juryId}/listes`, d));

/** `POST /jurys/listes/{id}/actualiser` (F-43 E): a draft follows the results until the signed copy is uploaded. */
export const useActualiserListeJury = () =>
  useEcritureJury((id: string) => api.post<ListeJuryVue>(`/jurys/listes/${id}/actualiser`));

/** `POST /jurys/listes/{id}/valider` (F-43 V): the head of faculty validates a corrective list. */
export const useValiderListeJury = () =>
  useEcritureJury(({ id, motif }: { id: string; motif: string }) =>
    api.post<ListeJuryVue>(`/jurys/listes/${id}/valider`, { motif }),
  );

/** `POST /jurys/listes/{id}/signee` (F-43 E, multipart): the signed PDF freezes the list. */
export const useDeposerListeSignee = () =>
  useEcritureJury(({ id, fichier }: { id: string; fichier: File }) => {
    const form = new FormData();
    form.append('fichier', fichier);
    return api.post<ListeJuryVue>(`/jurys/listes/${id}/signee`, form);
  });

/** `GET /jurys/listes/{id}/signee` (F-43 L): the signed PDF. */
export const telechargerListeSignee = (id: string) => api.download(`/jurys/listes/${id}/signee`);

/** `GET /sessions/{id}/elements-deliberation` (F-34 L): signed deliberation documents (W-07 step 4), or null. */
export function useElementsDeliberation(sessionId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: jurysKeys.elements(sessionId),
    queryFn: async () =>
      (await api.get<ElementsDeliberation | null>(`/sessions/${sessionId}/elements-deliberation`)) ?? null,
    enabled: actif(!!sessionId && enabled),
  });
}

/** `POST /sessions/{id}/elements-deliberation` (F-34 E, multipart): reference and signed PDF, once. */
export function useDeposerElementsDeliberation(sessionId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ reference, fichier }: { reference: string; fichier: File }) => {
      const form = new FormData();
      form.append('reference', reference);
      form.append('fichier', fichier);
      return api.post<ElementsDeliberation>(`/sessions/${sessionId}/elements-deliberation`, form);
    },
    onSuccess: (d) => client.setQueryData(jurysKeys.elements(sessionId), d),
  });
}

/** `GET /sessions/{id}/elements-deliberation/fichier` (F-34 L). */
export const telechargerElementsDeliberation = (sessionId: string) =>
  api.download(`/sessions/${sessionId}/elements-deliberation/fichier`);
