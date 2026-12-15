import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/client';
import { formatTime } from '../i18n/formats';
import { GardeSortie } from './GardeSortie';
import classes from './GrilleSaisie.module.css';
import { Icon } from './Icon';

export type GridEditor =
  | { type: 'decimal' | 'text'; width?: number; placeholder?: string }
  | { type: 'select'; options: { value: string; label: string }[]; width?: number };

export type GridColumn<T> = {
  id: string;
  header: ReactNode;
  width?: number | string;
  alignRight?: boolean;
  /** Read-only cell holding a code (matricule, anonymity number): fixed-width face (v3). */
  code?: boolean;
  /** Read-only cell content. */
  render?: (row: T) => ReactNode;
  /** Editable cell. */
  editor?: GridEditor;
  /** Saved value of an editable cell ("" when empty). */
  value?: (row: T) => string;
  /** Translated error message, or null when the value is valid. */
  validate?: (value: string, row: T) => string | null;
  disabled?: (row: T) => boolean;
  ariaLabel?: (row: T) => string;
};

/** Changed values of one row, sent to `onSave`. */
export type GridChange = { rowId: string; values: Record<string, string> };

export type GrilleSaisieHandle = {
  /** Scrolls to a row and focuses its first editable cell; false if the row does not exist. */
  focusRow: (rowId: string) => boolean;
  /** Saves pending changes now (e.g. before "Terminer la saisie"); false when the save failed. */
  flush: () => Promise<boolean>;
};

type Status = { kind: 'idle' } | { kind: 'saving' } | { kind: 'saved'; at: Date } | { kind: 'error'; error: unknown };

type Props<T> = {
  rows: T[];
  getRowId: (row: T) => string;
  /** Row label used in error messages ("AN-0004: …"). */
  getRowLabel: (row: T) => string;
  columns: GridColumn<T>[];
  /** Saves valid changed rows, 800 ms after the last keystroke. Rejecting shows "Error — retry". */
  onSave: (changes: GridChange[]) => Promise<void>;
  readOnly?: boolean;
  /** Actions on the right of the footer ("Terminer la saisie"). */
  footer?: ReactNode;
  maxHeight?: number;
  ariaLabel?: string;
  saveDelay?: number;
  onPendingChange?: (pending: boolean) => void;
  ref?: Ref<GrilleSaisieHandle>;
};

/** Above this number of rows, only the visible rows are rendered. */
const VIRTUALIZE_FROM = 200;
const ROW_HEIGHT = 53;

/**
 * Editable bulk-entry grid (common component GrilleSaisie, mockups V27–V29): Enter = next row, Tab = next column,
 * validation while typing, invalid cell outlined in red with its message under the grid, automatic save 800 ms
 * after the last keystroke with a "Saved at hh:mm" / "Saving…" / "Error — retry" indicator above the grid, always
 * in view with the first error. While input is unsaved (typing, saving, failed save, invalid cell), leaving the page
 * or closing the tab asks first (GardeSortie). The only exception to rule 9 (modals): bulk entry happens in the
 * grid itself.
 */
