import type { ApercuReouverture } from '@fseg/contrats';
import { Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '../../i18n/formats';

type Props = {
  /** Consequences of the action, said plainly. */
  consequences: string;
  /** Preview of the reopening (`GET /sessions/{id}/reouverture/apercu`); undefined while it is read. */
  apercu: ApercuReouverture | undefined;
  /** Show the pending request (author, date, motif) and the acquired courses cancelled: reopening and refusal. */
  avecDemande?: boolean;
};

/**
 * Body of the reopening confirmations (RG-14): the consequences, the pending request of the head of examinations
 * (who, when, why) and how many acquired courses and units of the session the reopening would cancel.
 */
export function ResumeReouverture({ consequences, apercu, avecDemande = false }: Props) {
  const { t } = useTranslation();
  const demande = avecDemande ? apercu?.demande : null;
  return (
    <Stack gap={8}>
      <Text inherit>{consequences}</Text>
      {demande && (
        <div>
          <Text inherit fw={600}>
            {t('e13.confirmations.demande.titre')}
          </Text>
          <Text inherit>
            {t('e13.confirmations.demande.par', {
              date: formatDateTime(demande.demandeLe),
              par: demande.demandeParNom ?? t('e13.confirmations.demande.auteurInconnu'),
            })}
          </Text>
          <Text inherit>{t('e13.confirmations.demande.motif', { motif: demande.motif })}</Text>
        </div>
      )}
      {apercu && apercu.acquis > 0 && (
        <Text inherit fw={600}>
          {t('e13.confirmations.acquisAnnules', { count: apercu.acquis })}
        </Text>
      )}
    </Stack>
  );
}
