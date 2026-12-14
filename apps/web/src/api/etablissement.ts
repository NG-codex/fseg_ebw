import type {
  Apercu,
  EntetePublic,
  EtablissementSaisieSchema,
  EtablissementVersion,
  LogoDepose,
  TypeDocument,
} from '@fseg/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import { actif } from '../apercu/apercu';
import { API_PREFIX, api } from './client';

/** Body of `POST /etablissement/versions` (and of a PATCH, with the version read). */
export type SaisieEtablissement = z.input<typeof EtablissementSaisieSchema>;

/** TanStack Query keys of the institution settings (É-01, É-21). */
export const etablissementKeys = {
  all: ['etablissement'] as const,
  entetePublic: ['etablissement', 'entete-public'] as const,
  versions: ['etablissement', 'versions'] as const,
};

/**
 * `GET /etablissement/entete-public` (no sign-in): names, acronyms and logo addresses of the version in force,
 * for the sign-in screen and the side menu. 404 until a version is in force: the screens then show the
 * default texts.
 */
export function useEntetePublic() {
  return useQuery({
    queryKey: etablissementKeys.entetePublic,
    queryFn: () => api.get<EntetePublic>('/etablissement/entete-public'),
    enabled: actif(),
    staleTime: 30 * 60_000,
    retry: false,
  });
}

/** Address of a logo deposited by `POST /etablissement/logos`, served without sign-in by the API. */
export function logoUrl(fichier: string | null | undefined): string | null {
  return fichier ? `${API_PREFIX}/etablissement/logos/${encodeURIComponent(fichier)}` : null;
}

/** `GET /etablissement/versions` (F-57 L): every version, most recent first (history, draft, version in force). */
export function useVersionsEtablissement() {
  return useQuery({
    queryKey: etablissementKeys.versions,
    queryFn: () => api.get<EtablissementVersion[]>('/etablissement/versions'),
    enabled: actif(),
  });
}

function useInvalidateEtablissement() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: etablissementKeys.all });
}

/**
 * Saves the draft (F-57 E): `POST /etablissement/versions` creates it, `PATCH /etablissement/versions/{id}` replaces
 * the content of a draft not yet submitted, with the version read (invariant 10).
 */
export function useEnregistrerBrouillon() {
  const invalidate = useInvalidateEtablissement();
  return useMutation({
    mutationFn: ({ brouillon, contenu }: { brouillon: EtablissementVersion | null; contenu: SaisieEtablissement }) =>
      brouillon
        ? api.patch<EtablissementVersion>(`/etablissement/versions/${brouillon.id}`, {
            ...contenu,
            version: brouillon.version,
          })
        : api.post<EtablissementVersion>('/etablissement/versions', contenu),
    onSuccess: invalidate,
  });
}

/** `POST /etablissement/versions/{id}/soumettre` (F-57 E): the draft awaits validation by RF. */
export function useSoumettreVersion() {
  const invalidate = useInvalidateEtablissement();
  return useMutation({
    mutationFn: ({ id, version }: { id: string; version: number }) =>
      api.post<EtablissementVersion>(`/etablissement/versions/${id}/soumettre`, { version }),
    onSuccess: invalidate,
  });
}

/** `POST /etablissement/versions/{id}/valider` (F-57 V): becomes the version in force at its effective date. */
export function useValiderVersion() {
  const invalidate = useInvalidateEtablissement();
  return useMutation({
    mutationFn: ({ id, version }: { id: string; version: number }) =>
      api.post<EtablissementVersion>(`/etablissement/versions/${id}/valider`, { version }),
    onSuccess: invalidate,
  });
}

/** `POST /etablissement/logos` (F-57 E, multipart `fichier`): format and size checked by the server. */
export function useDeposerLogo() {
  return useMutation({
    mutationFn: (fichier: File) => {
      const body = new FormData();
      body.append('fichier', fichier);
      return api.post<LogoDepose>('/etablissement/logos', body);
    },
  });
}

/** Body of the two preview routes: the draft being entered and the document type chosen. */
export type RequeteApercu = { typeDocument: TypeDocument; contenu: SaisieEtablissement };

/**
 * `POST /etablissement/apercu` (F-57 L, no write): the data the server will print for this type, from the draft
 * being entered (header, signatories, footer with its mention and its automatic elements).
 */
export function useApercuDonnees() {
  return useMutation({
    mutationFn: (r: RequeteApercu) => api.post<Apercu>('/etablissement/apercu', r),
  });
}

/**
 * `POST /etablissement/apercu/rendu?format=png|pdf` (F-57 L): sample page rendered by the edition engine with the
 * draft being entered, as a PNG image of the first page or an A4 PDF, watermarked « APERÇU ».
 */
export function useApercuRendu() {
  return useMutation({
    mutationFn: ({ format, ...r }: RequeteApercu & { format: 'png' | 'pdf' }) =>
      api.postFile('/etablissement/apercu/rendu', r, { params: { format } }),
  });
}
