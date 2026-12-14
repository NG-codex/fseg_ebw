import { Textarea, type TextareaProps } from '@mantine/core';
import { useTranslation } from 'react-i18next';

/** Mandatory motif (at least 10 characters) of any correction of an existing value. */
export function ChampMotif(props: Omit<TextareaProps, 'label'> & { label?: string }) {
  const { t } = useTranslation();
  return (
    <Textarea
      label={props.label ?? t('commun.motif.libelle')}
      description={t('commun.motif.aide')}
      withAsterisk
      autosize
      minRows={2}
      maxRows={5}
      {...props}
    />
  );
}
