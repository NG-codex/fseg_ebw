import type { ModeCalcul, Session } from '@fseg/contrats';
import { SegmentedControl, Stack, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useChangerModeCalcul } from '../../api/sessions';
import { ChampMotif } from '../../components/ChampMotif';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { isMotifValid } from '../../components/motif';
import { notifySuccess } from '../../components/notifications';

type Props = { opened: boolean; onClose: () => void; session: Session; calculee: boolean };

const MODES: ModeCalcul[] = ['PONDERE', 'SIMPLE'];

/** « Changer le mode de calcul » (É-13, RG-65, F-76 E): new mode and mandatory motif; the server recalculates. */
export function FenetreModeCalcul({ opened, onClose, session, calculee }: Props) {
  const { t } = useTranslation();
  const changer = useChangerModeCalcul(session);
  const autre = MODES.find((m) => m !== session.modeCalcul) ?? 'SIMPLE';
  const [mode, setMode] = useState<ModeCalcul>(autre);
  const [motif, setMotif] = useState('');
  const [tente, setTente] = useState(false);

  useEffect(() => {
    if (opened) {
      setMode(autre);
      setMotif('');
      setTente(false);
      changer.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  const soumettre = () => {
    setTente(true);
    if (!isMotifValid(motif) || mode === session.modeCalcul) return;
    changer
      .mutateAsync({ modeCalcul: mode, motif: motif.trim() })
      .then(() => {
        notifySuccess(t('e13.modeCalcul.change'));
        onClose();
      })
      .catch(() => undefined);
  };

  return (
    <FenetreFormulaire
      opened={opened}
      onClose={onClose}
      title={t('e13.modeCalcul.titre')}
      size="md"
      dirty={motif.length > 0}
      onSubmit={soumettre}
      submitLabel={t('e13.modeCalcul.enregistrer')}
      submitting={changer.isPending}
      error={changer.error}
    >
      <Stack gap={6}>
        <Text size="sm" fw={600} id="mode-calcul-nouveau">
          {t('e13.modeCalcul.nouveau')}
        </Text>
        <SegmentedControl
          aria-labelledby="mode-calcul-nouveau"
          value={mode}
          onChange={(v) => setMode(v === 'SIMPLE' ? 'SIMPLE' : 'PONDERE')}
          data={MODES.map((v) => ({ value: v, label: t(`modesCalcul.${v}`) }))}
        />
        <Text size="sm" c="dimmed">
          {t(`modesCalcul.explication.${mode}`)} {t(`modesCalcul.exemple.${mode}`)}
        </Text>
      </Stack>
      <ChampMotif
        label={t('e13.modeCalcul.motif')}
        value={motif}
        onChange={(e) => setMotif(e.currentTarget.value)}
        error={tente && !isMotifValid(motif) ? t('erreurs.motif.tropCourt') : undefined}
      />
      {calculee && (
        <Text size="sm" c="dimmed">
          {t('e13.modeCalcul.aideRecalcul')}
        </Text>
      )}
    </FenetreFormulaire>
  );
}
