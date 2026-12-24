import type {
  Acquis,
  AcquisCreation,
  AjoutDette,
  BilanGeneration,
  GenerationProgrammes,
  ListeParcours,
  Programme,
  PvAcquis,
  PvAValider,
  RetraitLigne,
} from '@fseg/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { api, saveFile } from './client';

/** TanStack Query keys of the « parcours » module (É-22). */
export const parcoursKeys = {
  all: ['parcours'] as const,
  acquis: (etudiantId: string | undefined) => ['parcours', 'acquis', etudiantId] as const,
  programme: (inscriptionId: string | undefined) => ['parcours', 'programme', inscriptionId] as const,
  liste: (anneeId: string | undefined, niveau: string | undefined) => ['parcours', 'liste', anneeId, niveau] as const,
};

/** `GET /etudiants/{id}/acquis` (F-60 L): credits acquired, computed or historical (RG-20, RG-26). */
export function useAcquis(etudiantId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: parcoursKeys.acquis(etudiantId),
    queryFn: () => api.get<Acquis[]>(`/etudiants/${etudiantId}/acquis`),
    enabled: actif(!!etudiantId && enabled),
  });
}

/** `POST /etudiants/{id}/acquis` (F-59 E): historical credit taken from an earlier PV, awaiting validation. */
export function useAjouterAcquis(etudiantId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: AcquisCreation) => api.post<Acquis>(`/etudiants/${etudiantId}/acquis`, body),
    onSuccess: () => client.invalidateQueries({ queryKey: parcoursKeys.all }),
  });
}

/** `POST /acquis/{id}/valider` (F-59 V). */
export function useValiderAcquis() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (acquisId: string) => api.post<Acquis>(`/acquis/${acquisId}/valider`),
    onSuccess: () => client.invalidateQueries({ queryKey: parcoursKeys.all }),
  });
}

/** `GET /acquis/a-valider` (F-59 L): historical credits awaiting validation, grouped by PV. */
export function useAcquisAValider(enabled: boolean) {
  return useQuery({
    queryKey: [...parcoursKeys.all, 'acquis-a-valider'],
    queryFn: () => api.get<PvAValider[]>('/acquis/a-valider'),
    enabled: actif(enabled),
  });
}

/** `POST /acquis/valider` (F-59 V): every waiting credit of one PV. */
export function useValiderPvAcquis() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: PvAcquis) => api.post<PvAValider>('/acquis/valider', body),
    onSuccess: () => client.invalidateQueries({ queryKey: parcoursKeys.all }),
  });
}

/** `POST /acquis/{id}/annuler` (F-59 V): cancellation with a motif; a credit is never deleted (invariant 12). */
export function useAnnulerAcquis() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ acquisId, motif }: { acquisId: string; motif: string }) =>
      api.post<Acquis>(`/acquis/${acquisId}/annuler`, { motif }),
    onSuccess: () => client.invalidateQueries({ queryKey: parcoursKeys.all }),
  });
}

/** `GET /inscriptions/{id}/programme` (F-58 L): programme lines of the inscription (RG-19). */
export function useProgramme(inscriptionId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: parcoursKeys.programme(inscriptionId),
    queryFn: () => api.get<Programme>(`/inscriptions/${inscriptionId}/programme`),
    enabled: actif(!!inscriptionId && enabled),
  });
}

function useMutationProgramme<V>(run: (v: V) => Promise<Programme>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (programme) => {
      if (programme) client.setQueryData(parcoursKeys.programme(programme.inscriptionId), programme);
      return client.invalidateQueries({ queryKey: parcoursKeys.all });
    },
  });
}

/** `POST /inscriptions/{id}/programme/generer` (F-58 E): current and resit lines, exemptions by credits. */
export function useGenererProgramme(inscriptionId: string) {
  return useMutationProgramme(() => api.post<Programme>(`/inscriptions/${inscriptionId}/programme/generer`));
}

/** `POST /inscriptions/{id}/programme/lignes` (F-58 E): debt of a lower level (RG-22), with motif and PV. */
export function useAjouterDette(inscriptionId: string) {
  return useMutationProgramme((body: AjoutDette) =>
    api.post<Programme>(`/inscriptions/${inscriptionId}/programme/lignes`, body),
  );
}

/** `POST /lignes-programme/{id}/retirer` (F-58 E): line cancelled or exempted, never deleted. */
export function useRetirerLigne() {
  return useMutationProgramme(({ ligneId, ...body }: RetraitLigne & { ligneId: string }) =>
    api.post<Programme>(`/lignes-programme/${ligneId}/retirer`, body),
  );
}

/** `POST /inscriptions/{id}/programme/valider` (F-58 V): the head of exams validates the programme. */
export function useValiderProgramme(inscriptionId: string) {
  return useMutationProgramme(() => api.post<Programme>(`/inscriptions/${inscriptionId}/programme/valider`));
}

/** `POST /inscriptions/{id}/programme/rouvrir` (F-58 V): reopens a validated programme, with a motif. */
export function useRouvrirProgramme(inscriptionId: string) {
  return useMutationProgramme((motif: string) =>
    api.post<Programme>(`/inscriptions/${inscriptionId}/programme/rouvrir`, { motif }),
  );
}

/** `POST /programmes/generer` (F-58 E): grouped generation for a formation or a whole year. */
export function useGenererProgrammes() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: GenerationProgrammes) => api.post<BilanGeneration>('/programmes/generer', body),
    onSuccess: () => client.invalidateQueries({ queryKey: parcoursKeys.all }),
  });
}

/**
 * `GET /parcours?niveau=` (F-58 L): repeating students, debts and conditional progressions of one level of the year
 * (É-22). Without a level, the server answers for the first level of the year and lists the levels (one tab each).
 */
export function useListeParcours(anneeId: string | undefined, niveau: string | undefined) {
  return useQuery({
    queryKey: parcoursKeys.liste(anneeId, niveau),
    queryFn: () => api.get<ListeParcours>('/parcours', { params: { annee: anneeId, niveau } }),
    enabled: actif(!!anneeId),
  });
}

/** `GET /parcours/impression?niveau=` (F-58 L): PDF of the level list, header of the institution (invariant 9). */
export async function imprimerListeParcours(params: { annee: string; niveau: string; langue: 'fr' | 'en' }) {
  const { blob, name } = await api.download('/parcours/impression', { params });
  saveFile(blob, name ?? `parcours-${params.niveau.toLowerCase()}.pdf`);
}
