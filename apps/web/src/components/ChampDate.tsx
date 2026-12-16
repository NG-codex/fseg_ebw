import { DateInput, DatesProvider, type DateInputProps } from '@mantine/dates';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import 'dayjs/locale/fr';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

// Lets a date be typed as 15/12/2026 in every date field (Mantine parses typed text with dayjs).
dayjs.extend(customParseFormat);

/** Day names, month names and first day of the week in the language of the account, for every date field. */
export function LangueDates({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  return (
    <DatesProvider settings={{ locale: i18n.language === 'en' ? 'en' : 'fr', firstDayOfWeek: 1 }}>
      {children}
    </DatesProvider>
  );
}

type Props = Omit<DateInputProps, 'onChange'> & {
  /** ISO date "YYYY-MM-DD", or "" when the field is emptied (the forms keep strings). */
  onChange?: (value: string) => void;
};

/**
 * Date field of the forms: typed as DD/MM/YYYY in both languages (house format), with a calendar; value kept as
 * an ISO date. Replaces the browser's date field, whose format follows the browser, not the interface.
 */
export function ChampDate({ onChange, ...props }: Props) {
  const { t } = useTranslation();
  return (
    <DateInput
      valueFormat="DD/MM/YYYY"
      placeholder={t('commun.date.format')}
      allowDeselect={false}
      {...props}
      onChange={(value) => onChange?.(value ?? '')}
    />
  );
}
