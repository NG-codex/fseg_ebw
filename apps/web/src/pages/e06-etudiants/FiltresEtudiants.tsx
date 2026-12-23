import { SegmentedControl, Select, TextInput } from '@mantine/core';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormations, useNiveaux } from '../../api/referentiel';
import { Icon } from '../../components/Icon';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { localized } from '../../i18n/formats';
import classes from './e06.module.css';
import type { useFiltresEtudiants } from './useFiltresEtudiants';

type Props = { filtres: ReturnType<typeof useFiltresEtudiants> };

/**
 * Filters of the list (V16, v3), on one line inside the list card: search (matricule or name) first, the levels as a
 * segmented control, then speciality, status and sex; the year, rarely changed, on the right.
 * The formations of the year are read only with F-02 (structure of the formations): without it (jury secretary,
 * teacher), the levels come from the shared reference list and the speciality filter is hidden, so that no refused
 * call is made. The years are read only with F-01: without it, the year select shows the open year, read-only.
 */
export function FiltresEtudiants({ filtres }: Props) {
  const { t } = useTranslation();
  const { annees, annee } = useAnnee();
  const { can } = useDroits();
  const litFormations = can('F-02');
  const { recherche, valeur, set } = filtres;
  const { data: formations = [] } = useFormations(recherche.annee, litFormations);
  const { data: niveauxRef = [] } = useNiveaux();
  const q = valeur('q') ?? '';
  const [texte, setTexte] = useState(q);

  // Search sent 300 ms after the last key stroke.
  useEffect(() => {
    if (texte.trim() === q) return;
    const timer = setTimeout(() => set('q', texte.trim() || null), 300);
    return () => clearTimeout(timer);
  }, [texte, q, set]);

  const niveaux = useMemo(() => {
    const vus = new Map<string, string>();
    if (litFormations)
      for (const f of formations) vus.set(f.niveau.code, localized(f.niveau.libelle, f.niveau.libelleEn));
    else for (const n of niveauxRef) if (n.actif) vus.set(n.code, localized(n.libelle, n.libelleEn));
    return [...vus].map(([value, label]) => ({ value, label })).sort((a, b) => a.value.localeCompare(b.value));
  }, [formations, niveauxRef, litFormations]);
  // Without F-01, only the open year served by the dashboard is known: shown read-only.
  const choixAnnees = annees.length > 0 ? annees : annee ? [annee] : [];
  // Specialities of the year; "-" groups the formations without speciality (common core of the filiere).
  const specialites = useMemo(() => {
    const vus = new Map<string, string>();
    for (const f of formations) {
      if (recherche.niveau && f.niveau.code !== recherche.niveau) continue;
      if (f.specialite) vus.set(f.specialite.code, f.specialite.code);
      else vus.set('-', t('e06.filtres.troncCommun'));
    }
    return [...vus].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [formations, recherche.niveau, t]);

  return (
    <div className={classes.filtres} role="search">
      <TextInput
        className={classes.recherche}
        aria-label={t('e06.filtres.recherche')}
        placeholder={t('e06.filtres.recherchePlaceholder')}
        leftSection={<Icon name="search" size={18} />}
        value={texte}
        onChange={(e) => setTexte(e.currentTarget.value)}
      />
      {niveaux.length > 0 && (
        <SegmentedControl
          size="xs"
          classNames={{ root: classes.niveaux, label: classes.niveauLabel }}
          aria-label={t('e06.filtres.niveau')}
          data={[
            { value: '', label: t('commun.tous') },
            ...niveaux.map((n) => ({ value: n.value, label: <span title={n.label}>{n.value}</span> })),
          ]}
          value={recherche.niveau ?? ''}
          onChange={(v) => set('niveau', v || null)}
        />
      )}
      {litFormations && (
        <Select
          w={130}
          aria-label={t('e06.filtres.specialite')}
          placeholder={t('e06.filtres.specialite')}
          data={specialites}
          value={valeur('specialite')}
          onChange={(v) => set('specialite', v)}
          clearable
          searchable
        />
      )}
      <Select
        w={170}
        aria-label={t('e06.filtres.statut')}
        placeholder={t('e06.filtres.statut')}
        data={(['NOUVEAU', 'REDOUBLANT', 'PASSAGE_CONDITIONNEL'] as const).map((s) => ({
          value: s,
          label: t(`e06.statuts.${s}`),
        }))}
        value={recherche.statut ?? null}
        onChange={(v) => set('statut', v)}
        clearable
      />
      <Select
        w={112}
        aria-label={t('e06.filtres.sexe')}
        placeholder={t('e06.filtres.sexe')}
        data={(['F', 'M'] as const).map((s) => ({ value: s, label: t(`e06.sexes.${s}`) }))}
        value={recherche.sexe ?? null}
        onChange={(v) => set('sexe', v)}
        clearable
      />
      {choixAnnees.length > 0 && (
        <Select
          className={classes.annee}
          w={160}
          aria-label={t('e06.filtres.annee')}
          title={t('e06.filtres.annee')}
          placeholder={t('e06.filtres.annee')}
          leftSection={<span className={classes.prefixeAnnee}>{t('e06.filtres.annee')}</span>}
          leftSectionWidth={52}
          data={choixAnnees.map((a) => ({ value: a.id, label: a.libelle }))}
          value={recherche.annee ?? null}
          onChange={(v) => set('annee', v)}
          disabled={annees.length === 0}
          allowDeselect={false}
        />
      )}
    </div>
  );
}
