import type { ModeCalcul } from '@fseg/contrats';
import { Paper, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';

type Props = {
  /** Calculation mode of the session (RG-65); nothing is shown while it is unknown. */
  mode: ModeCalcul | null | undefined;
  /** Resit session: the mode is the one of the normal session. */
  rattrapage?: boolean;
};

/**
 * Calculation mode of the final mark of a course (RG-65), shown to everyone who handles marks (É-09, É-11, É-12,
 * É-13, É-14) with one sentence and a worked example; never printed on a PV or any edited document.
 */
export function ModeCalculSession({ mode, rattrapage = false }: Props) {
  const { t } = useTranslation();
  if (!mode) return null;
  return (
    <Paper withBorder p="sm" radius="md" role="note" data-testid="mode-calcul-session">
      <Text size="sm" fw={600}>
        {t('modesCalcul.titre', { mode: t(`modesCalcul.${mode}`) })}
      </Text>
      <Text size="sm">{t(`modesCalcul.explication.${mode}`)}</Text>
      <Text size="sm" c="dimmed">
        {t(`modesCalcul.exemple.${mode}`)}
      </Text>
      {rattrapage && (
        <Text size="sm" c="dimmed">
          {t('e13.nouvelleSession.aideModeRattrapage')}
        </Text>
      )}
    </Paper>
  );
}
