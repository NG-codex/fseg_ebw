import { useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import classes from './DefilementTableau.module.css';
import { useDebordement } from './useDebordement';

type Props = {
  children: ReactNode;
  /** Name of the scrolling area read by screen readers (default: "Table, scrolls sideways"). */
  ariaLabel?: string;
  className?: string;
};

/**
 * Container of a table written by hand (and of the rows of `TableauListe`): while the table fits, nothing changes and
 * its headers can stay stuck under the application header; as soon as it is wider than its card, it scrolls sideways
 * (mouse, touchpad, or the arrow keys once the area has the focus) instead of being cut. A scrolling area is its
 * own scroll container, so the headers then scroll with the table.
 */
export function DefilementTableau({ children, ariaLabel, className }: Props) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const deborde = useDebordement(ref);
  return (
    <div
      ref={ref}
      className={[classes.zone, deborde ? classes.deborde : '', className ?? ''].join(' ')}
      // A scrolling area must be reachable with the keyboard (arrow keys); only when it does scroll.
      tabIndex={deborde ? 0 : undefined}
      role={deborde ? 'region' : undefined}
      aria-label={deborde ? (ariaLabel ?? t('gabarit.defilementTableau')) : undefined}
      data-deborde={deborde || undefined}
    >
      {children}
    </div>
  );
}
