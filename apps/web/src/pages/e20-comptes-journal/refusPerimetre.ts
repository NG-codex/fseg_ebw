import { ApiError } from '../../api/client';

/**
 * Refusal of `POST /audit/verification` to a reader whose F-55 is limited to a scope (journal of the examinations
 * only): the server asks for the whole journal (`params.perimetre = 'complet'`). `GET /moi` does not give the scope
 * of each function, so the button stays and this refusal is explained instead of the generic one.
 */
export function refusPerimetre(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'DROIT_INSUFFISANT' && error.params?.perimetre === 'complet';
}
