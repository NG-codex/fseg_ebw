import type { LigneEtudiant } from '@fseg/contrats';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../components/StatusBadge';
import { formatAmount, formatDate } from '../../i18n/formats';
import classes from './e06.module.css';
import { nomComplet, TON_STATUT, tonPaiement } from './libelles';
import { NomEtudiant } from './NomEtudiant';

/** Columns kept while the record is open beside the list (v3): who, where, which situation. */
const COLONNES_COMPACTES = new Set(['matricule', 'nom', 'formation', 'statut']);

/**
 * Columns of the list (V16); the payment column appears when the server sends it (F-14). With `compacte`, the
 * record is open in the side panel and the list keeps only the columns that identify the student.
 */
export function useColonnesEtudiants(anneeLibelle: string | undefined, voitPaiements: boolean, compacte = false) {
  const { t } = useTranslation();
  return useMemo<ColumnDef<LigneEtudiant, unknown>[]>(() => {
    const colonnes: ColumnDef<LigneEtudiant, unknown>[] = [
      {
        id: 'matricule',
        header: t('e06.colonnes.matricule'),
        accessorFn: (e) => e.matricule,
        cell: ({ row }) => <span className="fseg-code">{row.original.matricule}</span>,
      },
      {
        id: 'nom',
        header: t('e06.colonnes.nom'),
        accessorFn: (e) => nomComplet(e),
        cell: ({ row }) => (
          <span className={classes.nomCell}>
            <NomEtudiant noms={row.original.noms} prenoms={row.original.prenoms} />
            {row.original.secoursNonConfirme && <StatusBadge tone="warning">{t('e06.badges.secours')}</StatusBadge>}
          </span>
        ),
      },
      {
        id: 'dateNaissance',
        header: t('e06.colonnes.dateNaissance'),
        accessorFn: (e) => e.dateNaissance,
        cell: ({ row }) => <span className={classes.court}>{formatDate(row.original.dateNaissance)}</span>,
      },
      {
        id: 'age',
        header: t('e06.colonnes.age'),
        accessorFn: (e) => e.age,
        cell: ({ row }) => <span className={classes.court}>{t('e06.ans', { count: row.original.age })}</span>,
        meta: { alignRight: true },
      },
      { id: 'sexe', header: t('e06.colonnes.sexe'), accessorFn: (e) => t(`e06.sexes.${e.sexe}`) },
      {
        id: 'formation',
        header: anneeLibelle ? t('e06.colonnes.formationAnnee', { annee: anneeLibelle }) : t('e06.colonnes.formation'),
        accessorFn: (e) => e.inscription?.formation ?? '',
        cell: ({ row }) =>
          row.original.inscription ? (
            <span className={classes.court}>{row.original.inscription.formation}</span>
          ) : (
            <span className={classes.secondaire}>{t('e06.nonInscrit')}</span>
          ),
      },
      {
        id: 'statut',
        header: t('e06.colonnes.statut'),
        accessorFn: (e) => e.inscription?.statut ?? '',
        cell: ({ row }) =>
          row.original.inscription ? (
            <StatusBadge tone={TON_STATUT[row.original.inscription.statut] ?? 'neutral'}>
              {t(`e06.statuts.${row.original.inscription.statut}`)}
            </StatusBadge>
          ) : null,
      },
    ];
    if (voitPaiements)
      colonnes.push({
        id: 'paiement',
        header: t('e06.colonnes.paiement'),
        accessorFn: (e) => e.paiement?.paye ?? -1,
        cell: ({ row }) => {
          const s = row.original.paiement;
          if (!s) return null;
          if (s.paye >= s.total) return <StatusBadge tone={tonPaiement(s)}>{t('e06.paiement.aJour')}</StatusBadge>;
          return (
            <span title={t('e06.paiement.detail', { paye: formatAmount(s.paye), du: formatAmount(s.total) })}>
              <StatusBadge tone={tonPaiement(s)}>
                {t('e06.paiement.reste', { reste: formatAmount(s.total - s.paye) })}
              </StatusBadge>
            </span>
          );
        },
      });
    return compacte ? colonnes.filter((c) => COLONNES_COMPACTES.has(c.id ?? '')) : colonnes;
  }, [t, voitPaiements, anneeLibelle, compacte]);
}
