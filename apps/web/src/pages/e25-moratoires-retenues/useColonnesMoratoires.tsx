import type { Moratoire } from '@fseg/contrats';
import { Button } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../components/StatusBadge';
import { useDroits } from '../../droits/useDroits';
import { formatAmount, formatDate } from '../../i18n/formats';
import { nomAbrege } from '../e07-inscriptions/libelles';
import classes from './E25.module.css';
import { TON_MORATOIRE } from './statuts';

/**
 * Columns of the moratorium list (mockup V23). The last one validates an active moratorium not yet validated, for an
 * account holding F-61 V; otherwise a dash.
 */
export function useColonnesMoratoires(onValider: (m: Moratoire) => void): ColumnDef<Moratoire, unknown>[] {
  const { t } = useTranslation();
  const { can } = useDroits();
  const peutValider = can('F-61', 'V');
  return [
    {
      id: 'matricule',
      header: t('e25.moratoires.colonnes.matricule'),
      accessorFn: (m) => m.matricule,
      cell: ({ row }) => <span className={classes.matricule}>{row.original.matricule}</span>,
    },
    {
      id: 'nom',
      header: t('e25.moratoires.colonnes.nom'),
      accessorFn: (m) => m.noms,
      cell: ({ row }) => <span className={classes.name}>{nomAbrege(row.original)}</span>,
    },
    {
      id: 'formation',
      header: t('e25.moratoires.colonnes.formation'),
      enableSorting: false,
      cell: ({ row }) => <span className={classes.secondary}>{row.original.formation}</span>,
    },
    {
      id: 'reference',
      header: t('e25.moratoires.colonnes.reference'),
      accessorKey: 'referenceDecision',
      cell: ({ row }) => <span className={classes.nowrap}>{row.original.referenceDecision}</span>,
    },
    {
      id: 'date',
      header: t('e25.moratoires.colonnes.date'),
      accessorKey: 'dateDecision',
      cell: ({ row }) => <span className={classes.nowrap}>{formatDate(row.original.dateDecision)}</span>,
    },
    {
      id: 'echeance',
      header: t('e25.moratoires.colonnes.echeance'),
      accessorKey: 'echeance',
      cell: ({ row }) => <span className={classes.nowrap}>{formatDate(row.original.echeance)}</span>,
    },
    {
      id: 'semestres',
      header: t('e25.moratoires.colonnes.semestres'),
      enableSorting: false,
      cell: ({ row }) => (
        <span className={classes.nowrap}>
          {row.original.semestres.map((s) => t('e25.semestreCourt', { semestre: s })).join(', ')}
        </span>
      ),
    },
    {
      id: 'montant',
      header: t('e25.moratoires.colonnes.montant'),
      accessorKey: 'montantDiffere',
      meta: { alignRight: true },
      cell: ({ row }) => (
        <span className={classes.amount}>
          {row.original.montantDiffere === null ? '—' : formatAmount(row.original.montantDiffere)}
        </span>
      ),
    },
    {
      id: 'statut',
      header: t('e25.moratoires.colonnes.statut'),
      accessorKey: 'statut',
      cell: ({ row }) => (
        <StatusBadge tone={TON_MORATOIRE[row.original.statut]}>
          {t(`e25.moratoires.statuts.${row.original.statut}`)}
        </StatusBadge>
      ),
    },
    {
      id: 'validePar',
      header: t('e25.moratoires.colonnes.validePar'),
      enableSorting: false,
      cell: ({ row }) => {
        const m = row.original;
        if (m.valideLe) return <span className={classes.secondary}>{m.validePar ?? formatDate(m.valideLe)}</span>;
        return m.statut === 'EN_ATTENTE' ? (
          <StatusBadge tone="warning">{t('e25.moratoires.nonValide')}</StatusBadge>
        ) : (
          <span className={classes.secondary}>—</span>
        );
      },
    },
    {
      id: 'validation',
      header: t('e25.moratoires.colonnes.validation'),
      enableSorting: false,
      meta: { alignRight: true },
      cell: ({ row }) => {
        const m = row.original;
        if (peutValider && m.statut === 'EN_ATTENTE')
          return (
            <Button
              size="compact-xs"
              onClick={(e) => {
                e.stopPropagation();
                onValider(m);
              }}
            >
              {t('commun.actions.valider')}
            </Button>
          );
        return <span className={classes.secondary}>—</span>;
      },
    },
  ];
}
