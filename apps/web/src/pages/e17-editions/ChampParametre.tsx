import type { EntreeCatalogue } from '@fseg/contrats';
import { Select, TextInput } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { champStyles } from './champStyles';
import type { Option } from './useOptionsEdition';

type Props = {
  parametre: EntreeCatalogue['parametres'][number];
  value: string | undefined;
  options: Option[] | undefined;
  onChange: (v: string | null) => void;
  manquant: boolean;
};

/** One parameter of the chosen document (centre column of É-17), as declared by the catalogue (label served). */
export function ChampParametre({ parametre, value, options, onChange, manquant }: Props) {
  const { t } = useTranslation();
  const { libelle, obligatoire, type } = parametre;
  const error = manquant ? t('erreurs.champ.obligatoire') : undefined;
  if (type === 'date' || type === 'texte')
    return (
      <TextInput
        label={libelle}
        type={type === 'date' ? 'date' : 'text'}
        withAsterisk={obligatoire}
        value={value ?? ''}
        onChange={(e) => onChange(e.currentTarget.value || null)}
        error={error}
        styles={champStyles}
      />
    );
  const data = options ?? [];
  return (
    <Select
      label={libelle}
      withAsterisk={obligatoire}
      placeholder={obligatoire ? t('e17.parametres.choisir') : t('e17.parametres.tous')}
      searchable={data.length > 8}
      clearable={!obligatoire}
      allowDeselect={!obligatoire}
      data={data}
      value={value ?? null}
      onChange={onChange}
      error={error}
      nothingFoundMessage={t('commun.liste.vide')}
      styles={champStyles}
    />
  );
}
