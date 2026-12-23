import type { DecisionJuryVue } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { formatNote } from '../../i18n/formats';
import { formatCredits } from '../e14-resultats/format';

/** « [9,50 ; 10,00[ → 10,00 » (marks) or « [45 ; 50[ → 60 crédits » (annual credits); upper bound excluded (RG-13). */
export function useBande() {
  const { t } = useTranslation();
  return (
    d: Pick<DecisionJuryVue, 'portee' | 'borneInferieure' | 'borneSuperieure' | 'noteAttribuee' | 'creditsAttribues'>,
  ) =>
    d.portee === 'CREDITS_ANNUELS'
      ? t('e15.decisions.bandeCredits', {
          inf: formatCredits(d.borneInferieure),
          sup: formatCredits(d.borneSuperieure),
          valeur: d.creditsAttribues ?? '-',
        })
      : t('e15.decisions.bandeNote', {
          inf: formatNote(d.borneInferieure) || '-',
          sup: formatNote(d.borneSuperieure) || '-',
          valeur: formatNote(d.noteAttribuee) || '-',
        });
}
