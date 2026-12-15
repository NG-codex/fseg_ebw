import type { ColumnDef } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { NomEtudiant } from './NomEtudiant';
import classes from './resultats.module.css';

type Etudiant = { matricule: string; nomsPrenoms: string; retenue: boolean };

/** First two columns of every result table: student number and name (sortable). */
export function colonnesEtudiant<T extends Etudiant>(t: TFunction): ColumnDef<T, unknown>[] {
  return [
    {
      id: 'matricule',
      header: t('e14.colonnes.matricule'),
      accessorFn: (l) => l.matricule,
      cell: ({ row }) => <span className={`fseg-code ${classes.matricule}`}>{row.original.matricule}</span>,
      meta: { width: 120 },
    },
    {
      id: 'noms',
      header: t('e14.colonnes.noms'),
      accessorFn: (l) => l.nomsPrenoms,
      cell: ({ row: { original: l } }) => <NomEtudiant nomsPrenoms={l.nomsPrenoms} retenue={l.retenue} />,
    },
  ];
}
