import type { LotImportVue, TypeImportDisponible } from '@fseg/contrats';
import { Button, SegmentedControl, Select } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useLotsImport, type StatutImport } from '../../api/imports';
import { Icon } from '../../components/Icon';
import { ModalError } from '../../components/ModalError';
import { StatusBadge, type Tone } from '../../components/StatusBadge';
import { TableauListe } from '../../components/TableauListe';
import { useDroits } from '../../droits/useDroits';
import { formatDateTime, formatNumber } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import classes from './e05.module.css';
import { TYPES_HISTORIQUE, TYPES_IMPORT, typeDepuisUrl } from './typesImport';

const TON_STATUT: Record<StatutImport, Tone> = { ANALYSE: 'warning', VALIDE: 'success', ABANDONNE: 'neutral' };
const STATUTS: StatutImport[] = ['ANALYSE', 'VALIDE', 'ABANDONNE'];

/** É-05 — history of the imports (`/imports`): one line per uploaded file; a line reopens the wizard. */
export function PageHistoriqueImports() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const type = typeDepuisUrl(params.get('type')) ?? undefined;
  const statutParam = params.get('statut');
  const statut = STATUTS.find((s) => s === statutParam);
  const { data, isLoading, error } = useLotsImport({ type, statut });
  const peutImporter = TYPES_IMPORT.some((ty) => can(ty.fonction, 'E'));

  const setFiltre = (key: string, value: string | null) =>
    setParams((p) => {
      const next = new URLSearchParams(p);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });

  const columns = useMemo<ColumnDef<LotImportVue, unknown>[]>(
    () => [
      {
        id: 'creeLe',
        header: t('e05.historique.colonnes.date'),
        accessorFn: (l) => l.creeLe,
        cell: ({ row }) => <span className={classes.nowrap}>{formatDateTime(row.original.creeLe)}</span>,
      },
      { id: 'type', header: t('e05.historique.colonnes.type'), accessorFn: (l) => t(`e05.types.${l.type}`) },
      { id: 'fichier', header: t('e05.historique.colonnes.fichier'), accessorFn: (l) => l.nomFichier },
      {
        id: 'lignes',
        header: t('e05.historique.colonnes.lignes'),
        accessorFn: (l) => l.lignes,
        cell: ({ row }) => formatNumber(row.original.lignes),
        meta: { alignRight: true },
      },
      {
        id: 'acceptees',
        header: t('e05.historique.colonnes.acceptees'),
        accessorFn: (l) => l.acceptees,
        cell: ({ row }) => formatNumber(row.original.acceptees),
        meta: { alignRight: true },
      },
      {
        id: 'rejetees',
        header: t('e05.historique.colonnes.rejetees'),
        accessorFn: (l) => l.rejetees,
        cell: ({ row }) => formatNumber(row.original.rejetees),
        meta: { alignRight: true },
      },
      {
        id: 'statut',
        header: t('e05.historique.colonnes.statut'),
        accessorFn: (l) => l.statut,
        cell: ({ row }) => (
          <StatusBadge tone={TON_STATUT[row.original.statut]}>
            {t(`e05.historique.statuts.${row.original.statut}`)}
          </StatusBadge>
        ),
      },
      { id: 'auteur', header: t('e05.historique.colonnes.auteur'), accessorFn: (l) => l.auteur },
      {
        id: 'valideLe',
        header: t('e05.historique.colonnes.valideLe'),
        accessorFn: (l) => l.valideLe ?? '',
        cell: ({ row }) => (
          <span className={classes.nowrap}>{row.original.valideLe ? formatDateTime(row.original.valideLe) : '—'}</span>
        ),
      },
    ],
    [t],
  );

  const nouveau = peutImporter && (
    <Button component={Link} to="/imports/nouveau" leftSection={<Icon name="upload_file" size={18} />}>
      {t('e05.historique.nouveau')}
    </Button>
  );

  return (
    <>
      <PageHeader
        title={t('e05.historique.titre')}
        subtitle={data && t('e05.historique.sousTitre', { count: data.length, n: formatNumber(data.length) })}
        breadcrumbs={[{ label: t('menu.etudiants'), to: '/etudiants' }, { label: t('e05.historique.titre') }]}
        actions={nouveau}
      />
      <ModalError error={error} />
      <TableauListe
        ariaLabel={t('e05.historique.aria')}
        filters={
          <div className={classes.filtres}>
            <Select
              aria-label={t('e05.historique.filtres.type')}
              placeholder={t('e05.historique.filtres.tousTypes')}
              data={TYPES_HISTORIQUE.map((ty) => ({ value: ty, label: t(`e05.types.${ty}`) }))}
              value={type ?? null}
              onChange={(v) => setFiltre('type', v as TypeImportDisponible | null)}
              clearable
              w={240}
            />
            <SegmentedControl
              size="xs"
              classNames={{ root: classes.segments, label: classes.segmentLabel }}
              aria-label={t('e05.historique.filtres.statut')}
              data={[
                { value: '', label: t('e05.historique.filtres.tousStatuts') },
                ...STATUTS.map((s) => ({ value: s, label: t(`e05.historique.statuts.${s}`) })),
              ]}
              value={statut ?? ''}
              onChange={(v) => setFiltre('statut', v || null)}
            />
          </div>
        }
        columns={columns}
        data={data ?? []}
        getRowId={(l) => l.id}
        loading={isLoading}
        empty={{
          title: type || statut ? t('commun.liste.videFiltre') : t('e05.historique.vide.titre'),
          text: type || statut ? undefined : t('e05.historique.vide.texte'),
          action: type || statut ? undefined : nouveau || undefined,
        }}
        onRowClick={(l) =>
          navigate(
            l.type === 'PARAMETRAGE'
              ? `/parametrage/fichier?lot=${l.id}`
              : `/imports/nouveau?type=${l.type}&lot=${l.id}`,
          )
        }
      />
    </>
  );
}
