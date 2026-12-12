import type { EtablissementVersion } from '@fseg/contrats';
import { Button } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../components/StatusBadge';
import { TableauListe } from '../../components/TableauListe';
import { dateEffet, statutAffiche, TONS_STATUT } from './statutsVersion';

/** History of the versions (version, effective date, author, approved by, status, "View"). */
export function HistoriqueVersions({
  versions,
  onVoir,
}: {
  versions: EtablissementVersion[];
  onVoir: (id: string) => void;
}) {
  const { t } = useTranslation();
  const enVigueur = versions.find((v) => v.enVigueur);
  const columns = useMemo<ColumnDef<EtablissementVersion, unknown>[]>(
    () => [
      {
        id: 'version',
        header: t('e21.historique.version'),
        accessorFn: (v) => v.numero,
        cell: ({ row }) => `v${row.original.numero}`,
      },
      {
        id: 'dateEffet',
        header: t('e21.historique.dateEffet'),
        accessorFn: (v) => v.dateEffet,
        cell: ({ row }) => dateEffet(row.original.dateEffet),
      },
      { id: 'auteur', header: t('e21.historique.auteur'), accessorFn: (v) => v.creePar || '—' },
      { id: 'validePar', header: t('e21.historique.validePar'), accessorFn: (v) => v.validePar ?? '—' },
      {
        id: 'statut',
        header: t('e21.historique.statut'),
        accessorFn: (v) => statutAffiche(v, enVigueur),
        cell: ({ row }) => {
          const statut = statutAffiche(row.original, enVigueur);
          return <StatusBadge tone={TONS_STATUT[statut]}>{t(`e21.statuts.${statut}`)}</StatusBadge>;
        },
      },
      {
        id: 'voir',
        header: '',
        enableSorting: false,
        meta: { alignRight: true },
        cell: ({ row }) => (
          <Button size="xs" variant="default" onClick={() => onVoir(row.original.id)}>
            {t('e21.historique.voir')}
          </Button>
        ),
      },
    ],
    [t, onVoir, enVigueur],
  );
  return (
    <TableauListe
      columns={columns}
      data={versions}
      getRowId={(v) => v.id}
      title={t('e21.historique.titre')}
      empty={{ title: t('e21.historique.vide') }}
      onRowClick={(v) => onVoir(v.id)}
    />
  );
}
