import type { LotImportVue, TypeImportDisponible } from '@fseg/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { api, saveFile } from './client';

export type StatutImport = LotImportVue['statut'];

/** TanStack Query keys of the « imports » module (É-05). */
export const importsKeys = {
  all: ['imports'] as const,
  liste: (params: RechercheLots) => ['imports', 'liste', params] as const,
  lot: (id: string | null | undefined) => ['imports', id ?? null] as const,
};

export type RechercheLots = { type?: TypeImportDisponible; statut?: StatutImport };

/**
 * `GET /imports?type=&statut=`: batches of the types the account may read, latest first (no paging on the server).
 */
export function useLotsImport(params: RechercheLots) {
  return useQuery({
    queryKey: importsKeys.liste(params),
    queryFn: () => api.get<LotImportVue[]>('/imports', { params }),
    enabled: actif(),
  });
}

/** `GET /imports/{id}`: batch and its analysis (reopened from the address `?lot=`). */
export function useLotImport(id: string | null | undefined) {
  return useQuery({
    queryKey: importsKeys.lot(id),
    queryFn: () => api.get<LotImportVue>(`/imports/${id}`),
    enabled: actif(!!id),
  });
}

export type DepotFichier = { type: TypeImportDisponible; fichier: File; anneeId?: string; matiereId?: string };

/** `POST /imports` (multipart): uploads the file and gets the analysis, without any write (statut ANALYSE). */
export function useDeposerImport() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ type, fichier, anneeId, matiereId }: DepotFichier) => {
      const form = new FormData();
      form.append('type', type);
      if (anneeId) form.append('annee', anneeId);
      if (matiereId) form.append('matiere', matiereId);
      form.append('fichier', fichier, fichier.name);
      return api.post<LotImportVue>('/imports', form);
    },
    onSuccess: (lot) => {
      client.setQueryData(importsKeys.lot(lot.id), lot);
      return client.invalidateQueries({ queryKey: importsKeys.all, exact: false, refetchType: 'none' });
    },
  });
}

/**
 * `POST /imports/{id}/correspondance`: new mapping (index of the file column → expected field; a column left out
 * is ignored), analysed again.
 */
export function useCorrespondanceImport(id: string | null | undefined) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (correspondance: Record<string, string>) =>
      api.post<LotImportVue>(`/imports/${id}/correspondance`, { correspondance }),
    onSuccess: (lot) => client.setQueryData(importsKeys.lot(lot.id), lot),
  });
}

/** `POST /imports/{id}/executer`: writes the accepted lines in one transaction (statut VALIDE). */
export function useExecuterImport(id: string | null | undefined) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<LotImportVue>(`/imports/${id}/executer`),
    onSuccess: (lot) => {
      client.setQueryData(importsKeys.lot(lot.id), lot);
      return client.invalidateQueries({ queryKey: importsKeys.all });
    },
  });
}

/** `POST /imports/{id}/abandonner`: the batch is abandoned (statut ABANDONNE); nothing was written. */
export function useAbandonnerImport() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<LotImportVue>(`/imports/${id}/abandonner`),
    onSuccess: () => client.invalidateQueries({ queryKey: importsKeys.all }),
  });
}

/** `GET /imports/modeles/{type}?matiere=`: Excel template of a type (NOTES_TD: pre-filled for the course). */
export async function telechargerModele(type: TypeImportDisponible, matiereId?: string) {
  const { blob, name } = await api.download(`/imports/modeles/${type}`, { params: { matiere: matiereId } });
  saveFile(blob, name ?? `modele-${type.toLowerCase()}.xlsx`);
}

/** `GET /imports/{id}/rejets.xlsx`: Excel of the rejected lines with their motifs. */
export async function telechargerRejets(lot: Pick<LotImportVue, 'id' | 'nomFichier'>) {
  const { blob, name } = await api.download(`/imports/${lot.id}/rejets.xlsx`);
  saveFile(blob, name ?? `rejets-${lot.nomFichier.replace(/\.[^.]+$/, '')}.xlsx`);
}

/** Step of the import wizard reached by a batch: 1 upload, 2 mapping to complete, 3 ready to import, 4 done. */
export function etapeImport(lot: LotImportVue | undefined): 1 | 2 | 3 | 4 {
  if (!lot || lot.statut === 'ABANDONNE') return 1;
  if (lot.statut === 'VALIDE') return 4;
  return lot.manquants.length > 0 ? 2 : 3;
}
