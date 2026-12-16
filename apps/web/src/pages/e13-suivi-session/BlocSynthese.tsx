import type { SuiviSession } from '@fseg/contrats';
import { Button } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { TableauListe } from '../../components/TableauListe';
import { useDroits } from '../../droits/useDroits';
import { formatPercent } from '../../i18n/formats';
import classes from './suivi.module.css';

type Ligne = SuiviSession['synthese'][number];

/** Summary after calculation (É-13): per matière, validated, not validated, absent, pass rate; link to É-14. */
export function BlocSynthese({ sessionId, suivi }: { sessionId: string; suivi: SuiviSession }) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const columns = useMemo<ColumnDef<Ligne, unknown>[]>(
    () => [
      {
        id: 'matiere',
        header: t('e13.synthese.colonnes.matiere'),
        cell: ({ row: { original: m } }) => (
          <>
            <p className={classes.matiere}>
              <span className="fseg-code">{m.code}</span> – {m.intitule}
            </p>
            <p className={classes.formation}>{m.formation}</p>
          </>
        ),
      },
      {
        id: 'valides',
        header: t('e13.synthese.colonnes.valides'),
        meta: { alignRight: true },
        cell: ({ row }) => row.original.valides,
      },
      {
        id: 'nonValides',
        header: t('e13.synthese.colonnes.nonValides'),
        meta: { alignRight: true },
        cell: ({ row }) => row.original.nonValides,
      },
      {
        id: 'absents',
        header: t('e13.synthese.colonnes.absents'),
        meta: { alignRight: true },
        cell: ({ row }) => row.original.absents,
      },
      {
        id: 'taux',
        header: t('e13.synthese.colonnes.taux'),
        meta: { alignRight: true },
        cell: ({ row: { original: m } }) => (m.tauxReussite === null ? '—' : formatPercent(Number(m.tauxReussite), 1)),
      },
    ],
    [t],
  );
  return (
    <TableauListe
      ariaLabel={t('e13.synthese.aria')}
      title={t('e13.synthese.titre')}
      columns={columns}
      data={suivi.synthese}
      getRowId={(m) => `${m.matiereId}-${m.formation}`}
      striped
      actions={
        (can('F-29') || can('F-30')) && (
          <Button
            component={Link}
            to={`/sessions/${sessionId}/resultats`}
            variant="default"
            size="xs"
            rightSection={<Icon name="arrow_forward" size={16} />}
          >
            {t('e13.synthese.voirResultats')}
          </Button>
        )
      }
    />
  );
}
