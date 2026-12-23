import type { Moratoire } from '@fseg/contrats';
import { Button } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../components/StatusBadge';
import { useDroits } from '../../droits/useDroits';
import { formatAmount, formatDate } from '../../i18n/formats';
import { LienFicheEtudiant } from '../e06-etudiants/LienFicheEtudiant';
import { NomEtudiant } from '../e06-etudiants/NomEtudiant';
import classes from './E25.module.css';
import { referenceMoratoire, useLibelleSessionMoratoire } from './libelles';
import { TON_MORATOIRE } from './statuts';

/**
 * Columns of the moratorium list (mockup V23, v3): the student with his formation, the decision with its date, the
 * status with who validated it. For an account holding F-61 V, a last column validates a moratorium awaiting it.
 */
export function useColonnesMoratoires(onValider: (m: Moratoire) => void): ColumnDef<Moratoire, unknown>[] {
  const { t } = useTranslation();
  const { can } = useDroits();
  const peutValider = can('F-61', 'V');
  const libelleSession = useLibelleSessionMoratoire();
  const colonnes: ColumnDef<Moratoire, unknown>[] = [
    {
      id: 'matricule',
      header: t('e25.moratoires.colonnes.matricule'),
      accessorFn: (m) => m.matricule,
      cell: ({ row }) => <span className={`fseg-code ${classes.nowrap}`}>{row.original.matricule}</span>,
    },
    {
      id: 'nom',
      header: t('e25.moratoires.colonnes.nom'),
      accessorFn: (m) => m.noms,
      cell: ({ row }) => (
        <span className={classes.deuxLignes}>
          <span className={classes.nowrap}>
            <LienFicheEtudiant matricule={row.original.matricule}>
              <NomEtudiant noms={row.original.noms} prenoms={row.original.prenoms} abrege />
            </LienFicheEtudiant>
          </span>
          <span className={classes.secondary}>{row.original.formation}</span>
        </span>
      ),
    },
    {
      id: 'reference',
      header: t('e25.moratoires.colonnes.reference'),
      accessorFn: (m) => referenceMoratoire(m),
      cell: ({ row }) => (
        <span className={classes.deuxLignes}>
          <span className={`fseg-code ${classes.reference}`}>{referenceMoratoire(row.original)}</span>
          <span className={classes.secondary}>
            {t('e25.moratoires.duDate', { date: formatDate(row.original.dateDecision ?? row.original.saisiLe) })}
          </span>
        </span>
      ),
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
          {row.original.session
            ? libelleSession(row.original.session)
            : row.original.semestres.map((s) => t('e25.semestreCourt', { semestre: s })).join(', ')}
        </span>
      ),
    },
    {
      id: 'montant',
      header: t('e25.moratoires.colonnes.montant'),
      accessorFn: (m) => m.montantAAtteindre ?? m.montantDiffere,
      meta: { alignRight: true },
      cell: ({ row }) => {
        const montant = row.original.montantAAtteindre ?? row.original.montantDiffere;
        return <span className={classes.amount}>{montant === null ? '—' : formatAmount(montant)}</span>;
      },
    },
    {
      id: 'statut',
      header: t('e25.moratoires.colonnes.statut'),
      accessorKey: 'statut',
      cell: ({ row }) => {
        const m = row.original;
        return (
          <span className={classes.deuxLignes}>
            <span>
              <StatusBadge tone={TON_MORATOIRE[m.statut]}>{t(`e25.moratoires.statuts.${m.statut}`)}</StatusBadge>
            </span>
            {m.valideLe && <span className={classes.secondary}>{m.validePar ?? formatDate(m.valideLe)}</span>}
          </span>
        );
      },
    },
  ];
  // The validation column is shown to the accounts that may validate (F-61 V) only.
  if (peutValider)
    colonnes.push({
      id: 'validation',
      header: t('e25.moratoires.colonnes.validation'),
      enableSorting: false,
      meta: { alignRight: true },
      cell: ({ row }) => {
        const m = row.original;
        if (m.statut === 'EN_ATTENTE')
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
    });
  return colonnes;
}
