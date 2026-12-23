import { Modal } from '@mantine/core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';
import classes from './ModalFrame.module.css';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';
// xl: large window (80 % of the screen, the list stays visible behind): student record (DA-55).
const WIDTHS: Record<ModalSize, number | string> = { sm: 480, md: 560, lg: 800, xl: '80%', full: '100%' };

type Props = {
  opened: boolean;
  onClose: () => void;
  title: ReactNode;
  icon?: ReactNode;
  size?: ModalSize;
  children: ReactNode;
  footer?: ReactNode;
  /**
   * Escape closes the modal (default). False for a modal that must not be closed by mistake (temporary password
   * shown once): only its buttons close it.
   */
  closeOnEscape?: boolean;
};

/**
 * Common modal frame (rule 9, v3 look): centred over the dimmed list, focus trapped, Escape closes (unless
 * `closeOnEscape` is false), a click outside does not. Sizes: md 560 px, lg 800 px, xl 80 % of the screen, full screen.
 */
export function ModalFrame({
  opened,
  onClose,
  title,
  icon,
  size = 'md',
  children,
  footer,
  closeOnEscape = true,
}: Props) {
  const { t } = useTranslation();
  const full = size === 'full';
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size={WIDTHS[size]}
      fullScreen={full}
      withCloseButton={false}
      padding={0}
      radius="lg"
      trapFocus
      returnFocus
      closeOnEscape={closeOnEscape}
      closeOnClickOutside={false}
      styles={{ content: { overflow: 'hidden' }, body: { padding: 0, height: full ? '100%' : undefined } }}
    >
      <div className={classes.content} style={full ? { height: '100%', borderRadius: 0 } : undefined}>
        <div className={classes.header}>
          <h2 className={classes.title}>
            {icon}
            {title}
          </h2>
          <button type="button" className={classes.close} onClick={onClose} aria-label={t('commun.actions.fermer')}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className={classes.body} style={full ? { flex: 1 } : { maxHeight: 'calc(100vh - 220px)' }}>
          {children}
        </div>
        {footer && <div className={classes.footer}>{footer}</div>}
      </div>
    </Modal>
  );
}
