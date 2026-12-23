import type { PorteeDecision } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { useDecisionsJury } from '../../api/deliberation';
import { useSession, useStatistiquesCredits } from '../../api/sessions';
import { Banner } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { useLibelleSession } from '../e13-suivi-session/useLibelleSession';
import { TableauMatiere } from '../e14-resultats/TableauMatiere';
import { TableauSemestre } from '../e14-resultats/TableauSemestre';
import { TableauUe } from '../e14-resultats/TableauUe';
import { useFiltresResultats } from '../e14-resultats/useFiltresResultats';
import { bornesTranche, estDeliberable, surCredits, surFormation, surUe } from './decision';
import { FicheTranches } from './FicheTranches';
import { FiltresJury } from './FiltresJury';
import { FormulaireDecision, type Saisie } from './FormulaireDecision';
import { ElementsSignes } from './ElementsSignes';
import { ListeDecisions } from './ListeDecisions';
import classes from './seance.module.css';

/** Today as "YYYY-MM-DD", local time: the date of the jury proposed by default. */
const aujourdhui = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/**
 * É-15 Séance du jury (/jury, /sessions/:sessionId/jury; mockup V33): during the deliberation of a session open to
 * the jury (PV_PROVISOIRE, DELIBEREE), the PV of the matière or UE chosen, its deliberation sheet (RG-28), the new
 * collective decision (F-34 E) and the decisions already taken (F-34 L). A decision is an input of the engine
 * (invariant 6): once recorded, the server recalculates the session and the PV is read again. The deliberation is
 * closed from the follow-up of the session (É-13).
 */
