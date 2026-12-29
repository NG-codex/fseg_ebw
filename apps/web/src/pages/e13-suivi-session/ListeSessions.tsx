import type { Session } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { etapesCycle, rangDansCycle } from '../../components/cycleSession';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { useDroits } from '../../droits/useDroits';
import { ActionsPublication } from './ActionsPublication';
import { ActionsReouverture } from './ActionsReouverture';
import { BoutonDeliberer } from './BoutonDeliberer';
import { CycleSegments } from './CycleSegments';
import { permise } from './sessionRules';
import classes from './suivi.module.css';
import { useLibelleSession } from './useLibelleSession';

/** Sessions whose follow-up is only consulted. */
const TERMINEES = new Set<Session['etat']>(['PUBLIEE', 'VERROUILLEE']);

type Props = {
  sessions: Session[];
  /** Session just created, highlighted for 3 seconds (rule 9). */
  creee: string | null;
};

/**
 * Sessions of the year (É-13, v3): one line per session, its cycle as segments with the step reached, its results
 * (F-29, F-30), the closing of its deliberation (F-34 E) and its publication in two steps (F-40 E asks, F-40 V
 * publishes or refuses) when the session is ready for them, the dean's decision on a reopening request (F-78 V)
 * for a locked session, since the jury secretary and the dean have no follow-up,
 * and its follow-up (F-28).
 */
export function ListeSessions({ sessions, creee }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const navigate = useNavigate();
  const libelle = useLibelleSession();
  const [surlignee, setSurlignee] = useState<string | null>(null);
  useEffect(() => {
    if (!creee) return;
    setSurlignee(creee);
    const timer = setTimeout(() => setSurlignee(null), 3000);
    return () => clearTimeout(timer);
  }, [creee]);

  return (
    <ul className={`fseg-carte-haute ${classes.sessions}`} aria-label={t('e13.liste.titre')}>
      {sessions.map((s) => {
        const etapes = etapesCycle(s.type);
        const rang = rangDansCycle(s);
        return (
          <li key={s.id} className={`${classes.ligneSession} ${s.id === surlignee ? classes.surlignee : ''}`}>
            <p className={classes.sessionNom}>
              {libelle.court(s)}
              {s.demandePublicationEnAttente && (
                <>
                  {' '}
                  <StatusBadge tone="warning">{t('e13.liste.demandeEnAttente')}</StatusBadge>
                </>
              )}
            </p>
            <div className={classes.cycle}>
              <CycleSegments etapes={etapes} rang={rang} />
              <div className={classes.etiquettes}>
                <span>
                  {rang >= 0 && `${t('e13.liste.etape', { rang: rang + 1, total: etapes.length })} `}
                  <strong>{t(`etatsSession.${s.etat}`)}</strong>
                </span>
                <span>{t(`etatsSession.${etapes[etapes.length - 1]}`)}</span>
              </div>
            </div>
            <div className={classes.liens}>
              {(can('F-29') || can('F-30')) && (
                <Button
                  component={Link}
                  to={`/sessions/${s.id}/resultats`}
                  variant="subtle"
                  leftSection={<Icon name="fact_check" size={18} />}
                  aria-label={t('e13.liste.resultats')}
                >
                  {t('e13.liste.resultatsCourt')}
                </Button>
              )}
              {can('F-34', 'E') && permise(s, 'DELIBERER') && <BoutonDeliberer session={s} />}
              {can('F-40') && permise(s, 'PUBLIER') && <ActionsPublication session={s} />}
              {can('F-78', 'V') && s.etat === 'VERROUILLEE' && <ActionsReouverture session={s} avecDemande={false} />}
              {can('F-28') && (
                <Button variant="default" onClick={() => navigate(`/sessions/${s.id}`)}>
                  {TERMINEES.has(s.etat) ? t('commun.actions.consulter') : t('e13.liste.ouvrir')}
                </Button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
