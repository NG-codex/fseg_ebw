import type { Enseignant } from '@fseg/contrats';
import { Button, TextInput } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useEnseignants } from '../../api/enseignants';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { TableauListe } from '../../components/TableauListe';
import { useUrlModal } from '../../components/useUrlModal';
import { useAnnee } from '../../context/annee';
import { SiDroit } from '../../droits/SiDroit';
import { useDroits } from '../../droits/useDroits';
import { formatNumber } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import { correspondRecherche } from './doublonEnseignant';
import classes from './e19.module.css';
import { EnseignantFenetre } from './EnseignantFenetre';
import { heures, nomComplet } from './libelles';
import { OngletsE19 } from './OngletsE19';

/**
 * É-19 — teachers of the faculty and their load for the year (mockups V10 and V48). Print, Excel export and head
 * counts wait for the backend (no route yet).
 */
export function PageEnseignants() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { annee } = useAnnee();
  const { data: enseignants = [], isLoading } = useEnseignants(annee?.id);
  const detail = useUrlModal('detail');
  const nouveau = useUrlModal('nouveau');
  const [recherche, setRecherche] = useState('');
  const [highlighted, setHighlighted] = useState<string | null>(null);

  const filtres = useMemo(
    () =>
      enseignants
        .filter((e) => correspondRecherche(recherche, [e.nom, e.prenoms, e.code, e.grade, e.departement]))
        .sort((a, b) => nomComplet(a).localeCompare(nomComplet(b))),
    [enseignants, recherche],
  );
  const actifs = enseignants.filter((e) => e.actif).length;

  const columns = useMemo<ColumnDef<Enseignant, unknown>[]>(
    () => [
      {
        id: 'nom',
        accessorFn: nomComplet,
        header: t('e19.enseignants.colonnes.nom'),
        cell: ({ row }) => (
          <span className={classes.nomComplet}>
            <strong className={classes.nom}>{row.original.nom}</strong> {row.original.prenoms}
          </span>
        ),
      },
      {
        accessorKey: 'grade',
        header: t('e19.enseignants.colonnes.grade'),
        cell: ({ row }) => row.original.grade ?? '—',
      },
      {
        accessorKey: 'departement',
        header: t('e19.enseignants.colonnes.departement'),
        cell: ({ row }) => row.original.departement ?? '—',
      },
      {
        accessorKey: 'telephone',
        header: t('e19.enseignants.colonnes.telephone'),
        cell: ({ row }) => <span className={classes.nowrap}>{row.original.telephone ?? '—'}</span>,
      },
      {
        accessorKey: 'matieres',
        header: t('e19.enseignants.colonnes.matieres'),
        meta: { alignRight: true },
        cell: ({ row }) => formatNumber(row.original.matieres),
      },
      {
        id: 'volume',
        accessorFn: (e) => Number(e.volumeHoraire ?? 0),
        header: t('e19.enseignants.colonnes.volume'),
        meta: { alignRight: true },
        cell: ({ row }) => (
          <strong className={classes.nowrap}>{heures(row.original.volumeHoraire, t('e19.unites.heure'))}</strong>
        ),
      },
      {
        id: 'compte',
        accessorFn: (e) => !!e.compte,
        header: t('e19.enseignants.colonnes.compte'),
        cell: ({ row }) => (
          <StatusBadge tone={row.original.compte ? 'success' : 'warning'}>
            {t(row.original.compte ? 'commun.oui' : 'commun.non')}
          </StatusBadge>
        ),
      },
      {
        accessorKey: 'actif',
        header: t('e19.enseignants.colonnes.statut'),
        cell: ({ row }) => (
          <StatusBadge tone={row.original.actif ? 'success' : 'danger'}>
            {t(row.original.actif ? 'e19.enseignants.actif' : 'e19.enseignants.desactive')}
          </StatusBadge>
        ),
      },
    ],
    [t],
  );

  const selectionne = enseignants.find((e) => e.id === detail.value) ?? null;

  return (
    <>
      <PageHeader
        title={t('e19.enseignants.titre')}
        subtitle={
          isLoading
            ? undefined
            : t('e19.enseignants.sousTitre', {
                count: enseignants.length,
                n: formatNumber(enseignants.length),
                actifs: formatNumber(actifs),
              })
        }
        breadcrumbs={[{ label: t('menu.parametrage') }, { label: t('e19.enseignants.titre') }]}
        actions={
          <SiDroit fonction="F-49" niveau="E">
            <Button leftSection={<Icon name="person_add" size={20} />} onClick={() => nouveau.open()}>
              {t('e19.enseignants.nouveau')}
            </Button>
          </SiDroit>
        }
      />
      <OngletsE19 />
      <TableauListe
        ariaLabel={t('e19.enseignants.titre')}
        filters={
          <TextInput
            className={classes.recherche}
            leftSection={<Icon name="search" size={18} />}
            placeholder={t('e19.enseignants.recherche')}
            aria-label={t('e19.enseignants.recherche')}
            value={recherche}
            onChange={(e) => setRecherche(e.currentTarget.value)}
          />
        }
        columns={columns}
        data={filtres}
        getRowId={(e) => e.id}
        loading={isLoading}
        onRowClick={(e) => detail.open(e.id)}
        selectedRowId={detail.value}
        highlightedRowId={highlighted}
        empty={
          recherche
            ? { title: t('commun.liste.videFiltre') }
            : {
                title: t('e19.enseignants.vide.titre'),
                text: t('e19.enseignants.vide.texte'),
                action: can('F-49', 'E') ? (
                  <Button
                    variant="default"
                    leftSection={<Icon name="person_add" size={18} />}
                    onClick={() => nouveau.open()}
                  >
                    {t('e19.enseignants.nouveau')}
                  </Button>
                ) : undefined,
              }
        }
      />
      <EnseignantFenetre
        enseignant={nouveau.opened ? null : selectionne}
        enseignants={enseignants}
        opened={nouveau.opened || (detail.opened && selectionne !== null)}
        onClose={() => (nouveau.opened ? nouveau.close() : detail.close())}
        onSaved={(id) => setHighlighted(id)}
        onVoir={(id) => {
          nouveau.close();
          detail.open(id);
        }}
      />
    </>
  );
}
