import type { ReactNode } from 'react';
import { AideAction } from './AideAction';
import classes from './AideAction.module.css';

type Props = {
  /** The button (or action) the help is about. */
  children: ReactNode;
  /** Base key of the help texts (see `AideAction`). */
  cle: string;
  /** Label of the action, as on its button. */
  libelle: string;
};

/** A button and its "?" kept side by side, even in a bar that wraps (page header, button group, modal footer). */
export function AvecAide({ children, cle, libelle }: Props) {
  return (
    <span className={classes.groupe}>
      {children}
      <AideAction cle={cle} libelle={libelle} />
    </span>
  );
}
