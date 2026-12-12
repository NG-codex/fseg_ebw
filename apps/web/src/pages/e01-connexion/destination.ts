import type { Moi } from '@fseg/contrats';

/** Accepts only an internal address of the application as the "retour" target (no open redirect). */
export function retourValide(retour: string | null | undefined): string | null {
  if (!retour || !retour.startsWith('/') || retour.startsWith('//')) return null;
  if (retour.startsWith('/connexion') || retour.startsWith('/mot-de-passe')) return null;
  return retour;
}

/**
 * Where a signed-in account goes (É-01): the mandatory password change first (criterion 4), then the page asked
 * before signing in, otherwise the dashboard (É-02). The steering dashboard of F-70 (É-26) is not in phase 1.
 */
export function destinationApresConnexion(moi: Moi, retour: string | null | undefined): string {
  const cible = retourValide(retour);
  if (moi.doitChangerMotDePasse) return cible ? `/mot-de-passe?retour=${encodeURIComponent(cible)}` : '/mot-de-passe';
  return cible ?? '/';
}
