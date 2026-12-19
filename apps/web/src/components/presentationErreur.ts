import type { CategorieErreur } from '@fseg/contrats';
import { ApiError, errorCategory, errorMessage, isNetworkError, isRetryable } from '../api/client';

/** How an error is presented around the server message (which is always shown, already translated). */
export type PresentationErreur = {
  categorie: CategorieErreur;
  /** Material Symbols Outlined name. */
  icone: string;
  /** Translation key of the short title. */
  cleTitre: string;
  /** Translation key of the sentence saying what to do, when there is one to say. */
  cleConseil?: string;
  /** Reference to give to the administrator (technical error), when the message does not already carry it. */
  reference?: string;
};

const ICONES: Record<CategorieErreur, string> = {
  validation: 'error',
  authentification: 'lock_clock',
  autorisation: 'lock',
  introuvable: 'search_off',
  conflit: 'sync_problem',
  regle_metier: 'block',
  technique: 'error',
};

/**
 * Title, icon, advice and reference of an error, from its category (set by the API). A retryable error gets the
 * advice to try again later only when the screen offers no "Try again" button; the others say what to do.
 */
export function presentationErreur(error: unknown, { avecReessai = false } = {}): PresentationErreur {
  const categorie = errorCategory(error);
  const reseau = isNetworkError(error);
  const reessayable = isRetryable(error);
  const message = errorMessage(error);
  const correlation = error instanceof ApiError ? error.correlation : undefined;
  let cleConseil: string | undefined;
  if (reessayable) cleConseil = avecReessai || reseau ? undefined : 'commun.etatErreur.reessayerPlusTard';
  else if (categorie !== 'autorisation') cleConseil = `commun.etatErreur.conseils.${categorie}`;
  return {
    categorie,
    icone: reseau ? 'wifi_off' : ICONES[categorie],
    cleTitre: reseau
      ? 'commun.etatErreur.titres.reseau'
      : categorie === 'autorisation'
        ? 'commun.erreurAcces.titre'
        : `commun.etatErreur.titres.${categorie}`,
    cleConseil,
    reference: categorie === 'technique' && correlation && !message.includes(correlation) ? correlation : undefined,
  };
}