export function GrilleSaisie<T>({
  rows,
  getRowId,
  getRowLabel,
  columns,
  onSave,
  readOnly = false,
  footer,
  maxHeight = 560,
  ariaLabel,
  saveDelay = 800,
  onPendingChange,
  ref,
}: Props<T>) {
  const { t } = useTranslation();
  const [edits, setEdits] = useState<Record<string, Record<string, string>>>({});
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [enAttente, setEnAttente] = useState(false);
  const pending = useRef(new Set<string>());
  // Set when the user chose to leave without saving: the save on unmount is skipped.
  const abandon = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inputs = useRef(new Map<string, HTMLInputElement | HTMLSelectElement>());
  const focusTarget = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const editsRef = useRef(edits);
  editsRef.current = edits;

  const editable = useMemo(() => columns.filter((c) => c.editor), [columns]);
  const rowIndex = useMemo(() => new Map(rows.map((r, i) => [getRowId(r), i])), [rows, getRowId]);

  const cellValue = useCallback(
    (row: T, column: GridColumn<T>) => edits[getRowId(row)]?.[column.id] ?? column.value?.(row) ?? '',
    [edits, getRowId],
  );
  const cellError = useCallback(
    (row: T, column: GridColumn<T>) => {
      const edited = edits[getRowId(row)]?.[column.id];
      return edited === undefined ? null : (column.validate?.(edited, row) ?? null);
    },
    [edits, getRowId],
  );

  // An edit equal to the saved value (after the parent reloaded the rows) is no longer an edit.
  useEffect(() => {
    setEdits((current) => {
      let changed = false;
      const next: typeof current = {};
      for (const [rowId, values] of Object.entries(current)) {
        const row = rows[rowIndex.get(rowId) ?? -1];
        const kept = Object.fromEntries(
          Object.entries(values).filter(([colId, v]) => {
            const column = columns.find((c) => c.id === colId);
            const same = !!row && !pending.current.has(rowId) && (column?.value?.(row) ?? '') === v;
            if (same) changed = true;
            return !same;
          }),
        );
        if (Object.keys(kept).length > 0) next[rowId] = kept;
      }
      return changed ? next : current;
    });
  }, [rows, rowIndex, columns]);

  /** Saves the valid pending rows; false when the save failed. */
  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    const changes: GridChange[] = [];
    for (const rowId of pending.current) {
      const row = rows[rowIndex.get(rowId) ?? -1];
      const values = editsRef.current[rowId];
      if (!row || !values) continue;
      const valid = Object.entries(values).every(
        ([colId, v]) => !columns.find((c) => c.id === colId)?.validate?.(v, row),
      );
      if (valid) changes.push({ rowId, values });
    }
    if (changes.length === 0) return true;
    changes.forEach((c) => pending.current.delete(c.rowId));
    onPendingChange?.(pending.current.size > 0);
    setEnAttente(pending.current.size > 0);
    setStatus({ kind: 'saving' });
    try {
      await onSave(changes);
      setStatus({ kind: 'saved', at: new Date() });
      return true;
    } catch (error) {
      changes.forEach((c) => pending.current.add(c.rowId));
      onPendingChange?.(true);
      setEnAttente(true);
      setStatus({ kind: 'error', error });
      return false;
    }
  }, [rows, rowIndex, columns, onSave, onPendingChange]);

  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(
    () => () => {
      if (!abandon.current) void flushRef.current();
    },
    [],
  );

  const change = (row: T, column: GridColumn<T>, value: string) => {
    const rowId = getRowId(row);
    setEdits((current) => ({ ...current, [rowId]: { ...current[rowId], [column.id]: value } }));
    pending.current.add(rowId);
    onPendingChange?.(true);
    setEnAttente(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), saveDelay);
  };

  const virtualized = rows.length > VIRTUALIZE_FROM;
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
    enabled: virtualized,
  });

  const key = (rowId: string, colId: string) => `${rowId}|${colId}`;
  const focusCell = useCallback(
    (index: number, colId: string) => {
      const row = rows[index];
      if (!row) return false;
      focusTarget.current = key(getRowId(row), colId);
      if (virtualized) virtualizer.scrollToIndex(index, { align: 'auto' });
      const element = inputs.current.get(focusTarget.current);
      if (element) {
        element.focus();
        if (element instanceof HTMLInputElement) element.select();
        focusTarget.current = null;
      }
      return true;
    },
    [rows, getRowId, virtualized, virtualizer],
  );
  // Focus requested on a row that was not rendered yet (virtualized grid).
  useLayoutEffect(() => {
    if (!focusTarget.current) return;
    const element = inputs.current.get(focusTarget.current);
    if (element) {
      element.focus();
      focusTarget.current = null;
    }
  });

  useImperativeHandle(
    ref,
    () => ({
      focusRow: (rowId: string) => {
        const index = rowIndex.get(rowId);
        const first = editable[0];
        return index !== undefined && !!first && focusCell(index, first.id);
      },
      flush,
    }),
    [rowIndex, editable, focusCell, flush],
  );

  const onKeyDown = (e: KeyboardEvent<HTMLElement>, index: number, colId: string, isSelect: boolean) => {
    const down = e.key === 'Enter' ? !e.shiftKey : !isSelect && e.key === 'ArrowDown';
    const up = e.key === 'Enter' ? e.shiftKey : !isSelect && e.key === 'ArrowUp';
    if (!down && !up) return;
    e.preventDefault();
    focusCell(index + (down ? 1 : -1), colId);
  };

  const tableColumns = useMemo<ColumnDef<T, unknown>[]>(
    () =>
      columns.map((c) => ({
        id: c.id,
        header: () => c.header,
        meta: { alignRight: c.alignRight, width: c.width },
      })),
    [columns],
  );
  const table = useReactTable({ data: rows, columns: tableColumns, getCoreRowModel: getCoreRowModel(), getRowId });

  const renderCell = (row: T, index: number, column: GridColumn<T>) => {
    if (!column.editor) return column.render?.(row);
    const rowId = getRowId(row);
    const error = cellError(row, column);
    const disabled = readOnly || column.disabled?.(row) === true;
    const common = {
      ref: (element: HTMLInputElement | HTMLSelectElement | null) => {
        if (element) inputs.current.set(key(rowId, column.id), element);
        else inputs.current.delete(key(rowId, column.id));
      },
      'aria-label': column.ariaLabel?.(row) ?? String(column.header),
      'aria-invalid': error ? true : undefined,
      'aria-describedby': error ? 'grille-saisie-erreur' : undefined,
      disabled,
      value: cellValue(row, column),
      style: column.editor.width ? { width: column.editor.width } : undefined,
    };
    if (column.editor.type === 'select')
      return (
        <select
          {...common}
          className={classes.select}
          onChange={(e) => change(row, column, e.currentTarget.value)}
          onKeyDown={(e) => onKeyDown(e, index, column.id, true)}
        >
          {column.editor.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    return (
      <input
        {...common}
        type="text"
        inputMode={column.editor.type === 'decimal' ? 'decimal' : undefined}
        autoComplete="off"
        placeholder={column.editor.placeholder}
        className={`${classes.input} ${error ? classes.inputInvalid : ''}`}
        onChange={(e) => change(row, column, e.currentTarget.value)}
        onKeyDown={(e) => onKeyDown(e, index, column.id, false)}
        onFocus={(e) => e.currentTarget.select()}
      />
    );
  };

  const invalides = useMemo(
    () => rows.reduce((n, row) => n + editable.filter((c) => cellError(row, c)).length, 0),
    [rows, editable, cellError],
  );
  const nonEnregistre = enAttente || invalides > 0 || status.kind === 'saving' || status.kind === 'error';

  const firstError = useMemo(() => {
    for (const row of rows)
      for (const column of editable) {
        const error = cellError(row, column);
        if (error) return `${getRowLabel(row)} : ${error}`;
      }
    return null;
  }, [rows, editable, cellError, getRowLabel]);

  const items = virtualized
    ? virtualizer.getVirtualItems()
    : rows.map((_, i) => ({ index: i, start: i * ROW_HEIGHT, end: (i + 1) * ROW_HEIGHT }));
  const paddingTop = virtualized && items.length > 0 ? items[0]!.start : 0;
  const paddingBottom = virtualized && items.length > 0 ? virtualizer.getTotalSize() - items[items.length - 1]!.end : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <GardeSortie
        actif={!readOnly && nonEnregistre}
        invalides={invalides}
        enregistrer={() => flush()}
        abandonner={() => {
          abandon.current = true;
          clearTimeout(timer.current);
        }}
      />
      <div className={classes.etat}>
        {firstError && (
          <p id="grille-saisie-erreur" role="alert" className={classes.error}>
            <Icon name="error" size={16} />
            <span>{firstError}</span>
          </p>
        )}
        <span aria-live="polite" className={classes.statusText}>
          {status.kind === 'saving' && t('commun.etats.enregistrement')}
          {status.kind === 'saved' && !enAttente && t('commun.etats.enregistreA', { heure: formatTime(status.at) })}
          {status.kind === 'error' && (
            <button
              type="button"
              className={classes.retry}
              onClick={() => void flush()}
              title={errorMessage(status.error)}
            >
              <Icon name="sync_problem" size={16} />
              {t('commun.etats.erreurReessayer')}
            </button>
          )}
        </span>
      </div>
      <div ref={scrollRef} className={classes.card} style={{ maxHeight }} role="region" aria-label={ariaLabel}>
        <table className={classes.table}>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th
                    key={header.id}
                    scope="col"
                    className={header.column.columnDef.meta?.alignRight ? classes.right : undefined}
                    style={{ width: header.column.columnDef.meta?.width }}
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {paddingTop > 0 && (
              <tr className={classes.spacer} aria-hidden="true">
                <td colSpan={columns.length} style={{ height: paddingTop }} />
              </tr>
            )}
            {items.map(({ index }) => {
              const row = rows[index]!;
              const invalid = editable.some((c) => cellError(row, c));
              return (
                <tr key={getRowId(row)} className={`${classes.row} ${invalid ? classes.invalid : ''}`}>
                  {columns.map((column) => (
                    <td
                      key={column.id}
                      className={[
                        column.alignRight ? classes.right : '',
                        column.editor ? '' : classes.label,
                        column.code ? classes.code : '',
                      ].join(' ')}
                    >
                      {renderCell(row, index, column)}
                    </td>
                  ))}
                </tr>
              );
            })}
            {paddingBottom > 0 && (
              <tr className={classes.spacer} aria-hidden="true">
                <td colSpan={columns.length} style={{ height: paddingBottom }} />
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {footer && (
        <div className={classes.footer}>
          <div className={classes.status}>{footer}</div>
        </div>
      )}
    </div>
  );
}
