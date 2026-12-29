import type { Query } from '@tanstack/react-query';
import { ApiError } from '../api/client';

/** Queries of the application frame (account, year, header, bell, logo): they say nothing about the page. */
const CADRE = new Set(['moi', 'annees', 'tableau-de-bord', 'notifications', 'etablissement']);

/**
 * What the page holds: requests refused (403) since `depuis`, requests answered, requests still under way. Only the
 * requests the page uses count (they have an observer); the frame queries are left aside.
 */
export function bilanRequetes(
  requetes: readonly Query[],
  depuis: number,
): { refusees: number; reussies: number; enCours: number } {
  let refusees = 0;
  let reussies = 0;
  let enCours = 0;
  for (const q of requetes) {
    if (CADRE.has(String(q.queryKey[0])) || q.getObserversCount() === 0) continue;
    const { status, error, errorUpdatedAt, fetchStatus } = q.state;
    if (fetchStatus === 'fetching') enCours += 1;
    else if (status === 'success') reussies += 1;
    else if (status === 'error' && errorUpdatedAt >= depuis && error instanceof ApiError && error.status === 403)
      refusees += 1;
  }
  return { refusees, reussies, enCours };
}

/** Every request of the page settled, at least one refused by the server and none answered. */
export function pageRefusee(bilan: { refusees: number; reussies: number; enCours: number }): boolean {
  return bilan.enCours === 0 && bilan.refusees > 0 && bilan.reussies === 0;
}
