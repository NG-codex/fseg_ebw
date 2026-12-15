import type { ResultatsMatiere } from '@fseg/contrats';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { TableauListe } from '../../components/TableauListe';
import { formatNote } from '../../i18n/formats';
import { BadgeDecision } from './BadgeDecision';
import { colonnesEtudiant } from './colonnesEtudiant';
import { formatCredits } from './format';
import { NoteResultat } from './NoteResultat';

type Ligne = ResultatsMatiere['lignes'][number];
type Props = {
  matiere: ResultatsMatiere['matieres'][number] | undefined;
  lignes: Ligne[];
  loading: boolean;
  /** Filters and view of the list, shown in its card (v3). */
  filters: ReactNode;
  actions: ReactNode;
};

/** Results of one matière: TD mark, exam mark, final mark (calculated or deliberated) and status. */
export function TableauMatiere({ matiere, lignes, loading, filters, actions }: Props) {
  const { t } = useTranslation();
  const avecTd = matiere?.avecTd ?? true;
  const columns = useMemo<ColumnDef<Ligne, unknown>[]>(
    () => [
      ...colonnesEtudiant<Ligne>(t),
      {
        id: 'td',
        header: t('e14.colonnes.td'),
        meta: { alignRight: true },
        cell: ({ row }) => (avecTd ? formatNote(row.original.noteTd) || '—' : '—'),
      },
      {
        id: 'examen',
        header: t('e14.colonnes.examen'),
        meta: { alignRight: true },
        cell: ({ row: { original: l } }) =>
          l.statut === 'ABSENT' ? t('e14.codes.AB') : formatNote(l.noteExamen) || '—',
      },
      {
        id: 'note',
        header: t('e14.colonnes.noteFinale'),
        meta: { alignRight: true },
        cell: ({ row: { original: l } }) => (
          <NoteResultat
            noteCalculee={l.noteCalculee}
            noteDeliberee={l.noteDeliberee}
            dateJury={l.decision?.dateJury}
            statut={l.statut}
            parCompensation={l.acquisition === 'COMPENSATION'}
          />
        ),
      },
      {
        id: 'decision',
        header: t('e14.colonnes.decision'),
        cell: ({ row: { original: l } }) => (
          <BadgeDecision statut={l.statut} parCompensation={l.acquisition === 'COMPENSATION'} />
        ),
      },
    ],
    [t, avecTd],
  );
  return (
    <TableauListe
      ariaLabel={t('e14.tableau.aria')}
      title={
        matiere
          ? t('e14.tableau.matiere', {
              code: matiere.code,
              intitule: matiere.intitule,
              credits: formatCredits(matiere.credits),
            })
          : t('e14.tableau.aria')
      }
      filters={filters}
      actions={actions}
      columns={columns}
      data={lignes}
      getRowId={(l) => `${l.inscriptionId}-${l.matiereId}`}
      loading={loading}
      empty={{ title: t('e14.tableau.vide'), text: t('e14.tableau.videTexte') }}
    />
  );
}
