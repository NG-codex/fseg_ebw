import { z } from 'zod';

/** Empty form value: nothing typed, nothing chosen (no value, empty list), or a date field left blank. */
function estVide(valeur: unknown): boolean {
  return (
    valeur === undefined ||
    valeur === null ||
    valeur === '' ||
    (typeof valeur === 'string' && valeur.trim() === '') ||
    (Array.isArray(valeur) && valeur.length === 0) ||
    (valeur instanceof Date && Number.isNaN(valeur.getTime()))
  );
}

/**
 * Message of a Zod check whose schema gives none: a translation key of the catalogues, never the default English
 * sentence of Zod (« Invalid input: expected number, received undefined », test report 6.4-a and 8.8-a). The messages
 * written in the schemas of @fseg/contrats are already keys and keep precedence.
 */
export function messageZodParDefaut(issue: { code: string; input?: unknown }): string {
  if (estVide(issue.input)) return 'erreurs.champ.obligatoire';
  return 'erreurs.champ.invalide';
}

/** True for a message given by `messageZodParDefaut` (no message in the schema): a screen may prefer its own text. */
export function estMessageZodParDefaut(message: string): boolean {
  return message === 'erreurs.champ.obligatoire' || message === 'erreurs.champ.invalide';
}

/** Installs the default messages for every schema validated in the browser (forms of every screen). */
export function installerMessagesZod(): void {
  z.config({ customError: (issue) => messageZodParDefaut(issue) });
}
