import { Button, Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/client';
import { Banner } from './Banner';
import { ErreurAcces } from './ErreurAcces';
import { Icon } from './Icon';
import { presentationErreur } from './presentationErreur';
import { ReferenceErreur } from './ReferenceErreur';

type Props = {
  /** Error of the failed load (API error or network failure). */
  error: unknown;
  /** Sends the request again: shows "Try again". */
  onRetry?: () => void;
  /** The new attempt is under way (the button turns into a spinner). */
  retrying?: boolean;
  /** Banner for a card or a modal; otherwise a centred block, in place of a list or a page content. */
  compact?: boolean;
  /** Short title replacing the one of the category ("Could not load", "Item not found"…). */
  title?: ReactNode;
};

/**
 * Failed load (common frame): an icon, a short title, the server message (already translated, never hidden), then
 * what to do: "Try again" when the screen gives `onRetry`, a sentence otherwise (an error that cannot be solved by
 * trying again says what to do), and for a technical error the reference to give to the administrator. A refused
 * access (category `autorisation`) is shown by `ErreurAcces`.
 */
export function EtatErreur({ error, onRetry, retrying = false, compact = false, title }: Props) {
  const { t } = useTranslation();
  const p = presentationErreur(error, { avecReessai: !!onRetry });
  if (p.categorie === 'autorisation') return <ErreurAcces error={error} compact={compact} />;

  const titre = title ?? t(p.cleTitre);
  const conseil = p.cleConseil ? t(p.cleConseil) : null;
  const reference = p.reference ? <ReferenceErreur reference={p.reference} /> : null;
  const bouton = onRetry ? (
    <Button
      variant="default"
      size={compact ? 'xs' : 'sm'}
      leftSection={<Icon name="refresh" size={18} />}
      loading={retrying}
      onClick={onRetry}
    >
      {t('commun.actions.reessayer')}
    </Button>
  ) : null;

  if (compact)
    return (
      <Banner tone="danger" icon={p.icone} title={titre} action={bouton}>
        <div>{errorMessage(error)}</div>
        {conseil && <div>{conseil}</div>}
        {reference && <div>{reference}</div>}
      </Banner>
    );
  return (
    <Stack role="alert" align="center" gap={8} py={36} px="md">
      <span
        aria-hidden="true"
        style={{
          display: 'grid',
          placeItems: 'center',
          width: 56,
          height: 56,
          borderRadius: '50%',
          background: 'var(--fseg-danger-bg)',
        }}
      >
        <Icon name={p.icone} size={28} color="var(--fseg-danger)" />
      </span>
      <Text fw={700} size="lg" ta="center">
        {titre}
      </Text>
      <Text size="md" ta="center" maw={560}>
        {errorMessage(error)}
      </Text>
      {conseil && (
        <Text size="sm" c="dimmed" ta="center" maw={560}>
          {conseil}
        </Text>
      )}
      {reference && (
        <Text size="sm" c="dimmed" ta="center">
          {reference}
        </Text>
      )}
      {bouton}
    </Stack>
  );
}
