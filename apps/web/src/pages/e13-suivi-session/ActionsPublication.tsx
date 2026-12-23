import type { Session } from '@fseg/contrats';
import { useApercuPublication } from '../../api/sessions';
import { useDroits } from '../../droits/useDroits';
import { BoutonDemanderPublication } from './BoutonDemanderPublication';
import { BoutonPublier } from './BoutonPublier';
import { BoutonRefuserPublication } from './BoutonRefuserPublication';
import { permise } from './sessionRules';

/**
 * Publication in two steps (W-07 steps 6 and 7, DA-63), in the header of É-13 and on the line of the session in the
 * list: the head of examinations asks for it (F-40 E), the dean publishes or refuses it (F-40 V). The preview (pending
 * request, withheld results per motif) is read once, only where the session can be published; the buttons follow
 * the rights held, never a profile code (invariant 11).
 */
export function ActionsPublication({ session, className }: { session: Session | undefined; className?: string }) {
  const { can } = useDroits();
  const apercu = useApercuPublication(session?.id, can('F-40') && permise(session, 'PUBLIER'));
  return (
    <>
      {can('F-40', 'E') && <BoutonDemanderPublication session={session} apercu={apercu.data} className={className} />}
      {can('F-40', 'V') && (
        <>
          <BoutonPublier session={session} apercu={apercu.data} className={className} />
          <BoutonRefuserPublication session={session} apercu={apercu.data} className={className} />
        </>
      )}
    </>
  );
}
