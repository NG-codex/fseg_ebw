import type { JuryVue, ListeJuryVue } from '@fseg/contrats';
import { Badge, Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { TableauListe } from '../../components/TableauListe';
import { useDroits } from '../../droits/useDroits';
import { ActionsListe } from './ActionsListe';
import { ApercuListe } from './ApercuListe';
import { formatDateCourte } from './formats';
import { FormulaireListe, type NatureEtablie } from './FormulaireListe';

/** Lists of one board (RG-44): number, kind, status, students; actions on each list; drawing up the next one. */
export function DetailJury({ jury }: { jury: JuryVue }) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const [nature, setNature] = useState<NatureEtablie | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const editer = can('F-43', 'E');
  const brouillon = jury.listes.some((l) => l.statut === 'BROUILLON');
  const initialeSignee = jury.listes.some((l) => l.nature === 'INITIALE' && l.statut === 'SIGNEE');
  const listeApercu = jury.listes.find((l) => l.id === apercu) ?? null;

  const colonnes = useMemo<ColumnDef<ListeJuryVue, unknown>[]>(
    () => [
      { id: 'numero', header: t('jurys.colonnes.numero'), accessorFn: (l) => l.numero },
      { id: 'nature', header: t('jurys.colonnes.nature'), accessorFn: (l) => t(`editions.jury.natures.${l.nature}`) },
      {
        id: 'statut',
        header: t('jurys.colonnes.statut'),
        cell: ({ row }) => (
          <Badge
            color={row.original.statut === 'SIGNEE' ? 'green' : row.original.aValider ? 'yellow' : 'gray'}
            variant="light"
          >
            {row.original.aValider ? t('jurys.statuts.aValider') : t(`jurys.statuts.${row.original.statut}`)}
          </Badge>
        ),
      },
      { id: 'date', header: t('jurys.colonnes.date'), accessorFn: (l) => formatDateCourte(l.dateListe) },
      { id: 'admis', header: t('jurys.colonnes.admis'), accessorFn: (l) => l.lignes.length + l.retraits.length },
      {
        id: 'actions',
        header: t('jurys.colonnes.actions'),
        cell: ({ row }) => <ActionsListe liste={row.original} onApercu={() => setApercu(row.original.id)} />,
      },
    ],
    [t],
  );

  return (
    <Paper withBorder p="md">
      <Stack gap="md">
        <Group justify="space-between">
          <div>
            <Title order={3}>{jury.intitule}</Title>
            <Text size="sm" c="dimmed">
              {t(`jurys.portees.${jury.portee}`)} · {formatDateCourte(jury.dateJury)}
            </Text>
          </div>
          {editer && (
            <Group gap="xs">
              {!jury.listes.length && (
                <Button leftSection={<Icon name="playlist_add" size={18} />} onClick={() => setNature('INITIALE')}>
                  {t('jurys.actions.initiale')}
                </Button>
              )}
              {initialeSignee && !brouillon && (
                <>
                  <Button variant="default" onClick={() => setNature('ADDITIVE_APRES_REQUETES')}>
                    {t('jurys.actions.additive')}
                  </Button>
                  <Button variant="default" onClick={() => setNature('RECTIFICATIVE')}>
                    {t('jurys.actions.rectificative')}
                  </Button>
                </>
              )}
            </Group>
          )}
        </Group>
        <TableauListe
          columns={colonnes}
          data={jury.listes}
          getRowId={(l) => l.id}
          empty={{ title: t('editions.aucun') }}
          ariaLabel={t('jurys.colonnes.listes')}
          dense
        />
        {listeApercu && <ApercuListe liste={listeApercu} />}
      </Stack>
      {nature && <FormulaireListe jury={jury} nature={nature} onClose={() => setNature(null)} />}
    </Paper>
  );
}
