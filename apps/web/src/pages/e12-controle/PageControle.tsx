import type { CopieDetaillee, Epreuve } from '@fseg/contrats';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import {
  estDetaillee,
  useCoherenceSession,
  useCommanderListe,
  useCopies,
  useEpreuves,
  useSessionExamen,
  useTransitionsSession,
} from '../../api/evaluations';
import { useFormations } from '../../api/referentiel';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Banner } from '../../components/Banner';
import { BadgeEtatSession } from '../../components/BadgeEtatSession';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { notifyError, notifySuccess } from '../../components/notifications';
import { formationLabel } from '../../components/formationLabel';
import { SchemaCircuit } from '../../components/SchemaCircuit';
import { SelecteurContexte } from '../../components/SelecteurContexte';
import { useContextSelection } from '../../components/useContextSelection';
import { useUrlModal } from '../../components/useUrlModal';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { ModeCalculSession } from '../../components/ModeCalculSession';
import { ETATS_PERMIS, etatPermis } from '../e10-en-tetes/useEpreuveCourante';
import { ConfirmationLeveeMatiere } from './ConfirmationLeveeMatiere';
import {
  blocageControle,
  deuxPointages,
  epreuvesIncompletes,
  resumeSession,
  type EpreuveIncomplete,
} from './etatsEpreuve';
import { FenetreCorrectionNote } from './FenetreCorrectionNote';
import { FenetreEpreuve } from './FenetreEpreuve';
import classes from './PageControle.module.css';
import { PiedLevee } from './PiedLevee';
import { TableauEpreuves } from './TableauEpreuves';

/**
 * É-12 — Control and lifting of anonymity (mockup V30, v3 look: counters in the sentence under the title): épreuves of the session with their two checks (RG-31),
 * detail and corrections by the examinations officer (F-25 V), then lifting of anonymity (F-26 E).
 */