export function PageSeanceJury() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { sessionId } = useParams();
  const libelle = useLibelleSession();
  const filtres = useFiltresResultats(sessionId);
  const { annee, sessions, vue, formation, matiere, ueOption, ue, parMatiere, parUe } = filtres;
  // Without the list of the sessions (F-76), the session is read alone (F-28).
  const lue = useSession(!can('F-76') && can('F-28') ? sessionId : undefined);
  const session = filtres.session ?? lue.data;
  const decisions = useDecisionsJury(sessionId);
  const [saisie, setSaisie] = useState<Saisie>({
    portee: 'NOTE_EXAMEN',
    inferieure: '',
    superieure: '',
    attribution: '',
    dateJury: aujourdhui(),
    motif: '',
  });

  const deliberables = sessions.filter(estDeliberable);
  const choix = session && !deliberables.some((s) => s.id === session.id) ? [...deliberables, session] : deliberables;
  const ouverte = !!session && estDeliberable(session);
  const raison =
    !session || ouverte
      ? null
      : session.type === 'NORMALE'
        ? t('e15.raisons.normale')
        : t('e15.raisons.etat', { etat: t(`etatsSession.${session.etat}`) });
  const ecrire = can('F-34', 'E');

  // The decision aims at the matière, the UE or the formation of the PV shown; the PV follows the scope chosen
  // (semester average and annual credits: the semester summary of the formation).
  const reference = surFormation(saisie.portee)
    ? formation
      ? { id: formation.id, libelle: formation.libelle }
      : null
    : surUe(saisie.portee)
      ? ueOption
        ? { id: ueOption.id, libelle: ueOption.libelle }
        : null
      : matiere
        ? { id: matiere.id, libelle: `${matiere.code} - ${matiere.intitule}` }
        : null;
  const changerVue = (portee: PorteeDecision) => {
    if (surFormation(portee)) {
      if (vue !== 'semestre' && filtres.vues.includes('semestre')) filtres.choisirVue('semestre');
    } else if (surUe(portee)) {
      if (vue !== 'ue' && filtres.vues.includes('ue')) filtres.choisirMatiere(null);
    } else if (vue !== 'matiere' && filtres.matieres[0]) filtres.choisirMatiere(filtres.matieres[0].id);
  };
  const changerSaisie = (s: Saisie) => {
    if (s.portee !== saisie.portee) changerVue(s.portee);
    setSaisie(s);
  };

  const parLaMatiere = vue === 'matiere';
  const courant = parLaMatiere ? parMatiere : parUe;
  // Semester summary of a semester-2 session: annual credit statistics of the formation (RG-28), the sheet of a
  // decision on annual credits; none for the semester average (no sheet served).
  const ficheCredits = vue === 'semestre' && session?.semestre === 2;
  const credits = useStatistiquesCredits(sessionId, formation?.id, ficheCredits);
  const statistique = ficheCredits
    ? (credits.data?.statistique ?? undefined)
    : parLaMatiere
      ? parMatiere.data?.statistiques.find((s) => s.referenceId === matiere?.id)
      : parUe.data?.statistiques.find((s) => s.referenceId === ueOption?.id);
  const lignesMatiere = (parMatiere.data?.lignes ?? []).filter((l) => l.matiereId === matiere?.id);
  const remplissable = ficheCredits ? surCredits(saisie.portee) : !surFormation(saisie.portee);
  const prefill =
    ecrire && ouverte && remplissable
      ? (x: { min: string; max: string; maxInclus: boolean }) =>
          setSaisie({ ...saisie, ...bornesTranche(x, ficheCredits) })
      : undefined;
  const titreFiche = ficheCredits
    ? t('e15.fiche.titreCredits', { reference: formation?.libelle ?? '-' })
    : t(parLaMatiere ? 'e15.fiche.titreMatiere' : 'e15.fiche.titreUe', {
        reference: (parLaMatiere ? matiere?.code : ue?.code) ?? '-',
      });

  const fil = session
    ? [
        can('F-28')
          ? { label: libelle.court(session), to: `/sessions/${session.id}` }
          : { label: libelle.court(session) },
        { label: t('e15.titre') },
      ]
    : [{ label: t('e15.titre') }];
  const sousTitre = session
    ? t('e15.sousTitre', { session: libelle.long(session) })
    : !sessionId && annee
      ? deliberables.length > 0
        ? t('e15.sousTitreChoix', { count: deliberables.length, annee: annee.libelle })
        : t('e15.sousTitreAucune', { annee: annee.libelle })
      : undefined;

  return (
    <>
      <PageHeader
        title={t('e15.titre')}
        subtitle={sousTitre}
        breadcrumbs={fil}
        actions={
          session &&
          can('F-28') && (
            <Button
              component={Link}
              to={`/sessions/${session.id}`}
              variant="default"
              leftSection={<Icon name="event_note" size={18} />}
            >
              {t('e15.suivi')}
            </Button>
          )
        }
      />
      <section className="fseg-carte" aria-label={t('e15.filtres.aria')}>
        <div className={classes.barre}>
          <FiltresJury filtres={filtres} sessions={choix} sessionId={sessionId} />
        </div>
        {!sessionId && (
          <EmptyState
            icon="gavel"
            title={t(deliberables.length > 0 ? 'e15.sansSession.titre' : 'e15.aucuneSession.titre')}
            text={t(deliberables.length > 0 ? 'e15.sansSession.texte' : 'e15.aucuneSession.texte')}
          />
        )}
      </section>
      {raison && <Banner tone="info">{raison}</Banner>}
      {courant.error && <Banner tone="danger">{errorMessage(courant.error)}</Banner>}
      {credits.error && <Banner tone="danger">{errorMessage(credits.error)}</Banner>}
      {decisions.error && <Banner tone="danger">{errorMessage(decisions.error)}</Banner>}
      {sessionId && (
        <div className={classes.grille}>
          <div className={classes.colonne}>
            {parLaMatiere ? (
              <TableauMatiere
                matiere={matiere}
                lignes={lignesMatiere}
                loading={parMatiere.isLoading}
                filters={null}
                actions={null}
              />
            ) : vue === 'semestre' ? (
              <TableauSemestre
                formation={parUe.data?.formation.intitule ?? formation?.libelle}
                semestre={session?.semestre}
                ues={parUe.data?.ues ?? []}
                lignes={parUe.data?.lignes ?? []}
                loading={parUe.isLoading}
                filters={null}
                actions={null}
              />
            ) : (
              <TableauUe
                ue={ue}
                lignes={parUe.data?.lignes ?? []}
                loading={parUe.isLoading}
                filters={null}
                actions={null}
              />
            )}
          </div>
          <div className={classes.colonne}>
            {(vue !== 'semestre' || ficheCredits) && (
              <FicheTranches
                statistique={statistique}
                titre={titreFiche}
                vide={ficheCredits ? t('e15.fiche.videCredits') : undefined}
                onChoisir={prefill}
              />
            )}
            {!ecrire ? (
              <Banner tone="info">{t('e15.lectureSeule')}</Banner>
            ) : (
              session && (
                <FormulaireDecision
                  session={session}
                  reference={reference}
                  saisie={saisie}
                  onChange={changerSaisie}
                  raison={raison}
                />
              )
            )}
            <ListeDecisions decisions={decisions.data ?? []} loading={decisions.isLoading} />
            {session && <ElementsSignes session={session} />}
          </div>
        </div>
      )}
    </>
  );
}
