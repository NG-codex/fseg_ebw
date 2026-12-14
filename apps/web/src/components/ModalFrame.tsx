import { Modal } from '@mantine/core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';
import classes from './ModalFrame.module.css';

export type ModalSize = 'sm' | 'md' | 'lg' | 'full';
const WIDTHS: Record<ModalSize, number | string> = { sm: 480, md: 560, lg: 800, full: '100%' };

type Props = {
  opened: boolean;
  onClose: () => void;
  title: ReactNode;
  icon?: ReactNode;
  size?: ModalSize;
  children: ReactNode;
  footer?: ReactNode;
};

/**
 * Common modal frame (rule 9): centred over the dimmed list, focus trapped, Escape closes, a click outside
 * does not. Sizes: md 560 px, lg 800 px, full screen.
 */
export function ModalFrame({ opened, onClose, title, icon, size = 'md', children, footer }: Props) {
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
      radius="md"
      trapFocus
      returnFocus
      closeOnEscape
      closeOnClickOutside={false}
      styles={{ content: { overflow: 'hidden' }, body: { padding: 0, height: full ? '100%' : undefined } }}
    >
      <div className={classes.content} style={full ? { height: '100%', border: 0, borderRadius: 0 } : undefined}>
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
