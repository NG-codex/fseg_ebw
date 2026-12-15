import type { Formation } from '@fseg/contrats';
import { SegmentedControl, Select } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { localized } from '../../i18n/formats';
import classes from './PageAutorisations.module.css';

type Props = {
  formations: Formation[];
  semestre: number;
  formation: Formation | undefined;
  onSemestre: (semestre: number) => void;
  onFormation: (formationId: string) => void;
};

/**
 * Filters of the permission lists (É-08, v3), on one line at the top of the list card: semester and level as
 * segmented controls, then speciality or filiere. The threshold of the semester is in the page subtitle.
 */
export function FiltresAutorisations({ formations, semestre, formation, onSemestre, onFormation }: Props) {
  const { t } = useTranslation();
  const niveaux = [...new Map(formations.map((f) => [f.niveau.code, f.niveau])).values()].sort(
    (a, b) => a.ordre - b.ordre,
  );
  const parCode = (x: Formation, y: Formation) =>
    (x.specialite?.code ?? x.filiere.code).localeCompare(y.specialite?.code ?? y.filiere.code);
  const duNiveau = formations.filter((f) => f.niveau.code === formation?.niveau.code).sort(parCode);
  const choisirNiveau = (code: string) => {
    const premiere = formations.filter((f) => f.niveau.code === code).sort(parCode)[0];
    if (premiere) onFormation(premiere.id);
  };

  return (
    <div role="group" aria-label={t('e08.filtres.aria')} className={classes.filters}>
      <SegmentedControl
        size="xs"
        classNames={{ root: classes.segments, label: classes.segmentLabel }}
        aria-label={t('e08.filtres.semestre')}
        value={String(semestre)}
        onChange={(v) => onSemestre(Number(v))}
        data={[1, 2].map((s) => ({ value: String(s), label: t('e08.filtres.semestreN', { semestre: s }) }))}
      />
      {niveaux.length > 0 && (
        <SegmentedControl
          size="xs"
          classNames={{ root: classes.segments, label: classes.segmentLabel }}
          aria-label={t('e08.filtres.niveau')}
          value={formation?.niveau.code ?? ''}
          onChange={choisirNiveau}
          data={niveaux.map((n) => ({
            value: n.code,
            label: <span title={localized(n.libelle, n.libelleEn)}>{n.code}</span>,
          }))}
        />
      )}
      <Select
        aria-label={t('e08.filtres.specialite')}
        className={classes.specialite}
        value={formation?.id ?? null}
        placeholder={t('e08.filtres.choisir')}
        onChange={(v) => v && onFormation(v)}
        data={duNiveau.map((f) => {
          const element = f.specialite ?? f.filiere;
          return { value: f.id, label: `${element.code} – ${localized(element.libelle, element.libelleEn)}` };
        })}
      />
    </div>
  );
}
