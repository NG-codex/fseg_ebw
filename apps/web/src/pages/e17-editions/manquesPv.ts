import type { ManquePv } from '@fseg/contrats';
import { ApiError } from '../../api/client';

/** What a refused PV is missing (409 `PV_INCOMPLET`, RG-63 and RG-64), or null for any other error. */
export function manquesPv(error: unknown): ManquePv[] | null {
  if (!(error instanceof ApiError) || error.code !== 'PV_INCOMPLET') return null;
  const manques = error.params?.manques;
  return Array.isArray(manques) ? (manques as ManquePv[]) : [];
}
