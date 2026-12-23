import type { ApercuPublication, Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useRefuserPublication } from '../../api/sessions';
import { BoutonTransition } from './BoutonTransition';
import { ResumePublication } from './ResumePublication';
import { raisonPublication } from './sessionRules';
import { useRaison } from './useRaison';

type Props = { session: Session | undefined; apercu: ApercuPublication | undefined; className?: string };

/**
 * « Refuser » (F-40 V, W-07 step 7): the dean refuses the pending request with a motif; the request is closed (never
 * deleted) and the session does not change. The caller checks the right.
 */
export function BoutonRefuserPublication({ session, apercu, className }: Props) {
  const { t } = useTranslation();
  const traduire = useRaison();
  const refus = useRefuserPublication({ id: session?.id ?? '', anneeId: session?.anneeId ?? '' });
  return (
    <BoutonTransition
      libelle={t('e13.actions.refuserPublication')}
      icone="block"
      raison={traduire(raisonPublication(session, apercu))}
      variant="outline"
      color="brick"
      className={className}
      titre={t('e13.confirmations.refuserPublication.titre')}
      consequences={
        <ResumePublication
          consequences={t('e13.confirmations.refuserPublication.consequences')}
          apercu={apercu}
          avecDemande
        />
      }
      boutonConfirmation={t('e13.confirmations.refuserPublication.bouton')}
      succes={t('e13.confirmations.refuserPublication.succes')}
      mutation={refus}
    />
  );
}
