import type { ListeParcours } from '@fseg/contrats';
import type { ColumnDef } from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../../components/StatusBadge';
import { CodesMatieres } from './CodesMatieres';
import classes from './e22.module.css';
import { nomEtudiant, TON_ETAT } from './libelles';

export type Redoublant = ListeParcours['redoublants'][number];
export type Dette = ListeParcours['dettes'][number];
export type Passage = ListeParcours['passages'][number];
type Commun = Redoublant | Dette | Passage;

/**
 * Columns of the three tables of a level tab (É-22, `/parcours`): the student opens his study record
 * (`/etudiants/:id/parcours?inscription=<id>`), the programme state is a badge. No mark is shown.
 */
export function useColonnesParcours() {
  const { t } = useTranslation();
  function communes<T extends Commun>(): ColumnDef<T, unknown>[] {
    return [
      {
        id: 'matricule',
        header: t('e22.liste.colonnes.matricule'),
        accessorFn: (r) => r.matricule,
        cell: ({ row }) => <span className="fseg-code">{row.original.matricule}</span>,
      },
      {
        id: 'nom',
        header: t('e22.liste.colonnes.nom'),
        accessorFn: (r) => nomEtudiant(r),
        cell: ({ row }) => (
          <Link
            to={`/etudiants/${row.original.etudiantId}/parcours?inscription=${row.original.inscriptionId}`}
            className={classes.lienListe}
          >
            {nomEtudiant(row.original)}
          </Link>
        ),
      },
      { id: 'formation', header: t('e22.liste.colonnes.formation'), accessorFn: (r) => r.formation },
    ];
  }
  const etat = <T extends Commun>(): ColumnDef<T, unknown> => ({
    id: 'etat',
    header: t('e22.liste.colonnes.etat'),
    accessorFn: (r) => r.etatProgramme,
    cell: ({ row }) => (
      <StatusBadge tone={TON_ETAT[row.original.etatProgramme]}>
        {t(`e22.etats.${row.original.etatProgramme}`)}
      </StatusBadge>
    ),
  });

  const redoublants: ColumnDef<Redoublant, unknown>[] = [
    ...communes<Redoublant>(),
    {
      id: 'redoublements',
      header: t('e22.liste.colonnes.redoublements'),
      accessorFn: (r) => r.redoublements.nombre,
      cell: ({ row }) => {
        const r = row.original.redoublements;
        return r.depassement ? (
          <StatusBadge tone="danger">{t('e22.liste.depassement', { n: r.nombre, max: r.maximum })}</StatusBadge>
        ) : (
          r.nombre
        );
      },
    },
    {
      id: 'reprises',
      header: t('e22.liste.colonnes.reprises'),
      accessorFn: (r) => r.reprises.length,
      cell: ({ row }) => <CodesMatieres codes={row.original.reprises} />,
    },
    {
      id: 'dispensees',
      header: t('e22.liste.colonnes.dispensees'),
      accessorFn: (r) => r.dispensees.length,
      cell: ({ row }) => <CodesMatieres codes={row.original.dispensees} />,
    },
    etat<Redoublant>(),
  ];

  const dettes: ColumnDef<Dette, unknown>[] = [
    ...communes<Dette>(),
    {
      id: 'codes',
      header: t('e22.liste.colonnes.codesDus'),
      accessorFn: (r) => r.codes.length,
      cell: ({ row }) => <CodesMatieres codes={row.original.codes} />,
    },
    etat<Dette>(),
  ];

  const passages: ColumnDef<Passage, unknown>[] = [
    ...communes<Passage>(),
    { id: 'dettes', header: t('e22.liste.colonnes.nombreDettes'), accessorFn: (r) => r.nombreDettes },
    { id: 'credits', header: t('e22.liste.colonnes.creditsDettes'), accessorFn: (r) => Number(r.credits) },
    etat<Passage>(),
  ];

  return { redoublants, dettes, passages };
}
