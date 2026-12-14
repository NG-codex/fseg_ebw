import { Button, Checkbox, Stack, Text, TextInput } from '@mantine/core';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChampMotif } from './ChampMotif';
import { Icon } from './Icon';
import { ModalError } from './ModalError';
import { ModalFrame } from './ModalFrame';
import { isMotifValid } from './motif';

type Props = {
  opened: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Reminder of the consequences (warning box). */
  consequences: ReactNode;
  confirmLabel: string;
  confirmIcon?: string;
  /** A motif is required (at least 10 characters). */
  requireMotif?: boolean;
  /** Word to type for an irreversible action (e.g. "PUBLIER", V39). */
  confirmWord?: string;
  /** An "I understand" box is required. */
  requireAcknowledgement?: boolean;
  submitting?: boolean;
  error?: unknown;
  onConfirm: (motif: string) => void;
};

/**
 * Confirmation of an irreversible or sensitive action (mockup V39): consequences, motif when required,
 * typed word or "I understand" box, red button enabled only once everything is filled in.
 */
export function ConfirmationSensible({
  opened,
  onClose,
  title,
  consequences,
  confirmLabel,
  confirmIcon,
  requireMotif = false,
  confirmWord,
  requireAcknowledgement = false,
  submitting = false,
  error,
  onConfirm,
}: Props) {
  const { t } = useTranslation();
  const [motif, setMotif] = useState('');
  const [word, setWord] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  useEffect(() => {
    if (!opened) {
      setMotif('');
      setWord('');
      setAcknowledged(false);
    }
  }, [opened]);

  const ready =
    (!requireMotif || isMotifValid(motif)) &&
    (!confirmWord || word.trim().toUpperCase() === confirmWord.toUpperCase()) &&
    (!requireAcknowledgement || acknowledged);

  return (
    <ModalFrame
      opened={opened}
      onClose={onClose}
      size="md"
      title={title}
      icon={<Icon name="warning" size={24} color="var(--fseg-danger)" />}
      footer={
        <>
          <Button variant="default" onClick={onClose} disabled={submitting}>
            {t('commun.actions.annuler')}
          </Button>
          <Button
            color="brick"
            disabled={!ready}
            loading={submitting}
            leftSection={confirmIcon ? <Icon name={confirmIcon} size={16} /> : undefined}
            onClick={() => onConfirm(motif.trim())}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <ModalError error={error} />
      <div
        style={{
          border: '1px solid var(--fseg-warning-border)',
          background: 'var(--fseg-warning-bg)',
          color: 'var(--fseg-on-warning-bg)',
          borderRadius: 8,
          padding: '12px 16px',
          fontSize: 14,
          lineHeight: 1.6,
        }}
      >
        {consequences}
      </div>
      {requireMotif && (
        <ChampMotif
          value={motif}
          onChange={(e) => setMotif(e.currentTarget.value)}
          error={motif.length > 0 && !isMotifValid(motif) ? t('erreurs.champ.motifCourt') : undefined}
        />
      )}
      {confirmWord && (
        <Stack
          gap={8}
          style={{
            border: '1px solid var(--fseg-danger)',
            background: 'var(--fseg-danger-bg)',
            borderRadius: 8,
            padding: '12px 16px',
          }}
        >
          <Text size="xs" fw={600} c="var(--fseg-on-danger-bg)">
            {t('commun.confirmation.saisirMot', { mot: confirmWord })}
          </Text>
          <TextInput
            aria-label={t('commun.confirmation.saisirMot', { mot: confirmWord })}
            value={word}
            onChange={(e) => setWord(e.currentTarget.value)}
            styles={{ input: { borderColor: 'var(--fseg-danger)', fontWeight: 600, letterSpacing: 0.5 } }}
          />
        </Stack>
      )}
      {requireAcknowledgement && (
        <Checkbox
          checked={acknowledged}
          onChange={(e) => setAcknowledged(e.currentTarget.checked)}
          label={t('commun.confirmation.jaiCompris')}
          color="brick"
        />
      )}
    </ModalFrame>
  );
}
