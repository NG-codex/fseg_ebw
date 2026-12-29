import { ActionIcon, Button, Group, Skeleton, VisuallyHidden } from '@mantine/core';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useDroits } from '../droits/useDroits';
import { DefilementTableau } from './DefilementTableau';
import { EmptyState } from './EmptyState';
import { EtatErreur } from './EtatErreur';
import { Icon } from './Icon';
import classes from './TableauListe.module.css';
import { useColonnesFigees } from './useColonnesFigees';

/** 50 rows per page (common frame, TableauListe). */
export const PAGE_SIZE = 50;

type Props<T> = {
  columns: ColumnDef<T, unknown>[];
  data: T[];
  getRowId: (row: T) => string;
  title?: ReactNode;
  /** Text right of the title ("6 accounts · 4 active"). */
  count?: ReactNode;
  /** Filter bar under the title (search, lists, chips). */
  filters?: ReactNode;
  /** Actions on the right of the title bar. */
  actions?: ReactNode;
  /** First load: grey rows stand in for the rows, under the real column headers. */
  loading?: boolean;
  /** Reload with the previous rows still shown (filter, page): they are dimmed until the new ones arrive. */
  refreshing?: boolean;
  /** Empty-list message and the action that fills it (rule 6). */
  empty?: { title: string; text?: string; action?: ReactNode };
  /**
   * Load failure (the query's `error`): shown in place of the empty state, never both. With rows still shown (a
   * reload failed), a banner above them says they may be out of date.
   */
  error?: unknown;
  /** Sends the load again (the query's `refetch`): "Try again" next to the error. */
  onRetry?: () => void;
  /** Server-side pagination: total and current page (from 1). Absent: every row is shown. */
  pagination?: { total: number; page: number; onPageChange: (page: number) => void };
  onRowClick?: (row: T) => void;
  selectedRowId?: string | null;
  /** Row just created or changed, highlighted for 3 seconds (rule 9). */
  highlightedRowId?: string | null;
  /** Excel export, shown only with the F-44 right. */
  onExport?: () => void;
  striped?: boolean;
  /** Narrower cell margins, for lists with many columns (journal). */
  dense?: boolean;
  ariaLabel?: string;
};

/**
 * Paginated design-system list: sorting, filters, Excel export (F-44), clickable row opening its modal (rule 9).
 * The column headers stay in view under the application header while the rows scroll; a list wider than its card
 * scrolls sideways. A load failure shows the error and "Try again", not an empty list.
 */
