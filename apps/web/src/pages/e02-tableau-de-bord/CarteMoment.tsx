import type { SessionTableau } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { BadgeEtatSession } from '../../components/BadgeEtatSession';
import { etapeSuivante, sessionCourante } from '../../components/cycleSession';
import { FilAnnee } from '../../components/FilAnnee';
import { Icon } from '../../components/Icon';
import type { AnneeCourante } from '../../context/annee';
import classes from './TableauDeBord.module.css';

type Props = { sessions: SessionTableau[]; annee: AnneeCourante | undefined };

/**
 * "Right now" (É-02): the session the year is at, its state and the next step of its cycle; beside it the thread of
 * the academic year up to today, when the account can read the dates of the year (F-01).
 */
export function CarteMoment({ sessions, annee }: Props) {
  const { t } = useTranslation();
  const session = sessionCourante(sessions);
  const suivante = session && etapeSuivante(session);
  return (
    <section aria-labelledby="e02-moment" className={`${classes.carte} ${classes.carteHaute} ${classes.moment}`}>
      <div className={classes.momentTexte}>
        <p id="e02-moment" className={classes.momentTitre}>
          <Icon name="radio_button_checked" size={18} filled />
          {t('e02.moment.titre')}
        </p>
        {session ? (
          <>
            <p className={`fseg-titre ${classes.momentSession}`}>
              {t('e02.moment.session', { session: t(`typesSession.${session.type}`), semestre: session.semestre })}
            </p>
            <div className={classes.momentEtat}>
              <BadgeEtatSession etat={session.etat} />
              <span>
                {suivante
                  ? t('e02.moment.suivante', { etat: t(`etatsSession.${suivante}`) })
                  : t('e02.moment.terminee')}
              </span>
            </div>
          </>
        ) : (
          <p className={classes.momentAucune}>{t('e02.moment.aucune')}</p>
        )}
      </div>
      {annee?.dateDebut && annee.dateFin && (
        <div className={classes.momentFil}>
          <FilAnnee annee={annee.libelle} dateDebut={annee.dateDebut} dateFin={annee.dateFin} variante="clair" />
        </div>
      )}
    </section>
  );
}
