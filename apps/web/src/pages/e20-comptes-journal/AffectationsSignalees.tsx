import type { AffectationSignalee, HabilitationsVue } from '@fseg/contrats';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useAffectationsSignalees } from '../../api/comptes';
import { StatusBadge } from '../../components/StatusBadge';
import { TableauListe } from '../../components/TableauListe';
import { useDroits } from '../../droits/useDroits';
import { libelleProfil, libelleValidite, nomComplet, raisonIncompatibilite } from './affichage';
import classes from './Comptes.module.css';
import { DecisionProfil } from './DecisionProfil';

/**
 * Profiles waiting for the Dean (validation of a profile of `validation_affectation`, or a profile held on an
 * incompatible cumul, DA-64) or reported to them (derogation of a conditional cumul), `GET /affectations-profils`
 * (F-53 L, RG-50): account, profile, the profile it conflicts with and why, motif of the administrator. Shown only
 * when there is one; "Validate" and "Refuse" need F-53 V, each with a motif.
 */
const incompatibles = (a: AffectationSignalee) =>
  a.cumuls.filter((c) => c.nature === 'INCOMPATIBLE').flatMap((c) => c.profils.filter((p) => p !== a.profil));

export function AffectationsSignalees({ habilitations }: { habilitations: HabilitationsVue | undefined }) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { data } = useAffectationsSignalees();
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
        id: 'incompatibleAvec',
        header: t('e20.signalees.colonnes.incompatibleAvec'),
        enableSorting: false,
        cell: ({ row }) => {
          const a = row.original;
          const autres = incompatibles(a);
          if (!autres.length) return null;
          return (
            <div className={`${classes.badges} ${classes.badgesLongs}`}>
              {autres.map((autre) => (
                <span key={autre} className={classes.derogation}>
                  {raisonIncompatibilite({ profil: a.profil, autre }, habilitations, t)}
                </span>
              ))}
            </div>
          );
        },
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
                <span className={classes.derogation}>
                  {t(a.derogationDoyen ? 'e20.signalees.motifAdministrateur' : 'e20.detail.derogation', {
                    motif: a.derogation,
                  })}
                </span>
              )}
              {a.motifValidation && (
                <span className={classes.derogation}>{t('e20.detail.motifDoyen', { motif: a.motifValidation })}</span>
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
            <DecisionProfil
              affectation={row.original}
              identifiant={row.original.utilisateur.identifiant}
              habilitations={habilitations}
              incompatibleAvec={incompatibles(row.original)}
            />
          ) : null,
      },
    ],
    [t, habilitations, peutValider],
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
