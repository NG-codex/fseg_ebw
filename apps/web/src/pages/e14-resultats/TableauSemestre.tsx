import type { ResultatsUe } from '@fseg/contrats';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { TableauListe } from '../../components/TableauListe';
import { BadgeDecision } from './BadgeDecision';
import { colonnesEtudiant } from './colonnesEtudiant';
import { formatCredits, sommeCredits } from './format';
import { NoteResultat } from './NoteResultat';
import classes from './resultats.module.css';

type Ligne = ResultatsUe['lignes'][number];
type Props = {
  formation: string | undefined;
  semestre: number | undefined;
  ues: ResultatsUe['ues'];
  lignes: Ligne[];
  loading: boolean;
  /** Filters and view of the list, shown in its card (v3). */
  filters: ReactNode;
  actions: ReactNode;
};

/** Semester summary of a formation: average of each UE, semester average, credits, decision. */
export function TableauSemestre({ formation, semestre, ues, lignes, loading, filters, actions }: Props) {
  const { t } = useTranslation();
  const total = sommeCredits(ues.map((u) => u.credits));
  const columns = useMemo<ColumnDef<Ligne, unknown>[]>(
    () => [
      ...colonnesEtudiant<Ligne>(t),
      ...ues.map<ColumnDef<Ligne, unknown>>((u) => ({
        id: `ue-${u.id}`,
        header: t('e14.colonnes.element', { code: u.code, credits: formatCredits(u.credits) }),
        meta: { alignRight: true },
        cell: ({ row }) => {
          const r = row.original.ues.find((x) => x.ueId === u.id);
          return r ? (
            <NoteResultat noteCalculee={r.moyenneCalculee} noteDeliberee={r.moyenneDeliberee} statut={r.statut} />
          ) : (
            '—'
          );
        },
      })),
      {
        id: 'moyenne',
        header: t('e14.colonnes.moyenneSemestre'),
        // Average, credits and decision stay in view when the UE columns scroll (test report 8.0-d).
        meta: { alignRight: true, figee: true },
        cell: ({ row: { original: l } }) =>
          !l.semestre || l.semestre.statut === 'ABSENT' ? (
            <span className={classes.absent}>—</span>
          ) : (
            <NoteResultat
              noteCalculee={l.semestre.moyenneCalculee}
              noteDeliberee={l.semestre.moyenneDeliberee}
              statut={l.semestre.statut}
            />
          ),
      },
      {
        id: 'credits',
        header: t('e14.colonnes.credits'),
        meta: { alignRight: true, figee: true },
        cell: ({ row }) =>
          t('e14.credits', {
            acquis: formatCredits(row.original.semestre?.creditsAcquis),
            total: formatCredits(row.original.semestre?.credits ?? total),
          }),
      },
      {
        id: 'decision',
        header: t('e14.colonnes.decision'),
        meta: { figee: true },
        cell: ({ row }) => <BadgeDecision statut={row.original.semestre?.statut ?? null} />,
      },
    ],
    [t, ues, total],
  );
  return (
    <TableauListe
      ariaLabel={t('e14.tableau.aria')}
      title={
        formation
          ? t('e14.tableau.semestre', { formation, semestre: semestre ?? '—', credits: formatCredits(total) })
          : t('e14.tableau.aria')
      }
      filters={filters}
      actions={actions}
      columns={columns}
      data={lignes}
      getRowId={(l) => l.inscriptionId}
      loading={loading}
      empty={{ title: t('e14.tableau.vide'), text: t('e14.tableau.videTexte') }}
    />
  );
}
