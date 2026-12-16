import { useTranslation } from 'react-i18next';
import { formatMoisCourt } from '../i18n/formats';
import { moisDeLAnnee, positionDuJour } from './calendrierAnnee';
import classes from './FilAnnee.module.css';

type Props = {
  /** Label of the year ("2026-2027"), read out with the calendar. */
  annee: string;
  dateDebut: string;
  dateFin: string;
  /** `sombre`: on the forest green of the sign-in screen; `clair`: on a white card. */
  variante: 'sombre' | 'clair';
  /** Today (tests); the clock of the workstation otherwise. */
  aujourdhui?: Date;
};

/**
 * Thread of the academic year (É-01 and É-02): one notch per month, the part already gone in gold, and today. The
 * dates come from the year settings (F-01); without them, the thread is not shown.
 */
export function FilAnnee({ annee, dateDebut, dateFin, variante, aujourdhui }: Props) {
  const { t } = useTranslation();
  const debut = new Date(dateDebut);
  const fin = new Date(dateFin);
  if (Number.isNaN(debut.getTime()) || Number.isNaN(fin.getTime()) || fin <= debut) return null;
  const mois = moisDeLAnnee(debut, fin);
  const jour = aujourdhui ?? new Date();
  const position = positionDuJour(mois, jour);
  const fait = position ?? (jour > fin ? 1 : 0);
  return (
    <div
      className={`${classes.fil} ${classes[variante]}`}
      role="img"
      aria-label={t('gabarit.calendrierAnnee', { annee })}
    >
      <div className={classes.rail}>
        <span className={classes.fait} style={{ width: `${fait * 100}%` }} />
        {position !== null && (
          <>
            <span className={classes.jour} style={{ left: `${position * 100}%` }} />
            <span className={classes.aujourdhui} style={{ left: `${position * 100}%` }}>
              {t('gabarit.aujourdhui')}
            </span>
          </>
        )}
      </div>
      <ol className={classes.mois} style={{ gridTemplateColumns: `repeat(${mois.length}, 1fr)` }}>
        {mois.map((m) => (
          <li key={m.toISOString()}>{formatMoisCourt(m)}</li>
        ))}
      </ol>
    </div>
  );
}
