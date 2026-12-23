import type { Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useRouvrirSession } from '../../api/sessions';
import { BoutonTransition } from './BoutonTransition';
import { raisonReouverture } from './sessionRules';
import { useRaison } from './useRaison';

/**
 * « Rouvrir » of É-13 (F-36 V): a locked session goes back to « Délibérée » with a motif; the confirmation says that
 * the acquired courses and units of the session are cancelled (never deleted). The caller checks the right.
 */
export function BoutonRouvrir({ session, className }: { session: Session | undefined; className?: string }) {
  const { t } = useTranslation();
  const traduire = useRaison();
  const reouverture = useRouvrirSession({
    id: session?.id ?? '',
    anneeId: session?.anneeId ?? '',
    version: session?.version ?? 0,
  });
  return (
    <BoutonTransition
      libelle={t('e13.actions.rouvrir')}
      icone="lock_open"
      raison={traduire(raisonReouverture(session))}
      className={className}
      titre={t('e13.confirmations.rouvrir.titre')}
      consequences={t('e13.confirmations.rouvrir.consequences')}
      boutonConfirmation={t('e13.confirmations.rouvrir.bouton')}
      succes={t('e13.confirmations.rouvrir.succes')}
      mutation={reouverture}
    />
  );
}
