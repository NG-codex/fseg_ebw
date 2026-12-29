import type { Session } from '@fseg/contrats';
import { useDroits } from '../../droits/useDroits';
import { ActionsPublication } from './ActionsPublication';
import { ActionsReouverture } from './ActionsReouverture';
import { BoutonDeliberer } from './BoutonDeliberer';
import { BoutonPvProvisoire } from './BoutonPvProvisoire';
import { BoutonVerrouiller } from './BoutonVerrouiller';
import classes from './suivi.module.css';

/**
 * State actions of the header of É-13 (mockup V31), each with a sensitive confirmation and a motif: provisional
 * report (F-33 E) and closing of the deliberation (F-34 E) of a resit, publication in two steps (F-40 E asks, F-40 V
 * publishes or refuses), locking (F-36 V) and reopening in two steps (F-78 E asks, F-78 V reopens or refuses). An
 * action without its right is hidden; an action the state does not allow (`actionsPermises`) is shown disabled with
 * its reason.
 */
export function ActionsEtat({ session }: { session: Session | undefined }) {
  const { can } = useDroits();
  return (
    <>
      <BoutonPvProvisoire session={session} />
      {can('F-34', 'E') && <BoutonDeliberer session={session} className={classes.bouton} />}
      {can('F-40') && <ActionsPublication session={session} className={classes.bouton} />}
      {can('F-36', 'V') && <BoutonVerrouiller session={session} className={classes.bouton} />}
      {can('F-78') && <ActionsReouverture session={session} className={classes.bouton} />}
    </>
  );
}
