import type { SituationFinanciere } from '@fseg/contrats';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDate } from '../../i18n/formats';
import { nomComplet } from './libelles';
import classes from './PageInscriptions.module.css';

/** Identity card of the student (read only) and formation of the year (mockup V20, left). */
export function CarteIdentite({ situation }: { situation: SituationFinanciere }) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={`${classes.card} ${classes.identity}`}>
      <div className={classes.identityHead}>
        <div className={classes.avatar}>
          <Icon name="person" size={24} />
        </div>
        <div>
          <h2 id={titleId} className={`fseg-titre ${classes.nomEtudiant}`}>
            {nomComplet(situation)}
          </h2>
          <p className={`fseg-code ${classes.matricule}`}>{situation.matricule}</p>
        </div>
      </div>
      <dl className={classes.facts}>
        <div>
          <dt>{t('e07.identite.formation', { annee: situation.annee })}</dt>
          <dd>{situation.formation}</dd>
        </div>
        <div>
          <dt>{t('e07.identite.statut')}</dt>
          <dd>
            <StatusBadge tone="info">{t(`e07.statuts.${situation.statut}`)}</StatusBadge>
          </dd>
        </div>
        <div>
          <dt>{t('e07.identite.dateInscription')}</dt>
          <dd className={classes.nowrap}>{formatDate(situation.date)}</dd>
        </div>
      </dl>
    </section>
  );
}
