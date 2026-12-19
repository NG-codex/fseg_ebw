import { useEffect } from 'react';

/** Unsaved input currently on screen: entry grids (`GardeSortie`) and changed forms (`FenetreFormulaire`). */
const enCours = new Set<symbol>();

/** Declares unsaved input while `actif` is true (cleared when the component goes away). */
export function useSaisieEnCours(actif: boolean) {
  useEffect(() => {
    if (!actif) return;
    const jeton = Symbol('saisie');
    enCours.add(jeton);
    return () => {
      enCours.delete(jeton);
    };
  }, [actif]);
}

/** True while some input on screen is not saved (an expired session then says it was lost). */
export function saisieEnCours() {
  return enCours.size > 0;
}

/**
 * Navigation state of the redirection to sign-in after an expired session (401): the leave guards let it through,
 * since nothing can be saved any more without signing in again (no request is replayed).
 */
export const ETAT_SESSION_EXPIREE = { sessionExpiree: true } as const;

export function estSessionExpiree(state: unknown) {
  return typeof state === 'object' && state !== null && (state as { sessionExpiree?: unknown }).sessionExpiree === true;
}
