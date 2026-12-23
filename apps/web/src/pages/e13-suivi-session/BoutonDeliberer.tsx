import type { Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useDeliberer } from '../../api/deliberation';
import { BoutonTransition } from './BoutonTransition';
import { raisonDeliberation } from './deliberationRules';
import { useRaison } from './useRaison';

/**
 * « Délibérer » (F-34 E): the jury closes the deliberation of a resit in provisional report, with a motif
 * (PV_PROVISOIRE → DELIBEREE); the publication follows (request, then validation). Shown in the header of É-13 and on
 * the line of the session in the list, since the jury secretary has no follow-up (F-28). The caller checks the right.
 */
export function BoutonDeliberer({ session, className }: { session: Session | undefined; className?: string }) {
  const { t } = useTranslation();
  const traduire = useRaison();
  const deliberation = useDeliberer({
    id: session?.id ?? '',
    anneeId: session?.anneeId ?? '',
    version: session?.version ?? 0,
  });
  return (
    <BoutonTransition
      libelle={t('e13.actions.deliberer')}
      icone="gavel"
      raison={traduire(raisonDeliberation(session))}
      className={className}
      titre={t('e13.confirmations.deliberer.titre')}
      consequences={t('e13.confirmations.deliberer.consequences')}
      boutonConfirmation={t('e13.confirmations.deliberer.bouton')}
      succes={t('e13.confirmations.deliberer.succes')}
      mutation={deliberation}
    />
  );
}
