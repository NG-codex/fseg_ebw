import { useTranslation } from 'react-i18next';
import { formatDate } from '../../i18n/formats';
import type { Raison } from './sessionRules';

/** Translates the reason of a disabled action; state codes and dates are shown in the user's language. */
export function useRaison() {
  const { t } = useTranslation();
  return (raison: Raison): string | null => {
    if (!raison) return null;
    const p = raison.params ?? {};
    return t(raison.cle, {
      ...p,
      requis: p.requis ? t(`etatsSession.${p.requis}`) : undefined,
      actuel: p.actuel ? t(`etatsSession.${p.actuel}`) : undefined,
      date: p.date ? formatDate(p.date) : undefined,
    });
  };
}
