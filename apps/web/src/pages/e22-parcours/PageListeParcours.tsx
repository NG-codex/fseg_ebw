import type { EtatProgramme } from '@fseg/contrats';
import { Select, Tabs } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useListeParcours } from '../../api/parcours';
import { EmptyState } from '../../components/EmptyState';
import { EtatErreur } from '../../components/EtatErreur';
import { Loading } from '../../components/Loading';
import { TableauListe } from '../../components/TableauListe';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { localized } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import { AcquisAValider } from './AcquisAValider';
import { BoutonGenererProgrammes } from './BoutonGenererProgrammes';
import { BoutonImprimerParcours } from './BoutonImprimerParcours';
import classes from './e22.module.css';
import { useColonnesParcours } from './useColonnesParcours';

const ETATS: EtatProgramme[] = ['A_GENERER', 'A_VALIDER', 'VALIDE'];

/**
 * É-22 list by level (`/parcours?niveau=`, F-58 L, mockups V25 and V53): one tab per level of the year, and in each
 * tab three separate tables, never a mixed list (criterion 7): repeating students of the level, debts on courses of
 * the level, conditional progressions to the next level. Filters (field, programme state) apply to the three tables.
 * "Print the level list" downloads the PDF built by the server; "Generate the programmes of the level" (F-58 E) builds
 * them in one call. Grouped validation is not offered yet.
 */
export function PageListeParcours() {
  const { t } = useTranslation();
  const { annee, label } = useAnnee();
  const { can } = useDroits();
  const [params, setParams] = useSearchParams();
  const demande = params.get('niveau') ?? undefined;
  const { data, isLoading, error, refetch, isFetching } = useListeParcours(annee?.id, demande);
  const [filiere, setFiliere] = useState<string | null>(null);
  const [etat, setEtat] = useState<string | null>(null);
  const colonnes = useColonnesParcours();

  const niveau = data?.niveau ?? null;
  const filtrer = <T extends { filiere: string; etatProgramme: EtatProgramme }>(lignes: T[]) =>
    lignes.filter((l) => (!filiere || l.filiere === filiere) && (!etat || l.etatProgramme === etat));
  const filieres = [
    ...new Set(
      [...(data?.redoublants ?? []), ...(data?.dettes ?? []), ...(data?.passages ?? [])].map((l) => l.filiere),
    ),
  ].sort();
  const compteurs = data?.compteurs;
  const sousTitre =
    niveau && compteurs
      ? t('e22.liste.sousTitre', {
          niveau: localized(niveau.libelle, niveau.libelleEn),
          annee: data.annee.libelle,
          redoublants: compteurs.redoublants,
          dettes: compteurs.dettes,
          aValider: compteurs.aValider,
        })
      : label;

  const contenu = () => {
    if (isLoading) return <Loading />;
    if (error && !data) return <EtatErreur error={error} onRetry={() => void refetch()} retrying={isFetching} />;
    if (!data || !niveau) return <EmptyState icon="route" title={t('e22.liste.aucunNiveau')} />;
    const limites = data.limitesDettes;
    return (
      <>
        <Tabs
          value={niveau.code}
          onChange={(v) => v && setParams({ niveau: v }, { replace: true })}
          keepMounted={false}
        >
          <Tabs.List aria-label={t('e22.liste.niveaux')}>
            {data.niveaux.map((n) => (
              <Tabs.Tab key={n.id} value={n.code}>
                {localized(n.libelle, n.libelleEn)}
              </Tabs.Tab>
            ))}
          </Tabs.List>
          <Tabs.Panel value={niveau.code} className={classes.page} mt="md">
            <div className={classes.filtres}>
              <Select
                size="sm"
                w={200}
                label={t('e22.liste.filtres.filiere')}
                placeholder={t('e22.liste.filtres.toutes')}
                data={filieres}
                value={filiere}
                onChange={setFiliere}
                clearable
              />
              <Select
                size="sm"
                w={200}
                label={t('e22.liste.filtres.etat')}
                placeholder={t('e22.liste.filtres.tous')}
                data={ETATS.map((e) => ({ value: e, label: t(`e22.etats.${e}`) }))}
                value={etat}
                onChange={setEtat}
                clearable
              />
            </div>
            <TableauListe
              title={t('e22.liste.sections.redoublants.titre')}
              count={t('e22.liste.effectif', { count: compteurs!.redoublants })}
              columns={colonnes.redoublants}
              data={filtrer(data.redoublants)}
              getRowId={(r) => r.inscriptionId}
              refreshing={isFetching}
              empty={{ title: t('e22.liste.sections.redoublants.vide') }}
              ariaLabel={t('e22.liste.sections.redoublants.titre')}
            />
            <TableauListe
              title={t('e22.liste.sections.dettes.titre')}
              count={t('e22.liste.effectif', { count: compteurs!.dettes })}
              columns={colonnes.dettes}
              data={filtrer(data.dettes)}
              getRowId={(r) => r.inscriptionId}
              refreshing={isFetching}
              empty={{ title: t('e22.liste.sections.dettes.vide') }}
              ariaLabel={t('e22.liste.sections.dettes.titre')}
            />
            <TableauListe
              title={t('e22.liste.sections.passages.titre')}
              count={
                limites.maxUe !== null || limites.maxCredits !== null
                  ? t('e22.liste.effectifLimites', {
                      count: compteurs!.passages,
                      ue: limites.maxUe ?? '-',
                      credits: limites.maxCredits ?? '-',
                    })
                  : t('e22.liste.effectif', { count: compteurs!.passages })
              }
              columns={colonnes.passages}
              data={filtrer(data.passages)}
              getRowId={(r) => r.inscriptionId}
              refreshing={isFetching}
              empty={{ title: t('e22.liste.sections.passages.vide') }}
              ariaLabel={t('e22.liste.sections.passages.titre')}
            />
          </Tabs.Panel>
        </Tabs>
      </>
    );
  };

  return (
    <div className={classes.page}>
      <PageHeader
        title={t('e22.liste.titre')}
        subtitle={sousTitre}
        actions={
          annee && niveau ? (
            <>
              <BoutonImprimerParcours annee={annee.id} niveau={niveau.code} />
              {can('F-58', 'E') && annee.statut !== 'CLOTUREE' && (
                <BoutonGenererProgrammes annee={annee.id} niveau={niveau.id} />
              )}
            </>
          ) : undefined
        }
      />
      <AcquisAValider />
      {contenu()}
    </div>
  );
}
