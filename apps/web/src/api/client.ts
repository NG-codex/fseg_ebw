import { ErreurApiSchema, type ErreurApi } from '@fseg/contrats';
import { APERCU } from '../apercu/apercu';
import i18n from '../i18n';

/** Prefix of every API route (GUIDE-DEVELOPPEMENT.md, conventions). */
export const API_PREFIX = '/api/v1';

/** Error returned by the API, or network failure (`code` = `RESEAU`). */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly champ?: string;
  readonly params?: Record<string, unknown>;
  readonly correlation?: string;

  constructor(status: number, body: ErreurApi) {
    super(body.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code;
    this.champ = body.champ;
    this.params = body.params;
    this.correlation = body.correlation;
  }
}

/** Subscribers notified when the session has expired (401): the layout sends the user back to sign-in. */
const unauthenticatedListeners = new Set<() => void>();
export function onUnauthenticated(listener: () => void) {
  unauthenticatedListeners.add(listener);
  return () => {
    unauthenticatedListeners.delete(listener);
  };
}

type Body = Record<string, unknown> | unknown[] | FormData | undefined;

export type RequestOptions = {
  /** Query parameters; empty or undefined values are skipped. */
  params?: Record<string, string | number | boolean | null | undefined>;
  signal?: AbortSignal;
};

function buildUrl(path: string, params?: RequestOptions['params']) {
  const url = new URL(`${API_PREFIX}${path}`, window.location.origin);
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  return `${url.pathname}${url.search}`;
}

async function send(method: string, path: string, body?: Body, options: RequestOptions = {}): Promise<Response> {
  // Screen preview: nothing is sent, nothing is saved.
  if (APERCU) throw new ApiError(0, { code: 'APERCU', message: i18n.t('apercu.aucunEnvoi') });
  const headers: Record<string, string> = {
    'Accept-Language': i18n.language === 'en' ? 'en' : 'fr',
    Accept: 'application/json',
  };
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let response: Response;
  try {
    // HttpOnly, SameSite=Strict session cookie (É-01): same origin, sent automatically.
    response = await fetch(buildUrl(path, options.params), {
      method,
      headers,
      body: payload,
      credentials: 'same-origin',
      signal: options.signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new ApiError(0, { code: 'RESEAU', message: i18n.t('erreurs.reseau') });
  }
  if (!response.ok) {
    let errorBody: ErreurApi = {
      code: 'ERREUR_INTERNE',
      message: i18n.t('erreurs.api.ERREUR_INTERNE', { correlation: response.headers.get('X-Correlation-Id') ?? '—' }),
    };
    try {
      const parsed = ErreurApiSchema.safeParse(await response.json());
      if (parsed.success) errorBody = parsed.data;
    } catch {
      // non-JSON body: keep the generic message above
    }
    if (response.status === 401 && !path.startsWith('/auth/')) unauthenticatedListeners.forEach((l) => l());
    throw new ApiError(response.status, errorBody);
  }
  return response;
}

async function json<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** JSON client of the API. Response types come from @fseg/contrats. */
export const api = {
  get: async <T>(path: string, options?: RequestOptions) => json<T>(await send('GET', path, undefined, options)),
  post: async <T>(path: string, body?: Body, options?: RequestOptions) =>
    json<T>(await send('POST', path, body, options)),
  put: async <T>(path: string, body?: Body, options?: RequestOptions) =>
    json<T>(await send('PUT', path, body, options)),
  patch: async <T>(path: string, body?: Body, options?: RequestOptions) =>
    json<T>(await send('PATCH', path, body, options)),
  delete: async <T>(path: string, body?: Body, options?: RequestOptions) =>
    json<T>(await send('DELETE', path, body, options)),
  /** Downloads a file (PDF, Excel) served by the API, with its file name. */
  download: async (path: string, options?: RequestOptions) => fichier(await send('GET', path, undefined, options)),
  /** Sends a JSON body and receives a file (image, PDF) built from it, such as a document preview. */
  postFile: async (path: string, body?: Body, options?: RequestOptions) =>
    fichier(await send('POST', path, body, options)),
};

async function fichier(response: Response) {
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const name = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)?.[1];
  return { blob: await response.blob(), name: name ? decodeURIComponent(name) : undefined };
}

/** Saves a downloaded file on the workstation. */
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** Message to display for any error: the API one (already translated), otherwise a generic message. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return (
      error.message || i18n.t(`erreurs.api.${error.code}`, { defaultValue: i18n.t('commun.notifications.erreur') })
    );
  }
  return i18n.t('commun.notifications.erreur');
}
