import type { ApercuPublication } from '@fseg/contrats';
import { Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '../../i18n/formats';

type Props = {
  /** Consequences of the action, said plainly. */
  consequences: string;
  /** Preview of the publication (`GET /sessions/{id}/publication/apercu`); undefined while it is read. */
  apercu: ApercuPublication | undefined;
  /** Show the pending request (author, date, motif): publication and refusal. */
  avecDemande?: boolean;
  /** Show the last refusal (date, author, motif) when no request is pending: new request (6.36-a). */
  avecRefus?: boolean;
};

/**
 * Body of the publication confirmations (W-07, DA-63): the consequences, the pending request of the head of
 * examinations (who, when, why) and the number of students whose results the publication would withhold, per motif
 * (unpaid fees, unsettled moratorium), as computed by the server without writing anything.
 */
export function ResumePublication({ consequences, apercu, avecDemande = false, avecRefus = false }: Props) {
  const { t } = useTranslation();
  const demande = avecDemande ? apercu?.demande : null;
  const refus = avecRefus && !apercu?.demande ? apercu?.dernierRefus : null;
  const retenues = apercu ? apercu.retenues.nonPaye + apercu.retenues.moratoire : null;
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
      {refus && (
        <div>
          <Text inherit fw={600}>
            {t('e13.publication.refus.titre')}
          </Text>
          <Text inherit>
            {t('e13.publication.refus.texte', {
              date: formatDateTime(refus.decisionLe ?? refus.demandeLe),
              par: refus.decisionParNom ?? t('e13.confirmations.demande.auteurInconnu'),
              motif: refus.motifDecision ?? '',
            })}
          </Text>
        </div>
      )}
      {retenues === null ? (
        <Text inherit>{t('e13.confirmations.retenuesEnCours')}</Text>
      ) : retenues === 0 ? (
        <Text inherit>{t('e13.confirmations.aucuneRetenue')}</Text>
      ) : (
        <div>
          <Text inherit fw={600}>
            {t('e13.confirmations.retenues', { count: retenues })}
          </Text>
          <Text inherit>
            {t('e13.confirmations.retenuesDetail', {
              nonPaye: apercu!.retenues.nonPaye,
              moratoire: apercu!.retenues.moratoire,
            })}
          </Text>
        </div>
      )}
    </Stack>
  );
}
