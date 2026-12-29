import type { ApercuReouverture, Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useRefuserReouverture } from '../../api/sessions';
import { BoutonTransition } from './BoutonTransition';
import { ResumeReouverture } from './ResumeReouverture';
import { raisonRefusReouverture } from './sessionRules';
import { useRaison } from './useRaison';

type Props = { session: Session | undefined; apercu: ApercuReouverture | undefined; className?: string };

/**
 * « Refuser la réouverture » (F-78 V, RG-14): the dean refuses the pending request with a motif; the request is closed
 * (never deleted), the session stays locked and the head of examinations is notified. The caller checks the right.
 */
export function BoutonRefuserReouverture({ session, apercu, className }: Props) {
  const { t } = useTranslation();
  const traduire = useRaison();
  const refus = useRefuserReouverture({ id: session?.id ?? '', anneeId: session?.anneeId ?? '' });
  return (
    <BoutonTransition
      libelle={t('e13.actions.refuserReouverture')}
      icone="block"
      raison={traduire(raisonRefusReouverture(session, apercu))}
      variant="outline"
      color="brick"
      className={className}
      titre={t('e13.confirmations.refuserReouverture.titre')}
      consequences={
        <ResumeReouverture
          consequences={t('e13.confirmations.refuserReouverture.consequences')}
          apercu={apercu}
          avecDemande
        />
      }
      boutonConfirmation={t('e13.confirmations.refuserReouverture.bouton')}
      succes={t('e13.confirmations.refuserReouverture.succes')}
      mutation={refus}
    />
  );
}
