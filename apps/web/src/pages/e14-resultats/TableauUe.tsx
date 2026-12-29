import type { ResultatsUe } from '@fseg/contrats';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { TableauListe } from '../../components/TableauListe';
import { BadgeDecision } from './BadgeDecision';
import { colonnesEtudiant } from './colonnesEtudiant';
import { formatCredits } from './format';
import { NoteResultat } from './NoteResultat';
import classes from './resultats.module.css';

type Ligne = ResultatsUe['lignes'][number];
type Props = {
  ue: ResultatsUe['ues'][number] | undefined;
  lignes: Ligne[];
  loading: boolean;
  /** Filters and view of the list, shown in its card (v3). */
  filters: ReactNode;
  actions: ReactNode;
};

/** Result of the UE of a line (the line holds every UE of the semester). */
const resultatUe = (l: Ligne, ueId: string | undefined) => l.ues.find((u) => u.ueId === ueId);

/** Results of one UE (mockup V32): final mark of each matière, UE average, letter, credits, decision. */
export function TableauUe({ ue, lignes, loading, filters, actions }: Props) {
  const { t } = useTranslation();
  const columns = useMemo<ColumnDef<Ligne, unknown>[]>(
    () => [
      ...colonnesEtudiant<Ligne>(t),
      ...(ue?.matieres ?? []).map<ColumnDef<Ligne, unknown>>((m) => ({
        id: `matiere-${m.id}`,
        header: t('e14.colonnes.element', { code: m.code, credits: formatCredits(m.credits) }),
        meta: { alignRight: true },
        cell: ({ row }) => {
          const r = resultatUe(row.original, ue?.id)?.matieres.find((x) => x.matiereId === m.id);
          return r ? <NoteResultat {...r} parCompensation={r.compensee} /> : '—';
        },
      })),
      {
        id: 'moyenne',
        header: t('e14.colonnes.moyenneUe'),
        // UE average, credits and decision stay in view when the matière columns scroll (test report 8.0-d).
        meta: { alignRight: true, figee: true },
        cell: ({ row }) => {
          const r = resultatUe(row.original, ue?.id);
          if (!r || r.statut === 'ABSENT') return <span className={classes.absent}>—</span>;
          return <NoteResultat noteCalculee={r.moyenneCalculee} noteDeliberee={r.moyenneDeliberee} statut={r.statut} />;
        },
      },
      {
        id: 'lettre',
        meta: { figee: true },
        header: () => <span className={classes.centre}>{t('e14.colonnes.lettre')}</span>,
        cell: ({ row }) => {
          const r = resultatUe(row.original, ue?.id);
          return (
            <span className={`${classes.lettre} ${r?.statut === 'NON_VALIDE' ? classes.nonValidee : ''}`}>
              {r?.cote ?? '—'}
            </span>
          );
        },
      },
      {
        id: 'credits',
        header: t('e14.colonnes.credits'),
        meta: { alignRight: true, figee: true },
        cell: ({ row }) => {
          const r = resultatUe(row.original, ue?.id);
          return t('e14.credits', {
            acquis: formatCredits(r?.creditsAcquis),
            total: formatCredits(r?.credits ?? ue?.credits),
          });
        },
      },
      {
        id: 'decision',
        header: t('e14.colonnes.decision'),
        meta: { figee: true },
        cell: ({ row }) => {
          const r = resultatUe(row.original, ue?.id);
          // « VC »: UE validated with at least one matière acquired by compensation (served by the engine).
          return <BadgeDecision statut={r?.statut ?? null} parCompensation={!!r?.matieres.some((m) => m.compensee)} />;
        },
      },
    ],
    [t, ue],
  );
  return (
    <TableauListe
      ariaLabel={t('e14.tableau.aria')}
      title={
        ue
          ? t('e14.tableau.ue', { code: ue.code, intitule: ue.intitule, credits: formatCredits(ue.credits) })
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