export function TableauListe<T>({
  columns,
  data,
  getRowId,
  title,
  count,
  filters,
  actions,
  loading,
  refreshing = false,
  empty,
  error,
  onRetry,
  pagination,
  onRowClick,
  selectedRowId,
  highlightedRowId,
  onExport,
  striped = false,
  dense = false,
  ariaLabel,
}: Props<T>) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  useEffect(() => {
    if (!highlightedRowId) return;
    setHighlighted(highlightedRowId);
    const timer = setTimeout(() => setHighlighted(null), 3000);
    return () => clearTimeout(timer);
  }, [highlightedRowId]);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId: (row) => getRowId(row),
  });

  const exportRows = onExport && can('F-44') ? onExport : undefined;

  // Columns kept in view on the right when the table scrolls sideways (`meta.figee`, test report 6.29-a and 8.0-d).
  const tableRef = useRef<HTMLTableElement>(null);
  const figees = table
    .getVisibleLeafColumns()
    .filter((c) => c.columnDef.meta?.figee)
    .map((c) => c.id);
  useColonnesFigees(tableRef, figees.length);
  const figee = (columnId: string): { className: string; style?: CSSProperties; 'data-figee'?: true } => {
    const rang = figees.indexOf(columnId);
    if (rang < 0) return { className: '' };
    return {
      className: [classes.figee, rang === 0 ? classes.figeeBord : ''].join(' '),
      style: { right: `var(--figee-${rang}, 0px)` },
      'data-figee': true,
    };
  };
  const first = pagination ? (pagination.page - 1) * PAGE_SIZE + 1 : 1;
  const last = pagination ? Math.min(pagination.page * PAGE_SIZE, pagination.total) : data.length;

  const entete = (
    <thead>
      {table.getHeaderGroups().map((group) => (
        <tr key={group.id}>
          {group.headers.map((header) => {
            const direction = header.column.getIsSorted();
            const meta = header.column.columnDef.meta;
            const f = figee(header.column.id);
            return (
              <th
                key={header.id}
                scope="col"
                className={[meta?.alignRight ? classes.right : '', f.className].join(' ').trim() || undefined}
                aria-sort={direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : undefined}
                style={{ width: meta?.width, ...f.style }}
                data-figee={f['data-figee']}
              >
                {header.isPlaceholder ? null : header.column.getCanSort() ? (
                  <button type="button" className={classes.sort} onClick={header.column.getToggleSortingHandler()}>
                    {flexRender(header.column.columnDef.header, header.getContext())}
                    {direction && <Icon name={direction === 'asc' ? 'arrow_upward' : 'arrow_downward'} size={14} />}
                  </button>
                ) : (
                  flexRender(header.column.columnDef.header, header.getContext())
                )}
              </th>
            );
          })}
        </tr>
      ))}
    </thead>
  );
  const tableClasses = [
    classes.table,
    striped ? classes.striped : '',
    dense ? classes.dense : '',
    onRowClick ? classes.clickable : '',
  ].join(' ');

  return (
    <section className={classes.card} aria-label={ariaLabel} aria-busy={loading || refreshing || undefined}>
      {(title || count || actions || exportRows) && (
        <div className={classes.bar}>
          <Group gap="sm">
            {title && <h2 className={classes.title}>{title}</h2>}
            {count && <span className={classes.count}>{count}</span>}
          </Group>
          <Group gap="sm">
            {actions}
            {exportRows && (
              <Button variant="default" size="xs" leftSection={<Icon name="download" size={16} />} onClick={exportRows}>
                {t('commun.actions.exporterExcel')}
              </Button>
            )}
          </Group>
        </div>
      )}
      {filters && <div className={classes.filters}>{filters}</div>}
      {loading ? (
        <DefilementTableau>
          <VisuallyHidden role="status">{t('commun.etats.chargement')}</VisuallyHidden>
          <table className={tableClasses} aria-hidden="true">
            {entete}
            <tbody>
              {Array.from({ length: 8 }, (_, i) => (
                <tr key={i}>
                  {table.getVisibleLeafColumns().map((column, j) => (
                    <td key={column.id}>
                      <Skeleton height={12} radius="xl" width={`${45 + ((i * 17 + j * 29) % 45)}%`} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </DefilementTableau>
      ) : error && data.length === 0 ? (
        <EtatErreur error={error} onRetry={onRetry} retrying={refreshing} />
      ) : data.length === 0 ? (
        <EmptyState title={empty?.title ?? t('commun.liste.vide')} text={empty?.text} action={empty?.action} />
      ) : (
        <>
          {error ? (
            <div className={classes.erreur}>
              <EtatErreur
                error={error}
                onRetry={onRetry}
                retrying={refreshing}
                compact
                title={t('commun.etatErreur.donneesAnciennes')}
              />
            </div>
          ) : null}
          <DefilementTableau>
            <table ref={tableRef} className={tableClasses}>
              {entete}
              <tbody className={refreshing ? classes.refreshing : undefined}>
                {table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className={[
                      row.id === selectedRowId ? classes.selected : '',
                      row.id === highlighted ? classes.highlighted : '',
                    ].join(' ')}
                    onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    onKeyDown={onRowClick ? (e) => e.key === 'Enter' && onRowClick(row.original) : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const f = figee(cell.column.id);
                      const droite = cell.column.columnDef.meta?.alignRight ? classes.right : '';
                      return (
                        <td
                          key={cell.id}
                          className={[droite, f.className].join(' ').trim() || undefined}
                          style={f.style}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </DefilementTableau>
        </>
      )}
      {pagination && pagination.total > PAGE_SIZE && (
        <div className={classes.footer}>
          <span>{t('commun.pagination.intervalle', { debut: first, fin: last, total: pagination.total })}</span>
          <Group gap={4}>
            <ActionIcon
              variant="default"
              aria-label={t('commun.pagination.pagePrecedente')}
              disabled={pagination.page <= 1}
              onClick={() => pagination.onPageChange(pagination.page - 1)}
            >
              <Icon name="chevron_left" size={18} />
            </ActionIcon>
            <ActionIcon
              variant="default"
              aria-label={t('commun.pagination.pageSuivante')}
              disabled={last >= pagination.total}
              onClick={() => pagination.onPageChange(pagination.page + 1)}
            >
              <Icon name="chevron_right" size={18} />
            </ActionIcon>
          </Group>
        </div>
      )}
    </section>
  );
}
