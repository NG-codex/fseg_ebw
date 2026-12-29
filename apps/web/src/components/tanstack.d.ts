import '@tanstack/react-table';

declare module '@tanstack/react-table' {
  // Column metadata used by TableauListe and GrilleSaisie: right alignment (numbers) and width.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    alignRight?: boolean;
    width?: number | string;
    /** Kept in view on the right edge when the table is wider than its card (TableauListe; key columns, actions). */
    figee?: boolean;
  }
}
