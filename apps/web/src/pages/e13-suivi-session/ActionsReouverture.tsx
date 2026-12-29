import type { Session } from '@fseg/contrats';
import { useApercuReouverture } from '../../api/sessions';
import { useDroits } from '../../droits/useDroits';
import { BoutonDemanderReouverture } from './BoutonDemanderReouverture';
import { BoutonRefuserReouverture } from './BoutonRefuserReouverture';
import { BoutonRouvrir } from './BoutonRouvrir';

type Props = {
  session: Session | undefined;
  className?: string;
  /** Show the request (F-78 E): in the header of the follow-up; the list line only shows the dean's decision. */
  avecDemande?: boolean;
};

/**
 * Reopening of a locked session in two steps (RG-14, four eyes), like the publication: the head of examinations asks
 * for it (F-78 E), the dean reopens or refuses (F-78 V). The preview (pending request, acquired courses cancelled,
 * state reached, closed year) is read once, only for a locked session; the buttons follow the rights held, never a
 * profile code (invariant 11).
 */
export function ActionsReouverture({ session, className, avecDemande = true }: Props) {
  const { can } = useDroits();
  const apercu = useApercuReouverture(session?.id, can('F-78') && session?.etat === 'VERROUILLEE');
  return (
    <>
      {avecDemande && can('F-78', 'E') && (
        <BoutonDemanderReouverture session={session} apercu={apercu.data} className={className} />
      )}
      {can('F-78', 'V') && (
        <>
          <BoutonRouvrir session={session} apercu={apercu.data} className={className} />
          <BoutonRefuserReouverture session={session} apercu={apercu.data} className={className} />
        </>
      )}
    </>
  );
}
