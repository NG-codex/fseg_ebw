import type { Moi } from '@fseg/contrats';

/** Level of a right: L read, E execute, V validate (docs/habilitations.yaml). */
export type NiveauDroit = Moi['droits'][string][number];

/** Rights of the signed-in account, per function F-xx (returned by `GET /moi`, from docs/habilitations.yaml). */
export type Droits = Moi['droits'];

/**
 * True if the account holds the function at the requested level. As in the server guard, E or V include L;
 * E and V stay distinct (executing is not approving). No profile code is ever tested (invariant 11).
 */
export function hasRight(droits: Droits | undefined, fonction: string, niveau: NiveauDroit = 'L'): boolean {
  const granted = droits?.[fonction];
  if (!granted || granted.length === 0) return false;
  if (niveau === 'L') return true;
  return granted.includes(niveau);
}

/** True if the account holds at least one right on one of the functions (menu entry, route guard). */
export function hasAnyRight(droits: Droits | undefined, fonctions: readonly string[]): boolean {
  return fonctions.some((f) => hasRight(droits, f));
}
