import type { TableauDeBord } from '@fseg/contrats';
import { Progress } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { formatNumber, formatPercent } from '../../i18n/formats';
import classes from './TableauDeBord.module.css';

type Indicateurs = NonNullable<TableauDeBord['indicateurs']>;

/** Share of the enrolled students, as a whole percentage (head counts, not marks). */
const part = (nombre: number, total: number) => (total > 0 ? Math.round((nombre * 100) / total) : 0);

/**
 * Payments (É-02, key figures, right F-47 L): students enrolled, then for each semester those who paid (or are
 * under a moratorium) as a bar; the number of students who have not paid semester 1 below.
 */
export function CartePaiements({ indicateurs }: { indicateurs: Indicateurs }) {
  const { t } = useTranslation();
  const { inscrits } = indicateurs;
  const semestres = [
    { numero: 1, payants: indicateurs.payantsS1, libelle: t('e02.indicateurs.payantsS1') },
    { numero: 2, payants: indicateurs.payantsS2, libelle: t('e02.indicateurs.payantsS2') },
  ];
  const restants = inscrits - indicateurs.payantsS1;
  return (
    <section aria-labelledby="e02-paiements" className={classes.colonne}>
      <h2 id="e02-paiements" className={`fseg-titre ${classes.titreSection}`}>
        {t('e02.paiements.titre')}
      </h2>
      <div className={`${classes.carte} ${classes.paiements}`}>
        <p className={classes.inscrits}>
          <strong className="fseg-titre">{formatNumber(inscrits)}</strong>
          {t('e02.paiements.inscrits', { count: inscrits })}
        </p>
        {semestres.map((s) => (
          <div key={s.numero}>
            <div className={classes.semestre}>
              <strong>{t('e02.sessions.semestre', { numero: s.numero })}</strong>
              <span>
                {t('e02.paiements.payants', {
                  nombre: formatNumber(s.payants),
                  pourcentage: formatPercent(part(s.payants, inscrits)),
                })}
              </span>
            </div>
            <Progress value={part(s.payants, inscrits)} color="forest.5" size="md" radius="xl" aria-label={s.libelle} />
          </div>
        ))}
        {restants > 0 && (
          <p className={classes.restants}>
            <Icon name="info" size={18} />
            {t('e02.paiements.restants', { count: restants })}
          </p>
        )}
      </div>
    </section>
  );
}
