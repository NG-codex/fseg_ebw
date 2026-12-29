import type { ApercuPublication, Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useDemanderPublication } from '../../api/sessions';
import { BoutonTransition } from './BoutonTransition';
import { ResumePublication } from './ResumePublication';
import { raisonDemandePublication } from './sessionRules';
import { useRaison } from './useRaison';

type Props = { session: Session | undefined; apercu: ApercuPublication | undefined; className?: string };

/**
 * « Demander la publication » (F-40 E, W-07 step 6): the head of examinations asks the dean to publish, with a motif;
 * the session does not change. Disabled while a request is pending. The caller checks the right.
 */
export function BoutonDemanderPublication({ session, apercu, className }: Props) {
  const { t } = useTranslation();
  const traduire = useRaison();
  const demande = useDemanderPublication({
    id: session?.id ?? '',
    anneeId: session?.anneeId ?? '',
    version: session?.version ?? 0,
  });
  return (
    <BoutonTransition
      libelle={t('e13.actions.demanderPublication')}
      icone="send"
      raison={traduire(raisonDemandePublication(session, apercu))}
      className={className}
      titre={t('e13.confirmations.demanderPublication.titre')}
      consequences={
        <ResumePublication
          consequences={t('e13.confirmations.demanderPublication.consequences')}
          apercu={apercu}
          avecRefus
        />
      }
      boutonConfirmation={t('e13.confirmations.demanderPublication.bouton')}
      succes={t('e13.confirmations.demanderPublication.succes')}
      mutation={demande}
    />
  );
}
