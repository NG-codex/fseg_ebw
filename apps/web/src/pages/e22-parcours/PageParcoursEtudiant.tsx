import { Select } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useEtudiant } from '../../api/etudiants';
import { useProgramme } from '../../api/parcours';
import { Banner } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { ActionsProgramme } from './ActionsProgramme';
import { ContenuParcours } from './ContenuParcours';
import classes from './e22.module.css';
import { nomEtudiant } from './libelles';
import { PanneauAcquis } from './PanneauAcquis';
import { useSousTitre } from './useSousTitre';

/**
 * É-22 — study record and programme of one student (V26): `/etudiants/:id/parcours?inscription=<id>`. The programme
 * (`GET /inscriptions/{id}/programme`) is read with F-58 L only; the page also opens with F-59 or F-60 (acquired
 * credits, `GET /etudiants/{id}/acquis`): without F-58 the programme is not asked for and only the acquired panel shows.
 */
export function PageParcoursEtudiant() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const lireProgramme = can('F-58');
  const { id } = useParams();
  const { label } = useAnnee();
  const [params, setParams] = useSearchParams();
  const { data: etudiant, isLoading, error } = useEtudiant(id);
  const inscriptions = [...(etudiant?.inscriptions ?? [])].sort((a, b) => b.annee.localeCompare(a.annee));
  const inscription =
    inscriptions.find((i) => i.id === params.get('inscription')) ??
    inscriptions.find((i) => i.annee === (params.get('annee') ?? label)) ??
    inscriptions[0];
  const {
    data: programme,
    error: erreurProgramme,
    isLoading: chargeProgramme,
  } = useProgramme(inscription?.id, lireProgramme);
  const sousTitre = useSousTitre(programme, etudiant?.matricule);
  const nom = etudiant ? nomEtudiant(etudiant.identite) : '';

  return (
    <div className={classes.page}>
      <PageHeader
        title={nom ? t('e22.etudiant.titre', { nom }) : t('e22.etudiant.filAriane')}
        subtitle={sousTitre}
        breadcrumbs={[
          { label: t('e06.titre'), to: '/etudiants' },
          ...(nom ? [{ label: nom, to: id ? `/etudiants/${id}` : undefined }] : []),
          { label: t('e22.etudiant.filAriane') },
        ]}
        actions={
          <>
            {inscriptions.length > 1 && (
              <Select
                size="sm"
                w={130}
                aria-label={t('e22.etudiant.annee')}
                data={inscriptions.map((i) => ({ value: i.id, label: i.annee }))}
                value={inscription?.id ?? null}
                onChange={(v) => v && setParams({ inscription: v }, { replace: true })}
                allowDeselect={false}
              />
            )}
            {programme && inscription && <ActionsProgramme programme={programme} nom={nom} annee={inscription.annee} />}
          </>
        }
      />
      <ModalError error={error ?? erreurProgramme} />
      {(isLoading || chargeProgramme) && <Loading />}
      {programme && etudiant && inscription && (
        <ContenuParcours programme={programme} etudiantId={etudiant.id} inscription={inscription} />
      )}
      {!lireProgramme && etudiant && inscription && (
        <>
          <Banner tone="info">{t('e22.etudiant.sansProgramme')}</Banner>
          <PanneauAcquis etudiantId={etudiant.id} enCours={inscription} />
        </>
      )}
      {etudiant && !inscription && (
        <>
          <EmptyState title={t('e22.etudiant.sansInscription')} text={t('e22.etudiant.sansInscriptionTexte')} />
          <PanneauAcquis etudiantId={etudiant.id} />
        </>
      )}
    </div>
  );
}
