import type { ResultatsMatiere } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { formatNumber, formatPercent } from '../../i18n/formats';
import classes from './resultats.module.css';

type Statistique = ResultatsMatiere['statistiques'][number];

/** Four head counts of the displayed results (mockup V32), as served by the engine (RG-28). */
export function BandeauStatistiques({ statistiques }: { statistiques: Statistique | undefined }) {
  const { t } = useTranslation();
  const valeur = (n: number | undefined) => (n === undefined ? '—' : formatNumber(n));
  const taux = statistiques?.tauxReussite;
  const cartes = [
    { cle: 'inscrits', texte: valeur(statistiques?.inscrits), classe: '' },
    { cle: 'presents', texte: valeur(statistiques?.presents), classe: '' },
    { cle: 'valides', texte: valeur(statistiques?.valides), classe: classes.statValides },
    { cle: 'tauxReussite', texte: taux ? formatPercent(Number(taux), 1) : '—', classe: classes.statReussite },
  ];
  return (
    <section aria-label={t('e14.statistiques.aria')} className={classes.stats}>
      {cartes.map((c) => (
        <div key={c.cle} className={`${classes.stat} ${c.classe}`}>
          <span className={classes.statLibelle}>{t(`e14.statistiques.${c.cle}`)}</span>
          <span className={classes.statValeur}>{c.texte}</span>
        </div>
      ))}
    </section>
  );
}
