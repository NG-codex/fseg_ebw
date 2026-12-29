import type { Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useApercuPublication } from '../../api/sessions';
import { Banner } from '../../components/Banner';
import { useDroits } from '../../droits/useDroits';
import { formatDateTime } from '../../i18n/formats';
import { permise } from './sessionRules';

/**
 * Last refusal of a publication request (6.36-a): date, author and motif of the dean's refusal, shown on É-13 while
 * no new request is pending. Same preview as the publication buttons (one request, shared by TanStack Query).
 */
export function DernierRefusPublication({ session }: { session: Session | undefined }) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const apercu = useApercuPublication(session?.id, can('F-40') && permise(session, 'PUBLIER'));
  const refus = apercu.data && !apercu.data.demande ? apercu.data.dernierRefus : null;
  if (!refus) return null;
  return (
    <Banner tone="warning" title={t('e13.publication.refus.titre')}>
      {t('e13.publication.refus.texte', {
        date: formatDateTime(refus.decisionLe ?? refus.demandeLe),
        par: refus.decisionParNom ?? t('e13.confirmations.demande.auteurInconnu'),
        motif: refus.motifDecision ?? '',
      })}
    </Banner>
  );
}
