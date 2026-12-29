import type { ApercuReouverture, Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useDemanderReouverture } from '../../api/sessions';
import { BoutonTransition } from './BoutonTransition';
import { ResumeReouverture } from './ResumeReouverture';
import { etatApresReouverture, raisonDemandeReouverture } from './sessionRules';
import { useRaison } from './useRaison';

type Props = { session: Session | undefined; apercu: ApercuReouverture | undefined; className?: string };

/**
 * « Demander la réouverture » (F-78 E, RG-14): the head of examinations asks the dean to reopen a locked session, with
 * a motif; the session stays locked. Disabled while a request is pending, and in a closed year (8.5-a). The caller
 * checks the right.
 */
export function BoutonDemanderReouverture({ session, apercu, className }: Props) {
  const { t } = useTranslation();
  const traduire = useRaison();
  const demande = useDemanderReouverture({
    id: session?.id ?? '',
    anneeId: session?.anneeId ?? '',
    version: session?.version ?? 0,
  });
  const etat = t(`etatsSession.${etatApresReouverture(session, apercu)}`);
  return (
    <BoutonTransition
      libelle={t('e13.actions.demanderReouverture')}
      icone="lock_open"
      raison={traduire(raisonDemandeReouverture(session, apercu))}
      className={className}
      titre={t('e13.confirmations.demanderReouverture.titre')}
      consequences={
        <ResumeReouverture
          consequences={t('e13.confirmations.demanderReouverture.consequences', { etat })}
          apercu={apercu}
        />
      }
      boutonConfirmation={t('e13.confirmations.demanderReouverture.bouton')}
      succes={t('e13.confirmations.demanderReouverture.succes')}
      mutation={demande}
    />
  );
}
