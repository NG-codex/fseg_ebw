import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { useSession, useSuiviSession } from '../../api/sessions';
import { Banner } from '../../components/Banner';
import { etapesCycle, etapeSuivante, rangDansCycle } from '../../components/cycleSession';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { ActionsEtat } from './ActionsEtat';
import { BlocCalcul } from './BlocCalcul';
import { BlocCompletude } from './BlocCompletude';
import { BlocModeCalcul } from './BlocModeCalcul';
import { BlocRattrapage } from './BlocRattrapage';
import { BlocSynthese } from './BlocSynthese';
import { DernierRefusPublication } from './DernierRefusPublication';
import { FriseEtats } from './FriseEtats';
import classes from './suivi.module.css';
import { useLibelleSession } from './useLibelleSession';

/**
 * É-13 Suivi de session (/sessions/:sessionId, v3): pilot a session end to end and run the calculation. The sentence
 * under the title gives the step reached and the next one; the cycle follows as segments. The session
 * (`GET /sessions/{id}`: state, time line, allowed actions) and its follow-up (`GET /sessions/{id}/suivi`:
 * completeness, calculation, summary, resit) are read separately.
 */
export function PageSuiviSession() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { sessionId } = useParams();
  const libelle = useLibelleSession();
  const lecture = useSession(sessionId);
  const suivi = useSuiviSession(sessionId);
  const session = lecture.data;
  const liste = { label: t('e13.liste.titre'), to: '/sessions' };
  const etapes = session ? etapesCycle(session.type) : [];
  const rang = session ? rangDansCycle(session) : -1;
  const suivante = session && etapeSuivante(session);
  const resume =
    session &&
    rang >= 0 &&
    [
      t('e13.resume.etape', { rang: rang + 1, total: etapes.length, etat: t(`etatsSession.${session.etat}`) }),
      suivante ? t('e13.resume.suivante', { etat: t(`etatsSession.${suivante}`) }) : t('e13.resume.derniere'),
    ].join(' ');

  if (lecture.isLoading || suivi.isLoading) return <Loading />;
  const erreur = lecture.error ?? suivi.error;
  if (erreur)
    return (
      <>
        <PageHeader title={t('e13.titre')} breadcrumbs={[liste, { label: t('e13.titre') }]} />
        <Banner tone="danger">{errorMessage(erreur)}</Banner>
      </>
    );

  return (
    <>
      <PageHeader
        title={session ? libelle.long(session) : t('e13.titre')}
        subtitle={resume || undefined}
        breadcrumbs={[liste, { label: session ? libelle.court(session) : t('e13.titre') }]}
        actions={<ActionsEtat session={session} />}
      />
      <DernierRefusPublication session={session} />
      <section aria-label={t('e13.frise.aria')} className={`fseg-carte-haute ${classes.frise}`}>
        <FriseEtats session={session} />
        {session?.type === 'NORMALE' && (
          <p className={classes.note}>
            <Icon name="info" size={16} />
            {t('e13.frise.sansObjetAide')}
          </p>
        )}
      </section>
      <div className={classes.grille}>
        <div className={classes.gauche}>
          <BlocCompletude session={session} suivi={suivi.data} />
          {!!suivi.data?.synthese.length && <BlocSynthese sessionId={sessionId!} suivi={suivi.data} />}
        </div>
        <div className={classes.droite}>
          <BlocModeCalcul session={session} suivi={suivi.data} />
          <BlocCalcul session={session} suivi={suivi.data} />
          {session?.type !== 'RATTRAPAGE' && can('F-31') && <BlocRattrapage session={session} suivi={suivi.data} />}
        </div>
      </div>
    </>
  );
}
