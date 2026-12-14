import { Button, Tooltip, type ButtonProps } from '@mantine/core';
import type { ReactNode } from 'react';
import classes from './suivi.module.css';

type Props = ButtonProps & { reason?: string | null; onClick?: () => void; children: ReactNode };

/**
 * Full-width action of a block (mockup V31): like ActionDesactivee — shown disabled with its reason in a tooltip
 * when the state forbids it — but keeping the full width of the card.
 */
export function BoutonLarge({ reason, onClick, children, ...props }: Props) {
  if (!reason)
    return (
      <Button fullWidth className={classes.boutonLarge} onClick={onClick} {...props}>
        {children}
      </Button>
    );
  return (
    <Tooltip label={reason} multiline maw={320}>
      <div tabIndex={0} aria-label={reason}>
        <Button fullWidth className={classes.boutonLarge} {...props} disabled style={{ pointerEvents: 'none' }}>
          {children}
        </Button>
      </div>
    </Tooltip>
  );
}
