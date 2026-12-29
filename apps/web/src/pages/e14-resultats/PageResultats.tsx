import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Banner } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { ModeCalculSession } from '../../components/ModeCalculSession';
import { useLibelleSession } from '../e13-suivi-session/useLibelleSession';
import { BandeauStatistiques } from './BandeauStatistiques';
import { ChoixVue } from './ChoixVue';
import { FiltresResultats } from './FiltresResultats';
import classes from './resultats.module.css';
import { TableauMatiere } from './TableauMatiere';
import { TableauSemestre } from './TableauSemestre';
import { TableauUe } from './TableauUe';
import { statistiquesSemestre } from './statistiquesSemestre';
import { useFiltresResultats } from './useFiltresResultats';
import { FicheDepuisEcran } from '../e06-etudiants/FicheDepuisEcran';

/**
 * É-14 Résultats (/resultats, /sessions/:sessionId/resultats; v3): consult the results produced by the engine by
 * matière, UE or semester: the four head counts, then the list with its filters and view, its legend under it.
 * Nothing is entered nor recomputed here (invariant 6).
 */
export function PageResultats() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { sessionId } = useParams();
  const libelle = useLibelleSession();
  const filtres = useFiltresResultats(sessionId);
  const { annee, sessions, session, formation, ue, ueOption, matiere, vue, parMatiere, parUe } = filtres;
  const courant = vue === 'matiere' ? parMatiere : parUe;
  const legende = t('e14.legende.texte');

  // Matière view: lines and statistics of the chosen matière; UE view: of the chosen UE (the server sends the
  // whole formation, the screen only selects).
  const lignesMatiere = (parMatiere.data?.lignes ?? []).filter((l) => l.matiereId === matiere?.id);
  const statistiques =
    vue === 'matiere'
      ? parMatiere.data?.statistiques.find((s) => s.referenceId === matiere?.id)
      : vue === 'ue'
        ? parUe.data?.statistiques.find((s) => s.referenceId === ueOption?.id)
        : statistiquesSemestre(parUe.data?.lignes);

  // PV of the marks (RESULTATS_MATIERE, F-41 E) of a matière or of every matière of a UE, from the editions centre.
  const impression =
    !sessionId || !can('F-41', 'E')
      ? null
      : vue === 'matiere' && matiere
        ? `type=RESULTATS_MATIERE&session=${sessionId}&matiere=${matiere.id}`
        : vue === 'ue' && ueOption
          ? `type=RESULTATS_MATIERE&session=${sessionId}&ue=${ueOption.id}`
          : // Semester tab: the semester PV of the formation (test report 6.34-a).
            vue === 'semestre' && session && formation
            ? `type=PV_SYNTHESE_SEMESTRIELLE&annee=${session.anneeId}&formation=${formation.id}&semestre=${session.semestre}`
            : null;

  const fil = session
    ? [
        can('F-28')
          ? { label: libelle.court(session), to: `/sessions/${session.id}` }
          : { label: libelle.court(session) },
        { label: t('e14.titre') },
      ]
    : [{ label: t('e14.titre') }];

  const horsPerimetre = vue === 'matiere' && !!parMatiere.data?.execution && parMatiere.data.matieres.length === 0;
  const sousTitre = session
    ? t('e14.sousTitre', { session: libelle.long(session) })
    : sessionId || !annee
      ? undefined
      : sessions.length > 0
        ? t('e14.sousTitreChoix', { count: sessions.length, annee: annee.libelle })
        : can('F-76')
          ? t('e14.sousTitreAucune', { annee: annee.libelle })
          : undefined;
  const barre = {
    filters: <FiltresResultats filtres={filtres} sessionId={sessionId} />,
    actions: <ChoixVue filtres={filtres} />,
  };

  return (
    <>
      <PageHeader
        title={t('e14.titre')}
        subtitle={sousTitre}
        breadcrumbs={fil}
        actions={
          can('F-41', 'E') &&
          (impression ? (
            <Button component={Link} to={`/editions?${impression}`} leftSection={<Icon name="print" size={18} />}>
              {t('e14.imprimer')}
            </Button>
          ) : (
            <ActionDesactivee reason={t('e14.imprimerRaison')} leftSection={<Icon name="print" size={18} />}>
              {t('e14.imprimer')}
            </ActionDesactivee>
          ))
        }
      />
      {courant.error && <Banner tone="danger">{errorMessage(courant.error)}</Banner>}
      {!sessionId || horsPerimetre ? (
        <section className="fseg-carte" aria-label={t('e14.tableau.aria')}>
          <div className={classes.barre}>
            {barre.filters}
            {sessionId && barre.actions}
          </div>
          {!sessionId ? (
            <EmptyState icon="fact_check" title={t('e14.sansSession.titre')} text={t('e14.sansSession.texte')} />
          ) : (
            <EmptyState icon="fact_check" title={t('e14.horsPerimetre.titre')} text={t('e14.horsPerimetre.texte')} />
          )}
        </section>
      ) : (
        <>
          <ModeCalculSession mode={session?.modeCalcul} rattrapage={session?.type === 'RATTRAPAGE'} />
          <BandeauStatistiques statistiques={statistiques} />
          {vue === 'matiere' && (
            <TableauMatiere matiere={matiere} lignes={lignesMatiere} loading={parMatiere.isLoading} {...barre} />
          )}
          {vue === 'ue' && <TableauUe ue={ue} lignes={parUe.data?.lignes ?? []} loading={parUe.isLoading} {...barre} />}
          {vue === 'semestre' && (
            <TableauSemestre
              formation={parUe.data?.formation.intitule ?? formation?.libelle}
              semestre={session?.semestre}
              ues={parUe.data?.ues ?? []}
              lignes={parUe.data?.lignes ?? []}
              loading={parUe.isLoading}
              {...barre}
            />
          )}
          <p className={classes.legende}>{legende}</p>
        </>
      )}
      <FicheDepuisEcran
        matricules={(vue === 'matiere' ? lignesMatiere : (parUe.data?.lignes ?? [])).map((l) => l.matricule)}
      />
    </>
  );
}
