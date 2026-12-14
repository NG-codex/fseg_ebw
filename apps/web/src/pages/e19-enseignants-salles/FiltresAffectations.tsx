import type { Formation, Ue } from '@fseg/contrats';
import { Select } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { useContextSelection } from '../../components/useContextSelection';
import { useAnnee } from '../../context/annee';
import { formatNumber, localized } from '../../i18n/formats';
import classes from './affectations.module.css';

type Props = {
  formations: Formation[];
  ues: Ue[];
  filtreUe: string | null;
  onFiltreUe: (ueId: string | null) => void;
  compteurs: { matieres: number; avecResponsable: number; sansResponsable: number; aValider: number } | null;
  /** Opens the batch validation (validation right only). */
  onAValider?: () => void;
};

/** Value of the « All » item of the UE list. */
const TOUTES = '*';

const parCode = <T extends { code: string }>(items: T[]) => [...new Map(items.map((i) => [i.code, i])).values()];

/** Selection band of V43: year, cycle, level, speciality, UE, then counters of the formation. */
export function FiltresAffectations({ formations, ues, filtreUe, onFiltreUe, compteurs, onAValider }: Props) {
  const { t } = useTranslation();
  const { annee, annees, select: choisirAnnee } = useAnnee();
  const { selection, select } = useContextSelection();
  const formation = formations.find((f) => f.id === selection.formation);
  const [cycleId, setCycleId] = useState<string | null>(formation?.cycle.code ?? null);
  const [niveauId, setNiveauId] = useState<string | null>(formation?.niveau.code ?? null);
  useEffect(() => {
    if (formation) {
      setCycleId(formation.cycle.code);
      setNiveauId(formation.niveau.code);
    }
  }, [formation]);

  // Cycles and levels by their code (the formations of the year carry no identifier for them).
  const cycles = parCode(formations.map((f) => f.cycle));
  const niveaux = parCode(formations.filter((f) => f.cycle.code === cycleId).map((f) => f.niveau)).sort(
    (a, b) => a.ordre - b.ordre,
  );
  const specialites = formations.filter((f) => f.cycle.code === cycleId && f.niveau.code === niveauId);
  const chevron = <Icon name="expand_more" size={18} color="var(--fseg-ink-secondary)" />;

  const liste = (
    label: string,
    value: string | null,
    data: { value: string; label: string }[],
    onChange: (v: string | null) => void,
    w: number,
  ) => (
    <label className={classes.liste}>
      <span className={classes.libelle}>{label}</span>
      <Select
        size="sm"
        w={w}
        aria-label={label}
        placeholder={t('contexte.choisir')}
        value={value}
        data={data}
        disabled={data.length === 0}
        onChange={onChange}
        rightSection={chevron}
        comboboxProps={{ withinPortal: true }}
      />
    </label>
  );

  return (
    <section className={classes.bandeau} aria-label={t('e19.affectations.selection')}>
      <div className={classes.listes}>
        {liste(
          t('e19.affectations.annee'),
          annee?.id ?? null,
          annees.map((a) => ({ value: a.id, label: a.libelle })),
          (v) => {
            if (v) choisirAnnee(v);
            select({ formation: undefined });
          },
          120,
        )}
        {liste(
          t('contexte.cycle'),
          cycleId,
          cycles.map((c) => ({ value: c.code, label: localized(c.libelle, c.libelleEn) })),
          (v) => {
            setCycleId(v);
            setNiveauId(null);
            select({ formation: undefined });
          },
          110,
        )}
        {liste(
          t('contexte.niveau'),
          niveauId,
          niveaux.map((n) => ({ value: n.code, label: localized(n.libelle, n.libelleEn) })),
          (v) => {
            setNiveauId(v);
            select({ formation: undefined });
          },
          120,
        )}
        {liste(
          t('contexte.specialite'),
          selection.formation ?? null,
          specialites.map((f) => ({
            value: f.id,
            label: `${f.specialite?.code ?? f.filiere.code} – ${f.specialite ? localized(f.specialite.libelle, f.specialite.libelleEn) : localized(f.filiere.libelle, f.filiere.libelleEn)}`,
          })),
          (v) => {
            onFiltreUe(null);
            select({ formation: v ?? undefined });
          },
          360,
        )}
        {liste(
          t('contexte.ue'),
          filtreUe ?? TOUTES,
          [{ value: TOUTES, label: t('commun.toutes') }, ...ues.map((u) => ({ value: u.id, label: u.code }))],
          (v) => onFiltreUe(v && v !== TOUTES ? v : null),
          110,
        )}
      </div>
      {compteurs && (
        <div className={classes.compteurs}>
          <span>
            {t('e19.affectations.compteMatieres', {
              count: compteurs.matieres,
              n: formatNumber(compteurs.matieres),
              avec: formatNumber(compteurs.avecResponsable),
            })}
          </span>
          {compteurs.sansResponsable > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <StatusBadge tone="warning">
                {t('e19.affectations.compteSansResponsable', {
                  count: compteurs.sansResponsable,
                  n: formatNumber(compteurs.sansResponsable),
                })}
              </StatusBadge>
            </>
          )}
          {compteurs.aValider > 0 && (
            <>
              <span aria-hidden="true">·</span>
              {onAValider ? (
                <button type="button" className={classes.lien} onClick={onAValider}>
                  {t('e19.affectations.compteAValider', {
                    count: compteurs.aValider,
                    n: formatNumber(compteurs.aValider),
                  })}
                </button>
              ) : (
                <span>
                  {t('e19.affectations.compteAValider', {
                    count: compteurs.aValider,
                    n: formatNumber(compteurs.aValider),
                  })}
                </span>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
