import { Button } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useEtudiants, type FicheEtudiant as Fiche } from '../../api/etudiants';
import { Icon } from '../../components/Icon';
import { ModalError } from '../../components/ModalError';
import { notifySuccess } from '../../components/notifications';
import { TableauListe } from '../../components/TableauListe';
import { useUrlModal } from '../../components/useUrlModal';
import { useAnnee } from '../../context/annee';
import { SiDroit } from '../../droits/SiDroit';
import { useDroits } from '../../droits/useDroits';
import { formatNumber } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import classes from './e06.module.css';
import { FenetreFicheEtudiant } from './FenetreFicheEtudiant';
import { FiltresEtudiants } from './FiltresEtudiants';
import { nomComplet } from './libelles';
import { SaisieSecours } from './SaisieSecours';
import { useColonnesEtudiants } from './useColonnesEtudiants';
import { useFiltresEtudiants } from './useFiltresEtudiants';

/**
 * É-06 — students (V16): searchable list; the record (V17) opens in a large window over the list (DA-55,
 * `?detail=<id>` or `/etudiants/:id`), « Previous » and « Next » follow the rows of the page in the order shown;
 * the emergency entry (V49) at `/etudiants/nouveau-secours`.
 */
export function PageEtudiants() {
  const { t } = useTranslation();
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { annees, label } = useAnnee();
  const filtres = useFiltresEtudiants();
  const { recherche, actifs, set } = filtres;
  const { data, isLoading, isPlaceholderData, error } = useEtudiants(recherche, true);
  const anneeLibelle = annees.find((a) => a.id === recherche.annee)?.libelle ?? label;
  const { can } = useDroits();
  const voitPaiements = can('F-14') || !!data?.elements.some((e) => e.paiement);
  const detail = useUrlModal('detail');
  const [nouveau, setNouveau] = useState<string | null>(null);

  const [, setParams] = useSearchParams();
  const ficheId = id ?? detail.value;
  const columns = useColonnesEtudiants(anneeLibelle, voitPaiements);
  const secours = location.pathname.endsWith('/nouveau-secours');
  const versListe = () => navigate({ pathname: '/etudiants', search: location.search });
  const fermerFiche = () =>
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.delete('detail');
      next.delete('onglet');
      return next;
    });
  const fermer = () => (id ? navigate('/etudiants') : fermerFiche());
  const ids = data?.elements.map((e) => e.id) ?? [];
  const position = ficheId ? ids.indexOf(ficheId) : -1;
  const vers = (cible: string | undefined) => (cible ? () => detail.open(cible) : undefined);
  const navigation =
    position >= 0
      ? {
          position: position + 1,
          total: ids.length,
          precedent: vers(ids[position - 1]),
          suivant: vers(ids[position + 1]),
        }
      : undefined;
  const apresSecours = (etudiant: Fiche) => {
    notifySuccess(t('e06.secours.succes', { nom: nomComplet(etudiant.identite), matricule: etudiant.matricule }));
    setNouveau(etudiant.id);
    navigate({ pathname: '/etudiants', search: `?detail=${etudiant.id}` });
  };

  const importer = (
    <SiDroit fonction="F-07" niveau="E">
      <Button
        component={Link}
        to="/imports/nouveau?type=ETUDIANTS"
        variant="default"
        leftSection={<Icon name="upload_file" size={18} />}
      >
        {t('e06.actions.importer')}
      </Button>
    </SiDroit>
  );

  return (
    <div className={classes.page}>
      <PageHeader
        title={t('e06.titre')}
        subtitle={
          data &&
          t(actifs ? 'e06.sousTitreFiltre' : 'e06.sousTitre', {
            count: data.total,
            n: formatNumber(data.total),
            inscrits: formatNumber(data.inscrits ?? data.total),
            annee: anneeLibelle ?? '',
          })
        }
        breadcrumbs={[{ label: t('e06.titre') }]}
        actions={
          <>
            {importer}
            <SiDroit fonction="F-08bis" niveau="E">
              <Button
                leftSection={<Icon name="person_add" size={18} />}
                onClick={() => navigate({ pathname: '/etudiants/nouveau-secours', search: location.search })}
              >
                {t('e06.actions.secours')}
              </Button>
            </SiDroit>
          </>
        }
      />
      <ModalError error={error} />
      <TableauListe
        ariaLabel={t('e06.liste')}
        filters={<FiltresEtudiants filtres={filtres} />}
        columns={columns}
        data={data?.elements ?? []}
        getRowId={(e) => e.id}
        loading={isLoading}
        refreshing={isPlaceholderData}
        empty={
          actifs
            ? { title: t('commun.liste.videFiltre') }
            : { title: t('e06.vide.titre'), text: t('e06.vide.texte'), action: importer }
        }
        pagination={
          data
            ? { total: data.total, page: recherche.page ?? 1, onPageChange: (p) => set('page', String(p)) }
            : undefined
        }
        onRowClick={(e) => detail.open(e.id)}
        selectedRowId={ficheId}
        highlightedRowId={nouveau}
      />
      <FenetreFicheEtudiant id={ficheId} onClose={fermer} anneeLibelle={anneeLibelle} navigation={navigation} />
      <SaisieSecours opened={secours} onClose={versListe} onCreated={apresSecours} />
    </div>
  );
}
