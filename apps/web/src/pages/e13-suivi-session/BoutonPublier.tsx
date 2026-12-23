import type { ApercuPublication, Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { usePublierSession } from '../../api/sessions';
import { BoutonTransition } from './BoutonTransition';
import { ResumePublication } from './ResumePublication';
import { raisonPublication } from './sessionRules';
import { useRaison } from './useRaison';

type Props = { session: Session | undefined; apercu: ApercuPublication | undefined; className?: string };

/**
 * « Publier » (F-40 V, W-07 step 7): enabled on a pending request only. The sensitive confirmation shows the request
 * (author, date, motif) and how many results the publication withholds, per motif, then asks for a motif and the
 * typed word. Shared by the header of the follow-up and by the line of the session in the list, so that the dean
 * publishes without the follow-up (F-28). The caller checks the right.
 */
export function BoutonPublier({ session, apercu, className }: Props) {
  const { t } = useTranslation();
  const traduire = useRaison();
  const publication = usePublierSession({
    id: session?.id ?? '',
    anneeId: session?.anneeId ?? '',
    version: session?.version ?? 0,
  });
  return (
    <BoutonTransition
      libelle={t('e13.actions.publier')}
      icone="public"
      raison={traduire(raisonPublication(session, apercu))}
      className={className}
      titre={t('e13.confirmations.publier.titre')}
      consequences={
        <ResumePublication consequences={t('e13.confirmations.publier.consequences')} apercu={apercu} avecDemande />
      }
      boutonConfirmation={t('e13.confirmations.publier.bouton')}
      motConfirmation={t('e13.confirmations.publier.mot')}
      succes={t('e13.confirmations.publier.succes')}
      mutation={publication}
    />
  );
}