export function PageControle() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const params = useParams<{ sessionId?: string }>();
  const { selection } = useContextSelection();
  const lienDirect = !!params.sessionId;
  const sessionId = params.sessionId ?? selection.session;
  const sessionQuery = useSessionExamen(sessionId);
  const epreuvesQuery = useEpreuves(sessionId);
  const session = sessionQuery.data;
  const { annee } = useAnnee();
  const { data: formations = [] } = useFormations(annee?.id, !lienDirect && !!selection.formation);
  // Épreuves of the formation chosen in the selector: an épreuve names its formations "L3 CCA" (formationLabel).
  const libelle = formations.find((f) => f.id === selection.formation);
  const epreuves = useMemo(
    () =>
      (epreuvesQuery.data ?? []).filter(
        (e) => lienDirect || !libelle || e.formations.includes(formationLabel(libelle)),
      ),
    [epreuvesQuery.data, lienDirect, libelle],
  );
  // Coherence of the numbers of each épreuve (RG-58, F-28 L): flagged in the table, detailed in the épreuve.
  const { data: coherence } = useCoherenceSession(sessionId, can('F-28'));
  const coherences = useMemo(() => new Map((coherence ?? []).map((c) => [c.epreuveId, c])), [coherence]);
  const imprimer = useCommanderListe();
  const [impression, setImpression] = useState<string | null>(null);
  // Épreuve whose anonymity is being lifted from the table, and épreuves listed by a refused control (409).
  const [aLever, setALever] = useState<Epreuve | null>(null);
  const [incompletes, setIncompletes] = useState<EpreuveIncomplete[]>([]);
  const transitions = useTransitionsSession(sessionId);
  const detail = useUrlModal('epreuve');
  const correction = useUrlModal('corriger');
  const renvoi = useUrlModal('renvoyer');
  const controle = can('F-25', 'V');
  const epreuve = controle ? epreuves.find((e) => e.id === detail.value) : undefined;
  const copiesDetail = useCopies(epreuve?.id, !!epreuve);
  const copieCorrigee: CopieDetaillee | undefined = copiesDetail.data
    ?.filter((c): c is CopieDetaillee => estDetaillee(c))
    .find((c) => c.id === correction.value);
  const resume = resumeSession(epreuves);
  const pretes = epreuves.filter((e) => blocageControle(e, session) === null && deuxPointages(e));

  const imprimerListe = (e: Epreuve) => {
    setImpression(e.id);
    imprimer.mutate(
      { type: 'LISTE_NOTES_ANONYMAT', parametres: { epreuve: e.id } },
      {
        onSuccess: (pret) =>
          notifySuccess(t(pret ? 'e12.notifications.listeTelechargee' : 'e12.notifications.listeEnPreparation')),
        onError: notifyError,
        onSettled: () => setImpression(null),
      },
    );
  };
  // One épreuve at a time (`POST /sessions/{id}/controler` with its id), each answer carrying the new session version.
  const controler = async (ids: string[]) => {
    setIncompletes([]);
    try {
      let version = session?.version;
      for (const epreuveId of ids) version = (await transitions.controler.mutateAsync({ epreuveId, version })).version;
      notifySuccess(t('e12.notifications.controlees', { count: ids.length }));
    } catch (e) {
      const liste = epreuvesIncompletes(e);
      if (liste.length > 0) setIncompletes(liste);
      else notifyError(e);
    }
  };

  const titre = session
    ? t('e12.titreSession', { session: t(`typesSession.${session.type}`), semestre: session.semestre })
    : t('e12.titre');
  // v3: the counters of the session go in the sentence under the title.
  const sousTitre = !session
    ? t('e12.sousTitre.attente')
    : resume.total === 0
      ? t('e12.vide.texte')
      : t('e12.sousTitre.resume', { total: resume.total, pretes: resume.pretes, enAttente: resume.enAttente });

  return (
    <>
      <PageHeader
        title={titre}
        subtitle={sousTitre}
        breadcrumbs={[{ label: t('e12.filAriane.sessions'), to: '/sessions' }, { label: t('e12.titre') }]}
        actions={
          session && (
            <>
              <BadgeEtatSession etat={session.etat} />
              {controle && (
                <ActionDesactivee
                  variant="default"
                  reason={
                    !etatPermis(session.etat, ETATS_PERMIS.controle)
                      ? t('e12.raisons.controle.etat')
                      : pretes.length === 0
                        ? t('e12.raisons.aucunePrete')
                        : null
                  }
                  leftSection={<Icon name="verified" size={18} />}
                  loading={transitions.controler.isPending}
                  onClick={() => void controler(pretes.map((e) => e.id))}
                >
                  {t('e12.actions.controlerPretes', { count: pretes.length })}
                </ActionDesactivee>
              )}
            </>
          )
        }
      />

      {!lienDirect && <SelecteurContexte depth="semestre" withSession />}

      <SchemaCircuit />

      {!sessionId ? (
        <div className={classes.attente}>
          <EmptyState icon="tune" title={t('e12.attente.titre')} text={t('e12.attente.texte')} />
        </div>
      ) : sessionQuery.isLoading || epreuvesQuery.isLoading ? (
        <Loading />
      ) : sessionQuery.error || epreuvesQuery.error || !session ? (
        <Banner tone="danger">{errorMessage(sessionQuery.error ?? epreuvesQuery.error)}</Banner>
      ) : (
        <>
          {incompletes.length > 0 && (
            <Banner tone="danger" title={t('e12.incompletes.titre')}>
              <ul className={classes.incompletes}>
                {incompletes.map((e) => (
                  <li key={e.epreuveId}>
                    <span className="fseg-code">{e.code}</span>
                    {' : '}
                    {e.motifs.map((m) => t(`erreurs.epreuve.incompletude.${m}`)).join(' ; ')}
                    {e.motifs.includes('ECART_PRESENTS_COPIES') &&
                      ` (${t('e12.incompletes.chiffres', { copies: e.copies, presents: e.presents ?? '—', ecart: e.ecart ?? '—' })})`}
                  </li>
                ))}
              </ul>
            </Banner>
          )}
          <ModeCalculSession mode={session?.modeCalcul} rattrapage={session?.type === 'RATTRAPAGE'} />
          <TableauEpreuves
            epreuves={epreuves}
            coherences={coherences}
            loading={false}
            onOuvrir={controle ? (e) => detail.open(e.id) : undefined}
            onImprimer={can('F-24') ? imprimerListe : undefined}
            impressionEnCours={impression}
            onLever={can('F-26', 'E') ? setALever : undefined}
          />
          {aLever && <ConfirmationLeveeMatiere epreuve={aLever} opened onClose={() => setALever(null)} />}
          <PiedLevee session={session} epreuves={epreuves} />

          {epreuve && copieCorrigee ? (
            <FenetreCorrectionNote epreuve={epreuve} copie={copieCorrigee} onClose={correction.close} />
          ) : epreuve && renvoi.opened ? (
            <ConfirmationSensible
              opened
              onClose={renvoi.close}
              title={t('e12.renvoi.titre', { code: epreuve.codeMatiere })}
              consequences={t('e12.renvoi.consequences')}
              confirmLabel={t('e12.actions.renvoyer')}
              confirmIcon="undo"
              requireMotif
              submitting={transitions.renvoyer.isPending}
              error={transitions.renvoyer.error}
              onConfirm={(motif) =>
                transitions.renvoyer.mutate(
                  { epreuveId: epreuve.id, motif, version: session.version },
                  {
                    onSuccess: () => {
                      renvoi.close();
                      notifySuccess(t('e12.notifications.renvoyee', { code: epreuve.codeMatiere }));
                    },
                  },
                )
              }
            />
          ) : (
            <FenetreEpreuve
              key={epreuve?.id}
              epreuve={epreuve}
              coherence={epreuve ? coherences.get(epreuve.id) : undefined}
              session={session}
              onClose={detail.close}
              onControler={(e) => void controler([e.id])}
              controleEnCours={transitions.controler.isPending}
              onRenvoyer={() => renvoi.open()}
              onCorriger={(c) => correction.open(c.id)}
            />
          )}
        </>
      )}
    </>
  );
}
