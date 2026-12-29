import { Select, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useMatieresTd } from '../../api/evaluations';
import classes from '../../components/SelecteurContexte.module.css';
import { Icon } from '../../components/Icon';
import { useContextSelection } from '../../components/useContextSelection';
import { useAnnee } from '../../context/annee';
import { localized } from '../../i18n/formats';

/**
 * Selector of É-09 for an account that cannot read the formations (F-02), such as a lecturer (ENS): its own
 * matières with TD, served by `GET /notes-td` (validated current assignment, RG-40), searchable by code or title.
 * The common cascading selector needs the list of formations, refused to that account.
 */
export function SelecteurMatieresTd() {
  const { t } = useTranslation();
  const { annee } = useAnnee();
  const { selection, select } = useContextSelection();
  const { data: matieres = [], isSuccess } = useMatieresTd({ annee: annee?.id });

  return (
    <div className={classes.band}>
      <Select
        label={t('e09.mesMatieres.libelle')}
        placeholder={t('e09.mesMatieres.placeholder')}
        searchable
        w={520}
        value={selection.matiere ?? null}
        data={matieres.map((m) => ({
          value: m.id,
          label: t('e09.mesMatieres.option', {
            code: m.code,
            intitule: localized(m.intitule, m.intituleEn),
            formation: m.formation,
            semestre: m.semestre,
          }),
        }))}
        disabled={matieres.length === 0}
        onChange={(v) => {
          const m = matieres.find((x) => x.id === v);
          if (m) select({ formation: m.formationId, semestre: m.semestre, matiere: m.id });
        }}
        leftSection={<Icon name="search" size={18} color="var(--fseg-primary)" />}
        comboboxProps={{ withinPortal: true }}
      />
      {isSuccess && matieres.length === 0 && (
        <Text size="sm" c="dimmed" style={{ alignSelf: 'center' }}>
          {t('e09.mesMatieres.aucune')}
        </Text>
      )}
    </div>
  );
}
