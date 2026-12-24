import type { PvAValider } from '@fseg/contrats';
import { Button } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAcquisAValider, useValiderPvAcquis } from '../../api/parcours';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { notifySuccess } from '../../components/notifications';
import { TableauListe } from '../../components/TableauListe';
import { useDroits } from '../../droits/useDroits';

/**
 * Historical credits awaiting validation, one row per PV (É-22, F-59 V, RG-26): the head of examinations compares
 * with the paper PV and validates it in one go. Hidden without the right or when nothing is waiting.
 */
export function AcquisAValider() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { data = [], isFetching } = useAcquisAValider(can('F-59', 'V'));
  const valider = useValiderPvAcquis();
  const [choisi, setChoisi] = useState<PvAValider | null>(null);
  // Stable columns: a table cell is a component, recreating it on each render would replace the button under the click.
  const { reset } = valider;
  const colonnes = useMemo<ColumnDef<PvAValider, unknown>[]>(
    () => [
      { id: 'annee', header: t('e22.aValider.colonnes.annee'), accessorFn: (r) => r.anneeLibelle },
      { id: 'pv', header: t('e22.aValider.colonnes.pv'), accessorFn: (r) => r.referencePv },
      { id: 'etudiants', header: t('e22.aValider.colonnes.etudiants'), accessorFn: (r) => r.etudiants },
      { id: 'acquis', header: t('e22.aValider.colonnes.acquis'), accessorFn: (r) => r.acquis },
      {
        id: 'action',
        header: t('e22.aValider.colonnes.action'),
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            size="compact-sm"
            variant="default"
            aria-label={t('e22.aValider.validerPv', { pv: row.original.referencePv })}
            onClick={() => {
              reset();
              setChoisi(row.original);
            }}
          >
            {t('e22.aValider.valider')}
          </Button>
        ),
      },
    ],
    [t, reset],
  );
  if (!can('F-59', 'V') || (!data.length && !choisi)) return null;
  return (
    <>
      <TableauListe
        title={t('e22.aValider.titre')}
        count={t('e22.aValider.effectif', { count: data.length })}
        filters={t('e22.aValider.aide')}
        columns={colonnes}
        data={data}
        getRowId={(r) => `${r.anneeLibelle}|${r.referencePv}`}
        refreshing={isFetching}
        ariaLabel={t('e22.aValider.titre')}
      />
      <ConfirmationSensible
        opened={!!choisi}
        onClose={() => setChoisi(null)}
        title={t('e22.aValider.confirmerTitre', { pv: choisi?.referencePv ?? '' })}
        consequences={t('e22.aValider.confirmerTexte', {
          acquis: choisi?.acquis ?? 0,
          etudiants: choisi?.etudiants ?? 0,
        })}
        confirmLabel={t('e22.aValider.valider')}
        submitting={valider.isPending}
        error={valider.error}
        onConfirm={() =>
          choisi &&
          valider.mutate(
            { anneeLibelle: choisi.anneeLibelle, referencePv: choisi.referencePv },
            {
              onSuccess: (b) => {
                notifySuccess(t('e22.aValider.succes', { count: b.acquis }));
                setChoisi(null);
              },
            },
          )
        }
      />
    </>
  );
}
