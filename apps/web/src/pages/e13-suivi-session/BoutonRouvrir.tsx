import type { ApercuReouverture, Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useRouvrirSession } from '../../api/sessions';
import { BoutonTransition } from './BoutonTransition';
import { ResumeReouverture } from './ResumeReouverture';
import { etatApresReouverture, raisonReouverture } from './sessionRules';
import { useRaison } from './useRaison';

type Props = { session: Session | undefined; apercu: ApercuReouverture | undefined; className?: string };

/**
 * « Rouvrir » (F-78 V, RG-14): the dean accepts the pending request of the head of examinations, with a motif. The
 * session goes back to « Délibérée » (resit) or « Calculée » (normal session); the confirmation shows the request and
 * how many acquired courses and units are cancelled (never deleted). Disabled without a pending request and in a
 * closed year. The caller checks the right; the server refuses the author of the request (four eyes).
 */
export function BoutonRouvrir({ session, apercu, className }: Props) {
  const { t } = useTranslation();
  const traduire = useRaison();
  const reouverture = useRouvrirSession({
    id: session?.id ?? '',
    anneeId: session?.anneeId ?? '',
    version: session?.version ?? 0,
  });
  const etat = t(`etatsSession.${etatApresReouverture(session, apercu)}`);
  return (
    <BoutonTransition
      libelle={t('e13.actions.rouvrir')}
      icone="lock_open"
      raison={traduire(raisonReouverture(session, apercu))}
      className={className}
      titre={t('e13.confirmations.rouvrir.titre')}
      consequences={
        <ResumeReouverture
          consequences={t('e13.confirmations.rouvrir.consequences', { etat })}
          apercu={apercu}
          avecDemande
        />
      }
      boutonConfirmation={t('e13.confirmations.rouvrir.bouton')}
      succes={t('e13.confirmations.rouvrir.succes')}
      mutation={reouverture}
    />
  );
}
