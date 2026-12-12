import { SimpleGrid, TextInput } from '@mantine/core';
import { useTranslation } from 'react-i18next';

type Props = {
  libelle: string;
  fr: string;
  en: string;
  onFr: (v: string) => void;
  onEn: (v: string) => void;
  erreurFr?: string;
  erreurEn?: string;
  lectureSeule: boolean;
  requis?: boolean;
};

/**
 * A text and its translation side by side (V04): French on the left, English on the right whatever the input
 * language (criterion 8). Both are typed by hand in version 1.0 (automatic translation RG-41 in version 1.1).
 */
export function ChampTraduit({ libelle, fr, en, onFr, onEn, erreurFr, erreurEn, lectureSeule, requis }: Props) {
  const { t } = useTranslation();
  return (
    <SimpleGrid cols={2} spacing="sm">
      <TextInput
        label={t('e21.champs.enFrancais', { libelle })}
        withAsterisk={requis}
        readOnly={lectureSeule}
        value={fr}
        onChange={(e) => onFr(e.currentTarget.value)}
        error={erreurFr}
      />
      <TextInput
        label={t('e21.champs.enAnglais', { libelle })}
        withAsterisk={requis}
        readOnly={lectureSeule}
        value={en}
        onChange={(e) => onEn(e.currentTarget.value)}
        error={erreurEn}
      />
    </SimpleGrid>
  );
}
