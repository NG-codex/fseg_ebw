import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { useSession, useSuiviSession } from '../../api/sessions';
import { Banner } from '../../components/Banner';
import { Loading } from '../../components/Loading';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { ActionsEtat } from './ActionsEtat';
import { BlocCalcul } from './BlocCalcul';
import { BlocCompletude } from './BlocCompletude';
import { BlocRattrapage } from './BlocRattrapage';
import { BlocSynthese } from './BlocSynthese';
import { FriseEtats } from './FriseEtats';
import classes from './suivi.module.css';
import { useLibelleSession } from './useLibelleSession';

/**
 * É-13 Suivi de session (/sessions/:sessionId, mockup V31): pilot a session end to end and run the calculation.
 * The session (`GET /sessions/{id}`: state, time line, allowed actions) and its follow-up (`GET /sessions/{id}/suivi`:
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
        breadcrumbs={[liste, { label: session ? libelle.court(session) : t('e13.titre') }]}
        actions={<ActionsEtat session={session} />}
      />
      <FriseEtats session={session} />
      <div className={classes.grille}>
        <div className={classes.gauche}>
          <BlocCompletude session={session} suivi={suivi.data} />
          {!!suivi.data?.synthese.length && <BlocSynthese sessionId={sessionId!} suivi={suivi.data} />}
        </div>
        <div className={classes.droite}>
          <BlocCalcul session={session} suivi={suivi.data} />
          {session?.type !== 'RATTRAPAGE' && can('F-31') && <BlocRattrapage session={session} suivi={suivi.data} />}
        </div>
      </div>
    </>
  );
}
