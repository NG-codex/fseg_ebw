import type { ReactNode } from 'react';
import { ModalError } from './ModalError';
import { ModalFrame, type ModalSize } from './ModalFrame';

type Props = {
  opened: boolean;
  onClose: () => void;
  title: ReactNode;
  size?: ModalSize;
  /** Actions allowed on the element, in the footer ("Edit", "Deactivate"…). */
  actions?: ReactNode;
  error?: unknown;
  /** Reloads the element: "Reload" next to a version conflict or a stale reference. */
  onReload?: () => void;
  children: ReactNode;
};

/**
 * Read-only modal of one element (rule 9): values, tabs if needed, allowed actions in the footer; "Edit"
 * turns the same modal into a form (the parent swaps the content).
 */
export function FenetreDetail({ opened, onClose, title, size = 'lg', actions, error, onReload, children }: Props) {
  return (
    <ModalFrame opened={opened} onClose={onClose} title={title} size={size} footer={actions}>
      <ModalError error={error} onReload={onReload} />
      {children}
    </ModalFrame>
  );
}
