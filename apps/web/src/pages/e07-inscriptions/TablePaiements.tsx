import type { Paiement } from '@fseg/contrats';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StatusBadge, type Tone } from '../../components/StatusBadge';
import { formatAmount, formatDate } from '../../i18n/formats';
import { etatPaiement, libelleTranche, type EtatPaiement } from './libelles';
import classes from './PageInscriptions.module.css';

const TONS: Record<EtatPaiement, Tone> = { VALIDE: 'success', ANNULATION_DEMANDEE: 'warning', ANNULE: 'danger' };

type Props = {
  paiements: Paiement[];
  /** Opens the receipt in its modal (rule 9). */
  onOpen: (paiement: Paiement) => void;
  /** Receipt just saved, highlighted for 3 seconds (rule 9). */
  highlightedId?: string | null;
};

/**
 * Receipts of a year (mockup V20): tranche or nature, amount, date, receipt number, bank, status. A cancelled payment
 * stays visible, struck through, with its motif (É-07 criterion 3); nothing here deletes a payment (invariant 1).
 */
export function TablePaiements({ paiements, onOpen, highlightedId }: Props) {
  const { t } = useTranslation();
  const [highlighted, setHighlighted] = useState<string | null>(null);
  useEffect(() => {
    if (!highlightedId) return;
    setHighlighted(highlightedId);
    const timer = setTimeout(() => setHighlighted(null), 3000);
    return () => clearTimeout(timer);
  }, [highlightedId]);

  return (
    <table className={`${classes.table} ${classes.clickable}`}>
      <thead>
        <tr>
          <th scope="col">{t('e07.recus.colonnes.tranche')}</th>
          <th scope="col" className={classes.right}>
            {t('e07.recus.colonnes.montant')}
          </th>
          <th scope="col">{t('e07.recus.colonnes.date')}</th>
          <th scope="col">{t('e07.recus.colonnes.numero')}</th>
          <th scope="col">{t('e07.recus.colonnes.banque')}</th>
          <th scope="col">{t('e07.recus.colonnes.statut')}</th>
        </tr>
      </thead>
      <tbody>
        {paiements.map((p) => {
          const etat = etatPaiement(p);
          const annule = etat === 'ANNULE';
          return (
            <tr
              key={p.id}
              className={[annule ? classes.cancelled : '', p.id === highlighted ? classes.highlighted : ''].join(' ')}
              tabIndex={0}
              onClick={() => onOpen(p)}
              onKeyDown={(e) => e.key === 'Enter' && onOpen(p)}
            >
              <td className={classes.label}>{libelleTranche(t, p)}</td>
              <td className={`${classes.right} ${classes.nowrap} ${annule ? classes.struck : classes.strong}`}>
                {formatAmount(p.montant)}
              </td>
              <td className={classes.nowrap}>{formatDate(p.datePaiement)}</td>
              <td>
                <span className={`fseg-code ${classes.receiptNumber}`}>{p.numeroRecu}</span>
              </td>
              <td>{p.banque}</td>
              <td>
                <span className={classes.statusCell}>
                  <StatusBadge tone={TONS[etat]}>{t(`e07.recus.etats.${etat}`)}</StatusBadge>
                  {p.motifAnnulation && etat !== 'VALIDE' && (
                    <span className={classes.cancelMotif} title={p.motifAnnulation}>
                      {t('e07.recus.motifAnnulation', { motif: p.motifAnnulation })}
                    </span>
                  )}
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
