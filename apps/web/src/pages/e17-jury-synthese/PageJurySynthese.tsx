import type { JuryVue } from '@fseg/contrats';
import { Button, Stack, Text } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useJurys } from '../../api/jurys';
import { Icon } from '../../components/Icon';
import { TableauListe } from '../../components/TableauListe';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { formatDateCourte } from './formats';
import { DetailJury } from './DetailJury';
import { FormulaireJury } from './FormulaireJury';

/**
 * Summary board (RG-44, W-09; É-17 group « jury »): boards of the year (progression of a level, graduation of a
 * cycle), their lists drawn from the engine results (initial, additional after appeals, corrective), the board
 * document (PDF, Excel) and the signed copy that freezes a list. Actions follow the rights (F-41, F-43), never a
 * profile code; the server decides.
 */
export function PageJurySynthese() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { annee } = useAnnee();
  const jurys = useJurys(annee?.id);
  const [choisi, setChoisi] = useState<string | null>(null);
  const [creer, setCreer] = useState(false);
  const jury = jurys.data?.find((j) => j.id === choisi) ?? null;

  const colonnes = useMemo<ColumnDef<JuryVue, unknown>[]>(
    () => [
      { id: 'intitule', header: t('jurys.colonnes.intitule'), accessorFn: (j) => j.intitule },
      { id: 'portee', header: t('jurys.colonnes.portee'), accessorFn: (j) => t(`jurys.portees.${j.portee}`) },
      {
        id: 'formations',
        header: t('jurys.colonnes.formations'),
        accessorFn: (j) => j.formations.map((f) => f.libelle).join(', '),
      },
      { id: 'date', header: t('jurys.colonnes.dateJury'), accessorFn: (j) => formatDateCourte(j.dateJury) },
      { id: 'listes', header: t('jurys.colonnes.listes'), accessorFn: (j) => j.listes.length },
    ],
    [t],
  );

  return (
    <Stack gap="lg">
      <PageHeader
        title={t('jurys.titre')}
        subtitle={t('jurys.sousTitre')}
        actions={
          can('F-41', 'E') ? (
            <Button leftSection={<Icon name="add" size={18} />} onClick={() => setCreer(true)}>
              {t('jurys.actions.creer')}
            </Button>
          ) : null
        }
      />
      <TableauListe
        columns={colonnes}
        data={jurys.data ?? []}
        getRowId={(j) => j.id}
        loading={jurys.isLoading}
        error={jurys.error}
        onRetry={() => void jurys.refetch()}
        empty={{ title: t('jurys.aucun') }}
        onRowClick={(j) => setChoisi(j.id)}
        selectedRowId={choisi}
        ariaLabel={t('jurys.titre')}
      />
      {jury ? <DetailJury jury={jury} /> : jurys.data?.length ? <Text c="dimmed">{t('jurys.choisir')}</Text> : null}
      {annee && <FormulaireJury opened={creer} onClose={() => setCreer(false)} anneeId={annee.id} onCree={setChoisi} />}
    </Stack>
  );
}
