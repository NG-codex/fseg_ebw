import type { LotImportVue } from '@fseg/contrats';
import { Button } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useLotsImport } from '../../api/imports';
import { telechargerRapportParametrage } from '../../api/parametrage';
import { notifyError } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { TableauListe } from '../../components/TableauListe';
import { formatDateTime, formatNumber } from '../../i18n/formats';
import { elementsAppliques } from './analyse';
import classes from './e27.module.css';

type Props = {
  /** Number of loadings shown (the most recent), or every loading. */
  limite?: number;
  /** Reopens a loading still under analysis. */
  onOuvrir: (id: string) => void;
  /** The history page: its title and total are already in the page header. */
  sansTitre?: boolean;
};

/** History of the loadings (V50): date, author, file, year, result, report (`GET /imports?type=PARAMETRAGE`). */
export function HistoriqueChargements({ limite, onOuvrir, sansTitre = false }: Props) {
  const { t } = useTranslation();
  const { data = [], isLoading } = useLotsImport({ type: 'PARAMETRAGE' });
  const lots = useMemo(
    () => [...data].sort((a, b) => b.creeLe.localeCompare(a.creeLe)).slice(0, limite ?? data.length),
    [data, limite],
  );
  const columns = useMemo<ColumnDef<LotImportVue, unknown>[]>(
    () => [
      {
        id: 'date',
        header: t('e27.historique.date'),
        accessorFn: (l) => l.creeLe,
        cell: ({ row }) => <span className={classes.nowrap}>{formatDateTime(row.original.creeLe)}</span>,
      },
      { id: 'auteur', header: t('e27.historique.auteur'), accessorFn: (l) => l.auteur },
      { id: 'fichier', header: t('e27.historique.fichier'), accessorFn: (l) => l.nomFichier },
      { id: 'annee', header: t('e27.historique.annee'), accessorFn: (l) => l.parametrage?.annee.libelle ?? '—' },
      {
        id: 'resultat',
        header: t('e27.historique.resultat'),
        accessorFn: (l) => l.statut,
        cell: ({ row }) => {
          const l = row.original;
          if (l.statut === 'VALIDE') {
            const n = elementsAppliques(l);
            return (
              <StatusBadge tone="success">{t('e27.historique.applique', { count: n, n: formatNumber(n) })}</StatusBadge>
            );
          }
          if (l.statut === 'ABANDONNE')
            return <StatusBadge tone="neutral">{t('e27.historique.abandonne')}</StatusBadge>;
          return <StatusBadge tone="warning">{t('e27.historique.enAnalyse')}</StatusBadge>;
        },
      },
      {
        id: 'rapport',
        header: t('e27.historique.rapport'),
        enableSorting: false,
        meta: { alignRight: true },
        cell: ({ row }) => (
          <Button
            size="compact-sm"
            variant="subtle"
            onClick={(e) => {
              e.stopPropagation();
              telechargerRapportParametrage(row.original).catch(notifyError);
            }}
          >
            {t('e27.historique.rapport')}
          </Button>
        ),
      },
    ],
    [t],
  );

  return (
    <TableauListe
      title={sansTitre ? undefined : t('e27.historique.titre')}
      count={sansTitre ? undefined : t('e27.historique.compte', { count: data.length, n: formatNumber(data.length) })}
      actions={
        limite !== undefined && data.length > limite ? (
          <Button component={Link} to="/parametrage/fichier/historique" size="xs" variant="subtle">
            {t('e27.historique.tout')}
          </Button>
        ) : undefined
      }
      ariaLabel={t('e27.historique.titre')}
      columns={columns}
      data={lots}
      getRowId={(l) => l.id}
      loading={isLoading}
      onRowClick={(l) => l.statut === 'ANALYSE' && onOuvrir(l.id)}
      empty={{ title: t('e27.historique.vide') }}
    />
  );
}
