import type { SessionTableau } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { etapesCycle, rangDansCycle } from '../../components/cycleSession';
import { EmptyState } from '../../components/EmptyState';
import { hasAnyRight } from '../../droits/droits';
import { useDroits } from '../../droits/useDroits';
import classes from './TableauDeBord.module.css';

/** Functions that open the session follow-up (É-13, routes). */
const FONCTIONS_SUIVI = ['F-27', 'F-28', 'F-31', 'F-32'] as const;
const TERMINEES = new Set(['PUBLIEE', 'VERROUILLEE']);

/**
 * Sessions of the year (É-02): one line per session, its cycle as segments (done in green, current in gold), the
 * step reached out of the steps of its cycle, and the follow-up (É-13) for accounts that may open it.
 */
export function SessionsAnnee({ sessions, titre }: { sessions: SessionTableau[]; titre: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { droits } = useDroits();
  const peutOuvrir = hasAnyRight(droits, FONCTIONS_SUIVI);

  return (
    <section aria-labelledby="e02-sessions">
      <h2 id="e02-sessions" className={`fseg-titre ${classes.titreSection}`}>
        {titre}
      </h2>
      <div className={classes.carte}>
        {sessions.length === 0 ? (
          <EmptyState icon="event_note" title={t('e02.sessions.aucune')} text={t('e02.sessions.aucuneTexte')} />
        ) : (
          sessions.map((s) => {
            const etapes = etapesCycle(s.type);
            const rang = rangDansCycle(s);
            const nom = t('e02.sessions.nom', { session: t(`typesSession.${s.type}`), semestre: s.semestre });
            return (
              <div key={s.id} className={classes.session}>
                <p className={classes.sessionNom}>{nom}</p>
                <div className={classes.cycle}>
                  <div className={classes.segments} aria-hidden="true">
                    {etapes.map((etat, i) => (
                      <span key={etat} className={i < rang ? classes.fait : i === rang ? classes.ici : undefined} />
                    ))}
                  </div>
                  <div className={classes.etiquettes}>
                    <span>
                      {t('e02.sessions.etape', {
                        rang: rang + 1,
                        total: etapes.length,
                        etat: t(`etatsSession.${s.etat}`, { defaultValue: s.etat }),
                      })}
                    </span>
                    <span>{t(`etatsSession.${etapes[etapes.length - 1]}`)}</span>
                  </div>
                </div>
                <div className={classes.sessionAction}>
                  {peutOuvrir && (
                    <Button variant="default" onClick={() => navigate(`/sessions/${s.id}`)}>
                      {TERMINEES.has(s.etat) ? t('commun.actions.consulter') : t('e02.ouvrir')}
                    </Button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
