import type { Retenue } from '@fseg/contrats';
import { Button, Group, Select } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/client';
import { useLeverRetenue, useRetenues } from '../../api/inscriptions';
import { Banner } from '../../components/Banner';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { TableauListe } from '../../components/TableauListe';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { formatAmount, formatDate } from '../../i18n/formats';
import { libelleEtudiant } from '../e07-inscriptions/libelles';
import { useLibelleSessionMoratoire } from './libelles';

type Statut = Retenue['statut'];

/**
 * Tab « Résultats retenus » of É-25 (RG-30, F-62): withheld results of the year, filtered by session (among those of
 * the list) and by status; RF (F-62 V) lifts an active one with a motif. Never deleted: a lifted one stays listed.
 */
export function OngletRetenues() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { annee } = useAnnee();
  const libelleSession = useLibelleSessionMoratoire();
  const [statut, setStatut] = useState<Statut | null>('ACTIVE');
  const [session, setSession] = useState<string | null>(null);
  const [aLever, setALever] = useState<Retenue | null>(null);
  const { data, isLoading, error } = useRetenues({ annee: annee?.id, statut: statut ?? undefined }, !!annee);
  const lever = useLeverRetenue();
  const toutes = data ?? [];
  const sessions = [
    ...new Map(toutes.flatMap((r) => (r.session ? [[r.session.id, r.session] as const] : []))).values(),
  ];
  const lignes = session ? toutes.filter((r) => r.session?.id === session) : toutes;
  const peutLever = can('F-62', 'V');

  const colonnes: ColumnDef<Retenue, unknown>[] = [
    { id: 'matricule', header: t('e25.retenues.colonnes.matricule'), accessorFn: (r) => r.matricule },
    { id: 'etudiant', header: t('e25.retenues.colonnes.etudiant'), accessorFn: (r) => `${r.noms} ${r.prenoms}` },
    { id: 'formation', header: t('e25.retenues.colonnes.formation'), accessorFn: (r) => r.formation },
    {
      id: 'session',
      header: t('e25.retenues.colonnes.session'),
      accessorFn: (r) => (r.session ? libelleSession(r.session) : ''),
    },
    {
      id: 'motif',
      header: t('e25.retenues.colonnes.motif'),
      accessorFn: (r) => t(`e25.retenues.motifs.${r.motif}`),
    },
    {
      id: 'montantDu',
      header: t('e25.retenues.colonnes.montantDu'),
      accessorFn: (r) => (r.montantDu === null ? '' : formatAmount(r.montantDu)),
    },
    { id: 'date', header: t('e25.retenues.colonnes.date'), accessorFn: (r) => formatDate(r.creeLe) },
    {
      id: 'statut',
      header: t('e25.retenues.colonnes.statut'),
      accessorFn: (r) => r.statut,
      cell: ({ row }) => {
        const r = row.original;
        return r.statut === 'ACTIVE' ? (
          <StatusBadge tone="warning">{t('e25.retenues.statuts.ACTIVE')}</StatusBadge>
        ) : (
          <StatusBadge tone="success">
            {t(r.levee === 'MANUELLE' ? 'e25.retenues.leveeManuelle' : 'e25.retenues.leveeAutomatique', {
              date: r.leveeLe ? formatDate(r.leveeLe) : '',
              par: r.leveePar ?? '',
            })}
          </StatusBadge>
        );
      },
    },
    ...(peutLever
      ? [
          {
            id: 'actions',
            header: '',
            cell: ({ row }) =>
              row.original.statut === 'ACTIVE' && (
                <Button size="xs" variant="light" onClick={() => setALever(row.original)}>
                  {t('e25.retenues.lever')}
                </Button>
              ),
          } satisfies ColumnDef<Retenue, unknown>,
        ]
      : []),
  ];

  const params = aLever && { etudiant: libelleEtudiant(aLever), matricule: aLever.matricule };
  const fermer = () => {
    lever.reset();
    setALever(null);
  };

  return (
    <>
      {error ? (
        <Banner tone="danger">{errorMessage(error)}</Banner>
      ) : (
        <TableauListe
          ariaLabel={t('e25.retenues.aria')}
          columns={colonnes}
          data={lignes}
          getRowId={(r) => r.id}
          loading={isLoading}
          filters={
            <Group gap="sm">
              <Select
                aria-label={t('e25.retenues.filtres.session')}
                placeholder={t('e25.retenues.filtres.toutesSessions')}
                clearable
                w={240}
                data={sessions.map((s) => ({ value: s.id, label: libelleSession(s) }))}
                value={session}
                onChange={setSession}
              />
              <Select
                aria-label={t('e25.retenues.filtres.statut')}
                placeholder={t('e25.retenues.filtres.tous')}
                clearable
                w={200}
                data={(['ACTIVE', 'LEVEE'] as const).map((s) => ({ value: s, label: t(`e25.retenues.statuts.${s}`) }))}
                value={statut}
                onChange={(v) => setStatut(v === 'ACTIVE' || v === 'LEVEE' ? v : null)}
              />
            </Group>
          }
          empty={{ title: t('e25.retenues.vide.titre'), text: t('e25.retenues.vide.texte') }}
        />
      )}
      <ConfirmationSensible
        opened={aLever !== null}
        onClose={fermer}
        title={t('e25.retenues.confirmation.titre', params ?? {})}
        consequences={t('e25.retenues.confirmation.consequences', params ?? {})}
        confirmLabel={t('e25.retenues.lever')}
        confirmIcon="check"
        requireMotif
        submitting={lever.isPending}
        error={lever.error}
        onConfirm={(motif) =>
          aLever &&
          lever.mutate(
            { id: aLever.id, motif },
            {
              onSuccess: () => {
                notifySuccess(t('e25.retenues.confirmation.succes', params ?? {}));
                fermer();
              },
            },
          )
        }
      />
    </>
  );
}
