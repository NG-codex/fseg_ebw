import { useMediaQuery } from '@mantine/hooks';
import { useState } from 'react';

/** Width of the side menu: the green panel of the sign-in screen, folded. */
export const LARGEUR_MENU = 248;
/** Width of the folded menu: icons only. */
export const LARGEUR_MENU_REPLIE = 72;
/** Below 1280 px of window width, the menu folds to its icons (the user may unfold it again). */
export const ECRAN_ETROIT = '(max-width: 1279.98px)';
/** Choice of the user on a narrow window, kept on the workstation. */
export const CLE_MENU_REPLIE = 'fseg.menuReplie';

function lirePreference() {
  try {
    return localStorage.getItem(CLE_MENU_REPLIE) !== '0';
  } catch {
    return true;
  }
}

/**
 * Folding of the side menu: unchanged on a wide window; below 1280 px, folded by default, and the user's choice
 * (folded or unfolded) is remembered on the workstation.
 */
export function useMenuReplie() {
  const etroit = useMediaQuery(ECRAN_ETROIT, false, { getInitialValueInEffect: false });
  const [prefere, setPrefere] = useState(lirePreference);
  const basculer = () => {
    const suivant = !prefere;
    setPrefere(suivant);
    try {
      localStorage.setItem(CLE_MENU_REPLIE, suivant ? '1' : '0');
    } catch {
      // storage refused (private window): the choice lasts until the page is reloaded
    }
  };
  return { etroit, replie: etroit && prefere, basculer };
}
