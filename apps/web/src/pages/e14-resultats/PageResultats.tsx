import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { Banner } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { useLibelleSession } from '../e13-suivi-session/useLibelleSession';
import { BandeauStatistiques } from './BandeauStatistiques';
import { FiltresResultats } from './FiltresResultats';
import { TableauMatiere } from './TableauMatiere';
import { TableauSemestre } from './TableauSemestre';
import { TableauUe } from './TableauUe';
import { useFiltresResultats } from './useFiltresResultats';

/**
 * É-14 Résultats (/resultats, /sessions/:sessionId/resultats; mockup V32): consult the results produced by the
 * engine by matière, UE or semester. Nothing is entered nor recomputed here (invariant 6).
 */
export function PageResultats() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { sessionId } = useParams();
  const libelle = useLibelleSession();
  const filtres = useFiltresResultats(sessionId);
  const { session, formation, ue, ueOption, matiere, vue, parMatiere, parUe } = filtres;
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
        : undefined;

  // PV of the marks (RESULTATS_MATIERE, F-29 E) of a matière or of every matière of a UE, from the editions centre.
  const impression =
    !sessionId || !can('F-29', 'E')
      ? null
      : vue === 'matiere' && matiere
        ? `type=RESULTATS_MATIERE&session=${sessionId}&matiere=${matiere.id}`
        : vue === 'ue' && ueOption
          ? `type=RESULTATS_MATIERE&session=${sessionId}&ue=${ueOption.id}`
          : null;

  const fil = session
    ? [
        can('F-28')
          ? { label: libelle.court(session), to: `/sessions/${session.id}` }
          : { label: libelle.court(session) },
        { label: t('e14.titre') },
      ]
    : [{ label: t('e14.titre') }];

  return (
    <>
      <PageHeader
        title={t('e14.titre')}
        breadcrumbs={fil}
        actions={
          can('F-29', 'E') &&
          (impression ? (
            <Button component={Link} to={`/editions?${impression}`} leftSection={<Icon name="print" size={18} />}>
              {t('e14.imprimer')}
            </Button>
          ) : (
            <Button disabled leftSection={<Icon name="print" size={18} />}>
              {t('e14.imprimer')}
            </Button>
          ))
        }
      />
      <FiltresResultats filtres={filtres} sessionId={sessionId} />
      {courant.error && <Banner tone="danger">{errorMessage(courant.error)}</Banner>}
      {!sessionId ? (
        <EmptyState title={t('e14.sansSession.titre')} text={t('e14.sansSession.texte')} />
      ) : vue === 'matiere' && parMatiere.data?.execution && parMatiere.data.matieres.length === 0 ? (
        <EmptyState title={t('e14.horsPerimetre.titre')} text={t('e14.horsPerimetre.texte')} />
      ) : (
        <>
          <BandeauStatistiques statistiques={statistiques} />
          {vue === 'matiere' && (
            <TableauMatiere matiere={matiere} lignes={lignesMatiere} loading={parMatiere.isLoading} legende={legende} />
          )}
          {vue === 'ue' && (
            <TableauUe ue={ue} lignes={parUe.data?.lignes ?? []} loading={parUe.isLoading} legende={legende} />
          )}
          {vue === 'semestre' && (
            <TableauSemestre
              formation={parUe.data?.formation.intitule ?? formation?.libelle}
              semestre={session?.semestre}
              ues={parUe.data?.ues ?? []}
              lignes={parUe.data?.lignes ?? []}
              loading={parUe.isLoading}
              legende={legende}
            />
          )}
        </>
      )}
    </>
  );
}
