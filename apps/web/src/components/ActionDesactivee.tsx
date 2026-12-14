import { Button, Tooltip, type ButtonProps } from '@mantine/core';
import type { ReactNode } from 'react';

type Props = ButtonProps & {
  /** Reason shown in a tooltip (session state, missing check). Absent: the button is enabled. */
  reason?: string | null;
  onClick?: () => void;
  children: ReactNode;
};

/**
 * Action shown disabled with its reason, never hidden, when the state does not allow it (rule 1).
 * Having no right at all hides the action (see SiDroit).
 */
export function ActionDesactivee({ reason, children, onClick, ...props }: Props) {
  if (!reason)
    return (
      <Button onClick={onClick} {...props}>
        {children}
      </Button>
    );
  return (
    <Tooltip label={reason} multiline maw={320}>
      <span tabIndex={0} style={{ display: 'inline-block' }}>
        <Button {...props} disabled style={{ pointerEvents: 'none' }}>
          {children}
        </Button>
      </span>
    </Tooltip>
  );
}
