import type { EtatSession } from '@fseg/contrats';
import type { TFunction } from 'i18next';

/** States in which a final document may be issued (É-17, « Règles d'édition »). */
const ETATS_DEFINITIF: readonly EtatSession[] = ['DELIBEREE', 'PUBLIEE', 'VERROUILLEE'];

/**
 * Why the « Édition définitive » box is disabled for the chosen session (rule 1: shown disabled with its reason;
 * criterion 4: refused on a CALCULEE session). Null when allowed or when no session is chosen (the server decides).
 */
export function raisonDefinitifImpossible(t: TFunction, etat: EtatSession | undefined): string | null {
  if (!etat || ETATS_DEFINITIF.includes(etat)) return null;
  return t('e17.definitif.etatSession', { etat: t(`etatsSession.${etat}`) });
}
