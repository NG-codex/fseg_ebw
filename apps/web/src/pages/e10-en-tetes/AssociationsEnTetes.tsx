import type { CopieDetaillee, Epreuve } from '@fseg/contrats';
import { Button, Tooltip } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useAnnulerCopie } from '../../api/evaluations';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { TableauListe } from '../../components/TableauListe';
import { useUrlModal } from '../../components/useUrlModal';
import { formatDateTime } from '../../i18n/formats';
import { BadgesSignalement } from './BadgesSignalement';
import { signalementsCopie } from './controlesEnTete';
import { nomComplet } from './libelles';
import classes from './PageEnTetes.module.css';

type Props = { epreuve: Epreuve; copies: CopieDetaillee[]; loading: boolean; peutAnnuler: boolean };

/**
 * Number ↔ student associations of the épreuve, served only to the control right (criteria 1 and 9): most recent
 * first, flags, cancellation with a motif before any mark (no deletion, criterion 6).
 */
export function AssociationsEnTetes({ epreuve, copies, loading, peutAnnuler }: Props) {
  const { t } = useTranslation();
  const annulation = useUrlModal('annuler');
  const annuler = useAnnulerCopie(epreuve);
  const cible = copies.find((c) => c.id === annulation.value);
  const triees = useMemo(() => [...copies].sort((a, b) => b.saisiLe.localeCompare(a.saisiLe)), [copies]);

  const columns = useMemo<ColumnDef<CopieDetaillee, unknown>[]>(
    () => [
      {
        id: 'anonymat',
        header: t('e10.colonnes.anonymat'),
        accessorFn: (c) => c.numeroAnonymat,
        cell: ({ row }) => <span className={`fseg-code ${classes.numero}`}>{row.original.numeroAnonymat}</span>,
      },
      {
        id: 'matricule',
        header: t('e10.colonnes.matricule'),
        accessorFn: (c) => c.matriculeSaisi,
        cell: ({ row }) => <span className="fseg-code">{row.original.matriculeSaisi}</span>,
      },
      {
        id: 'nom',
        header: t('e10.colonnes.nom'),
        accessorFn: (c) => nomComplet(c),
        cell: ({ row }) =>
          row.original.rattachement === 'RATTACHEE' ? (
            <span>
              <strong>{row.original.noms}</strong> {row.original.prenoms}
            </span>
          ) : (
            <span className={classes.attenue}>{t('e10.associations.matriculeInconnu')}</span>
          ),
      },
      {
        id: 'signalement',
        header: t('e10.colonnes.signalement'),
        enableSorting: false,
        cell: ({ row }) =>
          row.original.annulee ? (
            <Tooltip label={row.original.motifAnnulation} disabled={!row.original.motifAnnulation} multiline maw={320}>
              <span>
                <StatusBadge tone="neutral">{t('e10.signalements.ANNULEE')}</StatusBadge>
              </span>
            </Tooltip>
          ) : (
            <BadgesSignalement signalements={signalementsCopie(row.original)} />
          ),
      },
      {
        id: 'saisie',
        header: t('e10.colonnes.saisie'),
        accessorFn: (c) => c.saisiLe,
        cell: ({ row }) => (
          <span className={classes.auteur}>
            <span className={classes.nowrap}>{formatDateTime(row.original.saisiLe)}</span>
            <span className={classes.attenue}>{row.original.saisiPar}</span>
          </span>
        ),
      },
      ...(peutAnnuler
        ? [
            {
              id: 'action',
              header: t('e10.colonnes.action'),
              enableSorting: false,
              cell: ({ row }) => {
                const c = row.original;
                if (c.annulee) return null;
                const raison = c.versionNote > 0 ? t('e10.annulation.raisonNote') : null;
                return (
                  <Tooltip label={raison} disabled={!raison} multiline maw={300}>
                    <span className={classes.inline}>
                      <Button
                        size="xs"
                        variant="outline"
                        color="brick"
                        disabled={!!raison}
                        onClick={(e) => {
                          e.stopPropagation();
                          annulation.open(c.id);
                        }}
                      >
                        {t('e10.annulation.bouton')}
                      </Button>
                    </span>
                  </Tooltip>
                );
              },
            } satisfies ColumnDef<CopieDetaillee, unknown>,
          ]
        : []),
    ],
    [t, peutAnnuler, annulation],
  );

  return (
    <>
      <TableauListe
        columns={columns}
        data={triees}
        getRowId={(c) => c.id}
        title={t('e10.associations.titre')}
        count={t('e10.associations.aide')}
        loading={loading}
        empty={{ title: t('e10.associations.vide') }}
        ariaLabel={t('e10.associations.titre')}
      />
      <ConfirmationSensible
        opened={annulation.opened && !!cible}
        onClose={annulation.close}
        title={t('e10.annulation.titre', { numero: cible?.numeroAnonymat ?? '' })}
        consequences={t('e10.annulation.consequences', {
          numero: cible?.numeroAnonymat ?? '',
          matricule: cible?.matriculeSaisi ?? '',
        })}
        confirmLabel={t('e10.annulation.confirmer')}
        confirmIcon="block"
        requireMotif
        submitting={annuler.isPending}
        error={annuler.error}
        onConfirm={(motif) =>
          cible &&
          annuler.mutate(
            { copie: cible, motif },
            {
              onSuccess: () => {
                annulation.close();
                notifySuccess(t('e10.annulation.faite', { numero: cible.numeroAnonymat }));
              },
            },
          )
        }
      />
    </>
  );
}
