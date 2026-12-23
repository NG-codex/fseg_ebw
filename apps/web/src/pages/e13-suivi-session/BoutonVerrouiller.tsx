import type { Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useVerrouillerSession } from '../../api/sessions';
import { BoutonTransition } from './BoutonTransition';
import { raisonVerrouillage } from './sessionRules';
import { useRaison } from './useRaison';

/**
 * « Verrouiller » of É-13 (F-36 V, RG-26): a published session is locked with a motif; the server creates the acquired
 * courses and units in the same transaction. The caller checks the right.
 */
export function BoutonVerrouiller({ session, className }: { session: Session | undefined; className?: string }) {
  const { t } = useTranslation();
  const traduire = useRaison();
  const verrouillage = useVerrouillerSession({
    id: session?.id ?? '',
    anneeId: session?.anneeId ?? '',
    version: session?.version ?? 0,
  });
  return (
    <BoutonTransition
      libelle={t('e13.actions.verrouiller')}
      icone="lock"
      raison={traduire(raisonVerrouillage(session))}
      variant="outline"
      color="brick"
      className={className}
      titre={t('e13.confirmations.verrouiller.titre')}
      consequences={t('e13.confirmations.verrouiller.consequences')}
      boutonConfirmation={t('e13.confirmations.verrouiller.bouton')}
      succes={t('e13.confirmations.verrouiller.succes')}
      mutation={verrouillage}
    />
  );
}
