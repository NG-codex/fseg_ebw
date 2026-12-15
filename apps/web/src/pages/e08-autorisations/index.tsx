import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { exportAutorisations, useAutorisations } from '../../api/inscriptions';
import { useFormations } from '../../api/referentiel';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Banner } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { formationLabel } from '../../components/formationLabel';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { notifyError } from '../../components/notifications';
import { useUrlModal } from '../../components/useUrlModal';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { formatAmount } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import { DetailAutorisation } from './DetailAutorisation';
import { FiltresAutorisations } from './FiltresAutorisations';
import { ListesAutorisations, type OngletAutorisations } from './ListesAutorisations';
import classes from './PageAutorisations.module.css';

/**
 * É-08 Autorisations à composer (`/inscriptions/autorisations`): per semester and formation, students allowed and not
 * allowed to sit (RG-08, RG-09, RG-29), computed by the server from VALIDE payments. Filters and tab in the address;
 * `?detail=<inscription>` opens a student (rule 9).
 */
export function PageAutorisations() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { annee } = useAnnee();
  const [params, setParams] = useSearchParams();
  const detail = useUrlModal('detail');
  const { data: formations = [], isLoading: formationsLoading } = useFormations(annee?.id);

  const semestre = params.get('semestre') === '2' ? 2 : 1;
  const onglet: OngletAutorisations = params.get('onglet') === 'non-autorises' ? 'non-autorises' : 'autorises';
  const triees = [...formations].sort(
    (a, b) =>
      a.niveau.ordre - b.niveau.ordre ||
      (a.specialite?.code ?? a.filiere.code).localeCompare(b.specialite?.code ?? b.filiere.code),
  );
  const formation = triees.find((f) => f.id === params.get('formation')) ?? triees[0];
  const {
    data: liste,
    isLoading,
    error,
  } = useAutorisations({ annee: annee?.id, semestre, formation: formation?.id }, !!formation);

  const setParam = (name: string, value: string | null) =>
    setParams((p) => {
      const next = new URLSearchParams(p);
      if (value === null) next.delete(name);
      else next.set(name, value);
      return next;
    });

  const exporter = useMutation({
    mutationFn: () => exportAutorisations({ annee: annee?.id, semestre, formation: formation?.id }),
    onError: notifyError,
  });
  const raisonExport = !liste
    ? t('e08.raisons.aucuneListe')
    : liste.elements.length === 0
      ? t('e08.raisons.listeVide')
      : null;
  const ligneOuverte = liste?.elements.find((l) => l.inscriptionId === detail.value);

  return (
    <>
      <PageHeader
        title={t('e08.titre')}
        subtitle={
          liste &&
          formation &&
          t('e08.sousTitre', {
            count: liste.elements.length,
            formation: formationLabel(formation),
            semestre: liste.semestre,
            seuil: formatAmount(liste.seuil),
          })
        }
        breadcrumbs={[
          { label: t('e07.titre'), to: can('F-14') ? '/inscriptions' : undefined },
          { label: t('e08.titre') },
        ]}
        actions={
          <>
            {/* The server exports the lists in Excel only (no PDF edition of the lists yet). */}
            <ActionDesactivee
              leftSection={<Icon name="download" size={18} />}
              reason={raisonExport}
              loading={exporter.isPending}
              onClick={() => exporter.mutate()}
            >
              {t('e08.actions.exporter')}
            </ActionDesactivee>
          </>
        }
      />
      <section className={classes.card}>
        <FiltresAutorisations
          formations={formations}
          semestre={semestre}
          formation={formation}
          onSemestre={(s) => setParam('semestre', String(s))}
          onFormation={(id) => setParam('formation', id)}
        />
        {formationsLoading || isLoading ? (
          <Loading />
        ) : error ? (
          <div className={classes.banner}>
            <Banner tone="danger">{errorMessage(error)}</Banner>
          </div>
        ) : !formation ? (
          <EmptyState icon="school" title={t('e08.vide.formations')} text={t('e08.vide.formationsTexte')} />
        ) : (
          liste && (
            <ListesAutorisations
              liste={liste}
              onglet={onglet}
              onOnglet={(o) => setParam('onglet', o === 'autorises' ? null : o)}
              onOpen={(l) => detail.open(l.inscriptionId)}
            />
          )
        )}
      </section>
      {ligneOuverte && <DetailAutorisation ligne={ligneOuverte} semestre={semestre} onClose={detail.close} />}
    </>
  );
}
