import type { Session } from '@fseg/contrats';
import { Tooltip } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../../i18n/formats';
import { etapesFrise } from './sessionRules';
import classes from './suivi.module.css';

/**
 * Horizontal time line (É-13, `frise` of `GET /sessions/{id}`): past states with date and author, current state
 * highlighted, states to come. Without a session (screen preview), every state is to come.
 */
export function FriseEtats({ session }: { session: Session | undefined }) {
  const { t } = useTranslation();
  return (
    <section aria-label={t('e13.frise.aria')} className={classes.frise}>
      <ol className={classes.etapes}>
        {etapesFrise(session).map(({ etat, statut, date, par }, i) => {
          const libelle = t('e13.frise.etape', { n: i + 1, etat: t(`etatsSession.${etat}`) });
          const cellule = (
            <li
              key={etat}
              className={`${classes.etape} ${statut === 'fait' ? classes.fait : statut === 'courant' ? classes.courant : ''}`}
              aria-current={statut === 'courant' ? 'step' : undefined}
            >
              <span className={classes.etapeLibelle}>{libelle}</span>
              {statut === 'fait' && (
                <>
                  <span className={classes.etapeTexte}>{formatDate(date)}</span>
                  {par && <span className={`${classes.etapeTexte} ${classes.auteur}`}>{par}</span>}
                </>
              )}
              {statut === 'courant' && (
                <>
                  <span className={classes.etapeTexte}>{t('e13.frise.courant')}</span>
                  <span className={classes.etapeTexte}>{formatDate(date)}</span>
                </>
              )}
              {statut === 'aVenir' && <span className={classes.etapeTexte}>{t('e13.frise.aVenir')}</span>}
              {statut === 'sansObjet' && <span className={classes.etapeTexte}>{t('e13.frise.sansObjet')}</span>}
            </li>
          );
          return statut === 'sansObjet' ? (
            <Tooltip key={etat} label={t('e13.frise.sansObjetAide')} multiline maw={260}>
              {cellule}
            </Tooltip>
          ) : (
            cellule
          );
        })}
      </ol>
    </section>
  );
}
