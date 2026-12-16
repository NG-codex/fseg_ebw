import type { AffectationSignalee, HabilitationsVue } from '@fseg/contrats';
import { Button } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useAffectationsSignalees, useValiderAffectation } from '../../api/comptes';
import { notifyError, notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { TableauListe } from '../../components/TableauListe';
import { useDroits } from '../../droits/useDroits';
import { libelleProfil, libelleValidite, nomComplet } from './affichage';
import classes from './Comptes.module.css';

/**
 * Profiles waiting for the faculty head (validation of a profile of `validation_affectation`) or reported to them
 * (derogation, incompatible cumul allowed in a reduced team), `GET /affectations-profils` (F-53 L, RG-50). Shown
 * only when there is one; "Validate" needs F-53 V and is refused by the server on one's own profile.
 */
export function AffectationsSignalees({ habilitations }: { habilitations: HabilitationsVue | undefined }) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { data } = useAffectationsSignalees();
  const valider = useValiderAffectation();
  const peutValider = can('F-53', 'V');

  const columns = useMemo<ColumnDef<AffectationSignalee, unknown>[]>(
    () => [
      {
        id: 'compte',
        header: t('e20.signalees.colonnes.compte'),
        accessorFn: (a) => a.utilisateur.identifiant,
        cell: ({ row }) => (
          <span title={nomComplet(row.original.utilisateur)} className={`fseg-code ${classes.identifiant}`}>
            {row.original.utilisateur.identifiant}
          </span>
        ),
      },
      {
        id: 'profil',
        header: t('e20.signalees.colonnes.profil'),
        accessorFn: (a) => libelleProfil(a.profil, habilitations, a),
        cell: ({ row }) => (
          <span className={classes.profilSignale}>
            {libelleProfil(row.original.profil, habilitations, row.original)}
          </span>
        ),
      },
      {
        id: 'validite',
        header: t('e20.signalees.colonnes.validite'),
        enableSorting: false,
        cell: ({ row }) => (
          <span className={`${classes.secondaire} ${classes.nombres}`}>{libelleValidite(row.original, t)}</span>
        ),
      },
      {
        id: 'signalement',
        header: t('e20.signalees.colonnes.signalement'),
        enableSorting: false,
        cell: ({ row }) => {
          const a = row.original;
          return (
            <div className={`${classes.badges} ${classes.badgesLongs}`}>
              {a.enAttenteValidation && <StatusBadge tone="warning">{t('e20.detail.enAttenteValidation')}</StatusBadge>}
              {a.cumuls.map((c) => (
                <StatusBadge key={c.profils.join('-')} tone={c.nature === 'INCOMPATIBLE' ? 'danger' : 'warning'}>
                  {t(`e20.signalees.cumul.${c.nature}`, {
                    profils: c.profils.map((p) => libelleProfil(p, habilitations)).join(' + '),
                  })}
                </StatusBadge>
              ))}
              {a.derogation && (
                <span className={classes.derogation}>{t('e20.detail.derogation', { motif: a.derogation })}</span>
              )}
            </div>
          );
        },
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        meta: { alignRight: true },
        cell: ({ row }) =>
          row.original.enAttenteValidation && peutValider ? (
            <Button
              size="xs"
              loading={valider.isPending && valider.variables === row.original.id}
              onClick={() =>
                valider.mutate(row.original.id, {
                  onSuccess: () => notifySuccess(t('e20.notifications.profilValide')),
                  onError: notifyError,
                })
              }
            >
              {t('commun.actions.valider')}
            </Button>
          ) : null,
      },
    ],
    [t, habilitations, peutValider, valider],
  );

  if (!data?.length) return null;
  return (
    <TableauListe
      columns={columns}
      data={data}
      getRowId={(a) => a.id}
      title={t('e20.signalees.titre')}
      count={t('e20.signalees.nombre', { count: data.length })}
      ariaLabel={t('e20.signalees.titre')}
    />
  );
}
