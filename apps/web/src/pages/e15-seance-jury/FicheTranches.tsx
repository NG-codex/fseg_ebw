import type { ResultatsMatiere } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { formatNumber, formatPercent } from '../../i18n/formats';
import { formatCredits } from '../e14-resultats/format';
import classes from './seance.module.css';

type Statistique = ResultatsMatiere['statistiques'][number];
type Tranche = Statistique['tranches'][number];

type Props = {
  /** Statistics of the matière (exam marks before deliberation) or of the UE (averages) shown, RG-28. */
  statistique: Statistique | undefined;
  titre: string;
  /** Text shown without statistics; by default, the session is not calculated for this choice. */
  vide?: string;
  /** A click on a band fills the bounds of the decision (only for an account that records decisions). */
  onChoisir?: (tranche: Tranche) => void;
};

/**
 * Deliberation sheet (RG-28): bands of 2 points (or of credits for the annual credit statistics) with head count,
 * percentage and cumulated values, as computed by the engine, and the current pass rate. The jury annotates it today by hand (« 08 ≤ x < 10 → 10/20 »).
 */
export function FicheTranches({ statistique, titre, vide, onChoisir }: Props) {
  const { t } = useTranslation();
  const tranches = [...(statistique?.tranches ?? [])].reverse();
  const taux = statistique?.tauxReussite;
  return (
    <section className={`fseg-carte ${classes.carte}`} aria-labelledby="e15-fiche">
      <h2 id="e15-fiche" className={classes.titreCarte}>
        {titre}
      </h2>
      <p className={classes.aide}>
        {t('e15.fiche.taux', { taux: taux ? formatPercent(Number(taux), 1) : '-' })}
        {onChoisir && tranches.length > 0 && ` ${t('e15.fiche.aide')}`}
      </p>
      {tranches.length === 0 ? (
        <p className={classes.aide}>{vide ?? t('e15.fiche.vide')}</p>
      ) : (
        <table className={classes.tranches}>
          <thead>
            <tr>
              <th scope="col">{t('e15.fiche.tranche')}</th>
              <th scope="col">{t('e15.fiche.effectif')}</th>
              <th scope="col">{t('e15.fiche.pourcentage')}</th>
              <th scope="col">{t('e15.fiche.cumul')}</th>
              <th scope="col">{t('e15.fiche.pourcentageCumule')}</th>
            </tr>
          </thead>
          <tbody>
            {tranches.map((x) => {
              const libelle = t(x.maxInclus ? 'e15.fiche.bandeFermee' : 'e15.fiche.bandeOuverte', {
                min: formatCredits(x.min),
                max: formatCredits(x.max),
              });
              return (
                <tr key={`${x.min}-${x.max}`} className={onChoisir ? classes.cliquable : undefined}>
                  <td>
                    {onChoisir ? (
                      <button
                        type="button"
                        className={classes.lienTranche}
                        aria-label={t('e15.fiche.choisir', { tranche: libelle })}
                        onClick={() => onChoisir(x)}
                      >
                        {libelle}
                      </button>
                    ) : (
                      libelle
                    )}
                  </td>
                  <td>{formatNumber(x.effectif)}</td>
                  <td>{formatPercent(Number(x.pourcentage), 1)}</td>
                  <td>{formatNumber(x.effectifCumule)}</td>
                  <td>{formatPercent(Number(x.pourcentageCumule), 1)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
