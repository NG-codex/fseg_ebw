import type { Paiement, SituationFinanciere } from '@fseg/contrats';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { formatAmount } from '../../i18n/formats';
import classes from './PageInscriptions.module.css';
import { TablePaiements } from './TablePaiements';

type Props = { situation: SituationFinanciere; onOpen: (paiement: Paiement) => void };

/**
 * Tab "Toutes les années" (É-07, RG-42): one row per inscription (year, formation, fees due, paid, balance), total of
 * arrears, then the receipts of each year.
 */
export function HistoriqueAnnees({ situation, onOpen }: Props) {
  const { t } = useTranslation();
  return (
    <>
      <table className={classes.table}>
        <thead>
          <tr>
            <th scope="col">{t('e07.historique.colonnes.annee')}</th>
            <th scope="col">{t('e07.historique.colonnes.formation')}</th>
            <th scope="col" className={classes.right}>
              {t('e07.historique.colonnes.droitsDus')}
            </th>
            <th scope="col" className={classes.right}>
              {t('e07.historique.colonnes.paye')}
            </th>
            <th scope="col" className={classes.right}>
              {t('e07.historique.colonnes.solde')}
            </th>
          </tr>
        </thead>
        <tbody>
          {situation.historique.map((a) => (
            <tr key={a.inscriptionId}>
              <td className={classes.label}>{a.annee}</td>
              <td>{a.formation}</td>
              <td className={`${classes.right} ${classes.nowrap}`}>{formatAmount(a.droitsDus)}</td>
              <td className={`${classes.right} ${classes.nowrap}`}>{formatAmount(a.paye)}</td>
              <td className={`${classes.right} ${classes.nowrap} ${a.solde > 0 ? classes.debt : ''}`}>
                {formatAmount(a.solde)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={classes.foot}>
        {t('e07.historique.totalArrieres', { montant: formatAmount(situation.arrieres) })}
      </div>
      {situation.historique.map((a) => (
        <Fragment key={a.inscriptionId}>
          <div className={classes.yearTitle}>{t('e07.historique.recusAnnee', { annee: a.annee })}</div>
          {situation.paiements.some((p) => p.inscriptionId === a.inscriptionId) ? (
            <TablePaiements
              paiements={situation.paiements.filter((p) => p.inscriptionId === a.inscriptionId)}
              onOpen={onOpen}
            />
          ) : (
            <div className={classes.foot}>
              <span className={classes.hint}>{t('e07.historique.aucunRecu')}</span>
            </div>
          )}
        </Fragment>
      ))}
    </>
  );
}
