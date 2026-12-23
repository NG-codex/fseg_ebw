import type { Session } from '@fseg/contrats';
import { Button, FileInput, Group, Paper, Stack, Text, TextInput, Title } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage, saveFile } from '../../api/client';
import {
  telechargerElementsDeliberation,
  useDeposerElementsDeliberation,
  useElementsDeliberation,
} from '../../api/jurys';
import { notifyError, notifySuccess } from '../../components/notifications';
import { useDroits } from '../../droits/useDroits';

const ETATS_DEPOT: readonly Session['etat'][] = ['DELIBEREE', 'PUBLIEE', 'VERROUILLEE'];

/**
 * Signed deliberation documents (W-07 step 4): once the session is deliberated, the jury secretary (F-34 E) uploads
 * the reference and the PDF signed by the jury, once; it is then frozen and can be downloaded (F-34 L).
 */
export function ElementsSignes({ session }: { session: Session }) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const elements = useElementsDeliberation(session.id, can('F-34', 'L'));
  const deposer = useDeposerElementsDeliberation(session.id);
  const [reference, setReference] = useState('');
  const [fichier, setFichier] = useState<File | null>(null);
  if (!can('F-34', 'L')) return null;
  const depose = elements.data ?? null;
  const permis = ETATS_DEPOT.includes(session.etat);

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Title order={4}>{t('e15.elements.titre')}</Title>
        {depose ? (
          <Group justify="space-between">
            <Text size="sm">
              {t('e15.elements.depose', {
                date: depose.deposeLe ? new Intl.DateTimeFormat('fr-FR').format(new Date(depose.deposeLe)) : '',
                nom: depose.deposePar ?? '',
                reference: depose.reference,
              })}
            </Text>
            <Button
              variant="default"
              size="compact-sm"
              onClick={() =>
                void telechargerElementsDeliberation(session.id)
                  .then(({ blob, name }) => saveFile(blob, name ?? 'elements-deliberation.pdf'))
                  .catch(notifyError)
              }
            >
              {t('e15.elements.telecharger')}
            </Button>
          </Group>
        ) : !permis || !can('F-34', 'E') ? (
          <Text size="sm" c="dimmed">
            {t('e15.elements.attente')}
          </Text>
        ) : (
          <Group align="flex-end">
            <TextInput
              label={t('e15.elements.reference')}
              value={reference}
              onChange={(e) => setReference(e.currentTarget.value)}
              required
            />
            <FileInput
              label={t('e15.elements.fichier')}
              accept="application/pdf"
              value={fichier}
              onChange={setFichier}
              required
            />
            <Button
              loading={deposer.isPending}
              disabled={!fichier || reference.trim().length < 3}
              onClick={() =>
                fichier &&
                deposer.mutate(
                  { reference: reference.trim(), fichier },
                  { onSuccess: () => notifySuccess(t('e15.elements.succes')) },
                )
              }
            >
              {t('e15.elements.deposer')}
            </Button>
          </Group>
        )}
        {deposer.error ? (
          <Text size="sm" c="red">
            {errorMessage(deposer.error)}
          </Text>
        ) : null}
      </Stack>
    </Paper>
  );
}
