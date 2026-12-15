import type { Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { etapesCycle } from '../../components/cycleSession';
import { formatDate } from '../../i18n/formats';
import { etapesFrise, type EtapeFrise } from './sessionRules';
import classes from './suivi.module.css';

/** Steps of a normal session, none reached: the cycle shown before any session exists. */
const APERCU: EtapeFrise[] = etapesCycle('NORMALE').map((etat) => ({ etat, statut: 'aVenir', date: null, par: null }));

/**
 * Time line of a session (É-13, v3): the steps of its cycle as segments, done in green with date and author, the
 * current step in gold, the steps to come in grey. A normal session skips the deliberation (RG-10): its two steps
 * are left out. Without a session, the steps of a normal session, with nothing reached.
 */
export function FriseEtats({ session }: { session: Session | undefined }) {
  const { t } = useTranslation();
  const etapes = session ? etapesFrise(session).filter((e) => e.statut !== 'sansObjet') : APERCU;
  return (
    <ol className={classes.etapes}>
      {etapes.map(({ etat, statut, date, par }, i) => (
        <li
          key={etat}
          className={`${classes.etape} ${statut === 'fait' ? classes.fait : statut === 'courant' ? classes.ici : ''}`}
          aria-current={statut === 'courant' ? 'step' : undefined}
        >
          <span className={classes.barre} aria-hidden="true" />
          <span className={classes.etapeLibelle}>
            {t('e13.frise.etape', { n: i + 1, etat: t(`etatsSession.${etat}`) })}
          </span>
          {session && statut === 'fait' && (
            <>
              <span className={classes.etapeTexte}>{formatDate(date)}</span>
              {par && <span className={classes.etapeTexte}>{par}</span>}
            </>
          )}
          {statut === 'courant' && (
            <>
              <span className={`${classes.etapeTexte} ${classes.etapeCourante}`}>{t('e13.frise.courant')}</span>
              <span className={classes.etapeTexte}>{formatDate(date)}</span>
            </>
          )}
          {session && statut === 'aVenir' && <span className={classes.etapeTexte}>{t('e13.frise.aVenir')}</span>}
        </li>
      ))}
    </ol>
  );
}
