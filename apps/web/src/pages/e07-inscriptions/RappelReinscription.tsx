import { useTranslation } from 'react-i18next';
import { useRappelReinscription } from '../../api/inscriptions';
import { Banner } from '../../components/Banner';
import { formatAmount, formatNumber } from '../../i18n/formats';

/**
 * Reminder shown in the registration dialog before saving (8.9-a): last year's formation and status, credits of the
 * year as the last calculation gave them, jury decision, presence on a signed list of admitted students, and the
 * arrears. Nothing here blocks: the registry chooses the formation and the status (blocked students stay refused by
 * the server).
 */
export function RappelReinscription({ etudiantId }: { etudiantId: string }) {
  const { t } = useTranslation();
  const { data } = useRappelReinscription(etudiantId);
  if (!data) return null;
  const p = data.precedente;
  return (
    <>
      {p ? (
        <Banner tone="info" title={t('e07.inscription.rappel.titre', { annee: p.annee })}>
          <span>
            {t('e07.inscription.rappel.formation', { formation: p.formation, statut: t(`e07.statuts.${p.statut}`) })}
          </span>{' '}
          <span>
            {p.creditsAcquis === null
              ? t('e07.inscription.rappel.sansBilan')
              : t('e07.inscription.rappel.credits', {
                  acquis: formatNumber(p.creditsAcquis, Number.isInteger(p.creditsAcquis) ? 0 : 2),
                  total:
                    p.creditsTotal === null
                      ? '—'
                      : formatNumber(p.creditsTotal, Number.isInteger(p.creditsTotal) ? 0 : 2),
                })}
          </span>{' '}
          {p.decisionJury && <span>{t('e07.inscription.rappel.decisionJury')} </span>}
          <span>{t(p.listeAdmis ? 'e07.inscription.rappel.listeAdmis' : 'e07.inscription.rappel.horsListeAdmis')}</span>
        </Banner>
      ) : (
        <Banner tone="info">{t('e07.inscription.rappel.aucune')}</Banner>
      )}
      {data.arrieres > 0 && (
        <Banner tone="warning">{t('e07.inscription.arriere', { montant: formatAmount(data.arrieres) })}</Banner>
      )}
    </>
  );
}
