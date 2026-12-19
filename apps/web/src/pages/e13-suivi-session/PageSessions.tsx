import type { Session } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSessions } from '../../api/referentiel';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { useUrlModal } from '../../components/useUrlModal';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { FriseEtats } from './FriseEtats';
import { ListeSessions } from './ListeSessions';
import { NouvelleSessionModal } from './NouvelleSessionModal';
import classes from './suivi.module.css';

/** Order of the list: semester, then normal before resit. */
const ordre = (a: Session, b: Session) => a.semestre - b.semestre || a.type.localeCompare(b.type);

/**
 * É-13 Sessions d'examen (/sessions, v3): sessions of the year with the step of their cycle, creation of a normal
 * or resit session. Without any session, the steps of a normal session are shown under the invitation to create one.
 */
export function PageSessions() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { annee, label } = useAnnee();
  const nouveau = useUrlModal('nouveau');
  const [creee, setCreee] = useState<string | null>(null);
  const { data = [], isLoading } = useSessions(annee?.id);
  const sessions = useMemo(() => [...data].sort(ordre), [data]);
  // Normal session: `POST /sessions` (F-76 E); resit: `POST /sessions/{id}/rattrapage` (F-32 V).
  const peutCreer = can('F-76', 'E') || can('F-32', 'V');

  const resume =
    isLoading || !label
      ? undefined
      : sessions.length === 0
        ? t('e13.liste.resumeVide', { annee: label })
        : t('e13.liste.resume', { count: sessions.length, annee: label });

  return (
    <>
      <PageHeader
        title={t('e13.liste.titre')}
        subtitle={resume}
        breadcrumbs={[{ label: t('e13.liste.titre') }]}
        actions={
          peutCreer && (
            <Button
              leftSection={<Icon name="add" size={18} />}
              className={classes.bouton}
              onClick={() => nouveau.open()}
            >
              {t('e13.liste.nouvelle')}
            </Button>
          )
        }
      />
      {isLoading ? (
        <section className="fseg-carte">
          <Loading />
        </section>
      ) : sessions.length === 0 ? (
        <section className={`fseg-carte ${classes.vide}`}>
          <EmptyState
            icon="event_note"
            title={label ? t('e13.liste.vide', { annee: label }) : t('commun.liste.vide')}
            text={t('e13.liste.videTexte')}
            action={
              peutCreer ? (
                <Button variant="default" leftSection={<Icon name="add" size={18} />} onClick={() => nouveau.open()}>
                  {t('e13.liste.nouvelle')}
                </Button>
              ) : undefined
            }
          />
          <div className={classes.apercu}>
            <h2 className={classes.apercuTitre}>{t('e13.liste.cycleNormale')}</h2>
            <FriseEtats session={undefined} />
          </div>
        </section>
      ) : (
        <ListeSessions sessions={sessions} creee={creee} />
      )}
      {peutCreer && (
        <NouvelleSessionModal
          opened={nouveau.opened}
          onClose={nouveau.close}
          anneeId={annee?.id}
          sessions={sessions}
          onCreated={(s) => {
            nouveau.close();
            setCreee(s.id);
          }}
        />
      )}
    </>
  );
}
