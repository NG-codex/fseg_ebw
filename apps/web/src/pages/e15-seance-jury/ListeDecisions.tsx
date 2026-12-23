import type { DecisionJuryVue } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../components/EmptyState';
import { formatDate } from '../../i18n/formats';
import classes from './seance.module.css';
import { useBande } from './useBande';

/**
 * Decisions already taken in the session, in their order of application (RG-13): scope and reference, band and
 * attribution, date of the jury, motif and author. A cancelled decision stays listed, struck through.
 */
export function ListeDecisions({ decisions, loading }: { decisions: DecisionJuryVue[]; loading: boolean }) {
  const { t } = useTranslation();
  const bande = useBande();
  return (
    <section className={`fseg-carte ${classes.carte}`} aria-labelledby="e15-decisions">
      <h2 id="e15-decisions" className={classes.titreCarte}>
        {t('e15.decisions.titre')}
      </h2>
      {!loading && decisions.length === 0 ? (
        <EmptyState icon="gavel" title={t('e15.decisions.vide')} text={t('e15.decisions.videTexte')} />
      ) : (
        <ol className={classes.decisions} aria-busy={loading}>
          {decisions.map((d) => (
            <li key={d.id} className={d.statut === 'ANNULEE' ? classes.annulee : undefined}>
              <div className={classes.decisionTete}>
                <span className={classes.ordre}>{t('e15.decisions.ordre', { ordre: d.ordre })}</span>
                <strong>
                  {t(`e15.portees.${d.portee}`)}
                  {d.reference && ` · ${d.reference.code} - ${d.reference.intitule}`}
                </strong>
              </div>
              <div className={classes.bande}>{bande(d)}</div>
              <div className={classes.decisionDetail}>
                {t('e15.decisions.detail', { date: formatDate(d.dateJury), auteur: d.auteur ?? '-' })}
                {d.statut === 'ANNULEE' && ` · ${t('e15.decisions.annulee')}`}
              </div>
              <div className={classes.motif}>{t('e15.decisions.motif', { motif: d.motif })}</div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
