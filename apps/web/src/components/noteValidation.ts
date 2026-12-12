import { NoteSurVingtSchema } from '@fseg/contrats';
import i18n from '../i18n';

/**
 * Validates a typed mark with the shared `NoteSurVingtSchema` (0 to 20, 2 decimals, comma or point). Empty is allowed
 * (no mark yet). Returns the translated message or null.
 */
export function validateNote(value: string): string | null {
  if (value.trim() === '') return null;
  const result = NoteSurVingtSchema.safeParse(value);
  return result.success ? null : i18n.t(result.error.issues[0]?.message ?? 'erreurs.champ.noteFormat');
}

/** Typed mark normalised for the API ("14,5" → "14.5"); empty stays empty. */
export function normalizeNote(value: string): string {
  return value.trim().replace(',', '.');
}
