import type { CorrectionRequete } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { formatDate, formatNote } from '../../i18n/formats';
import classes from './Requetes.module.css';

/**
 * Correction made by an upheld request with a mark (É-16, RG-15): previous and new exam mark (the previous version is
 * kept), reference of the recalculation of the session, and the documents printed before the correction that carry
 * the old mark (to reprint from É-17; they stay archived as they are, nothing is reprinted automatically).
 */
export function BlocCorrection({ correction }: { correction: CorrectionRequete }) {
  const { t } = useTranslation();
  const ancienne = correction.ancienneNote
    ? t('e16.detail.noteSur20', { note: formatNote(correction.ancienneNote) })
    : t('e16.detail.correction.absent');
  return (
    <section className={classes.bloc} aria-labelledby="e16-correction">
      <h3 id="e16-correction" className={classes.blocTitre}>
        {t('e16.detail.correction.titre')}
      </h3>
      <dl className={classes.grille}>
        <dt>{t('e16.detail.correction.ancienne')}</dt>
        <dd>{ancienne}</dd>
        <dt>{t('e16.detail.correction.nouvelle')}</dt>
        <dd>
          {t('e16.detail.correction.version', {
            note: formatNote(correction.nouvelleNote),
            version: correction.versionNote,
          })}
        </dd>
        <dt>{t('e16.detail.correction.calcul')}</dt>
        <dd>{correction.calcul ?? '-'}</dd>
      </dl>
      <h4 className={classes.blocTitre}>{t('e16.detail.correction.documents')}</h4>
      {correction.documentsAReediter.length === 0 ? (
        <p className={classes.aide}>{t('e16.detail.correction.aucunDocument')}</p>
      ) : (
        <>
          <p className={classes.aide}>{t('e16.detail.correction.documentsAide')}</p>
          <ul className={classes.historique}>
            {correction.documentsAReediter.map((d) => (
              <li key={d.id}>
                {t('e16.detail.correction.document', {
                  type: t(`editions.typesDocument.${d.type}`, { defaultValue: d.type }),
                  date: formatDate(d.editeLe),
                })}
                {' - '}
                {d.definitif
                  ? t('e16.detail.correction.definitif', { reference: d.reference ?? '' })
                  : t('e16.detail.correction.provisoire')}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
