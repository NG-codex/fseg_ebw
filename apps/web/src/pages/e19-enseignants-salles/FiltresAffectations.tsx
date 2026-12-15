import type { Formation, Ue } from '@fseg/contrats';
import { SegmentedControl, Select } from '@mantine/core';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { useContextSelection } from '../../components/useContextSelection';
import { useAnnee } from '../../context/annee';
import { localized } from '../../i18n/formats';
import classes from './affectations.module.css';

type Props = {
  formations: Formation[];
  ues: Ue[];
  filtreUe: string | null;
  onFiltreUe: (ueId: string | null) => void;
};

/** Value of the « All » item of the UE list. */
const TOUTES = '*';

const parCode = <T extends { code: string }>(items: T[]) => [...new Map(items.map((i) => [i.code, i])).values()];

/**
 * Selection bar of V43, at the top of the list card: year, cycle and level (segmented, a few exclusive choices),
 * speciality, UE. The counters of the formation are in the sentence under the title.
 */
export function FiltresAffectations({ formations, ues, filtreUe, onFiltreUe }: Props) {
  const { t } = useTranslation();
  const id = useId();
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

  const segments = (
    cle: string,
    label: string,
    value: string | null,
    data: { value: string; label: string }[],
    onChange: (v: string) => void,
  ) => (
    <div className={classes.liste}>
      <span className={classes.libelle} id={`${id}-${cle}`}>
        {label}
      </span>
      <SegmentedControl
        size="sm"
        aria-labelledby={`${id}-${cle}`}
        // No item is active until a choice is made (nothing is chosen in the user's place).
        value={value ?? ''}
        data={data}
        onChange={onChange}
      />
    </div>
  );

  return (
    <div className={classes.bandeau} role="group" aria-label={t('e19.affectations.selection')}>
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
        {cycles.length > 0 &&
          segments(
            'cycle',
            t('contexte.cycle'),
            cycleId,
            cycles.map((c) => ({ value: c.code, label: localized(c.libelle, c.libelleEn) })),
            (v) => {
              setCycleId(v);
              setNiveauId(null);
              select({ formation: undefined });
            },
          )}
        {niveaux.length > 0 &&
          segments(
            'niveau',
            t('contexte.niveau'),
            niveauId,
            niveaux.map((n) => ({ value: n.code, label: localized(n.libelle, n.libelleEn) })),
            (v) => {
              setNiveauId(v);
              select({ formation: undefined });
            },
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
          300,
        )}
        {liste(
          t('contexte.ue'),
          filtreUe ?? TOUTES,
          [{ value: TOUTES, label: t('commun.toutes') }, ...ues.map((u) => ({ value: u.id, label: u.code }))],
          (v) => onFiltreUe(v && v !== TOUTES ? v : null),
          110,
        )}
      </div>
    </div>
  );
}
