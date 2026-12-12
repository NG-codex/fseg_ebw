import type { Autorisations, Formation } from '@fseg/contrats';
import { Select } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { formatAmount, localized } from '../../i18n/formats';
import classes from './PageAutorisations.module.css';

type Props = {
  formations: Formation[];
  semestre: number;
  formation: Formation | undefined;
  liste: Autorisations | undefined;
  onSemestre: (semestre: number) => void;
  onFormation: (formationId: string) => void;
};

/** Filters of the permission lists (É-08): semester (with its threshold), level, then speciality or filiere. */
export function FiltresAutorisations({ formations, semestre, formation, liste, onSemestre, onFormation }: Props) {
  const { t } = useTranslation();
  const niveaux = [...new Map(formations.map((f) => [f.niveau.code, f.niveau])).values()].sort(
    (a, b) => a.ordre - b.ordre,
  );
  const duNiveau = formations
    .filter((f) => f.niveau.code === formation?.niveau.code)
    .sort((a, b) => (a.specialite?.code ?? a.filiere.code).localeCompare(b.specialite?.code ?? b.filiere.code));
  // The server gives the threshold of the semester listed only.
  const seuil = (s: number) => (liste?.semestre === s ? liste.seuil : undefined);

  return (
    <section aria-label={t('e08.filtres.aria')} className={classes.filters}>
      <div className={classes.filterFields}>
        <Select
          label={t('e08.filtres.semestre')}
          classNames={{ label: classes.filterLabel }}
          w={240}
          value={String(semestre)}
          onChange={(v) => v && onSemestre(Number(v))}
          data={[1, 2].map((s) => ({
            value: String(s),
            label:
              seuil(s) !== undefined
                ? t('e08.filtres.semestreSeuil', { semestre: s, seuil: formatAmount(seuil(s) ?? 0) })
                : t('e08.filtres.semestreN', { semestre: s }),
          }))}
        />
        <Select
          label={t('e08.filtres.niveau')}
          classNames={{ label: classes.filterLabel }}
          w={160}
          value={formation?.niveau.code ?? null}
          placeholder={t('e08.filtres.choisir')}
          onChange={(v) => {
            const premiere = formations
              .filter((f) => f.niveau.code === v)
              .sort((x, y) =>
                (x.specialite?.code ?? x.filiere.code).localeCompare(y.specialite?.code ?? y.filiere.code),
              )[0];
            if (premiere) onFormation(premiere.id);
          }}
          data={niveaux.map((n) => ({ value: n.code, label: localized(n.libelle, n.libelleEn) }))}
        />
        <Select
          label={t('e08.filtres.specialite')}
          classNames={{ label: classes.filterLabel }}
          w={340}
          value={formation?.id ?? null}
          placeholder={t('e08.filtres.choisir')}
          onChange={(v) => v && onFormation(v)}
          data={duNiveau.map((f) => {
            const element = f.specialite ?? f.filiere;
            return { value: f.id, label: `${element.code} – ${localized(element.libelle, element.libelleEn)}` };
          })}
        />
      </div>
      {liste && (
        <p className={classes.summary}>
          {t('e08.filtres.resume', {
            count: liste.elements.length,
            semestre: liste.semestre,
            seuil: formatAmount(seuil(liste.semestre) ?? 0),
          })}
        </p>
      )}
    </section>
  );
}
