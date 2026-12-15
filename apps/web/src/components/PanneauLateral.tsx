import { ActionIcon } from '@mantine/core';
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';
import { ModalError } from './ModalError';
import classes from './PanneauLateral.module.css';

type Props = {
  /** Name of the panel, read by screen readers and shown small above the content ("Student record"). */
  title: string;
  onClose: () => void;
  /** Allowed actions, at the bottom of the panel. */
  actions?: ReactNode;
  error?: unknown;
  /** Changes when another element is shown: focus goes back to the top of the panel. */
  cle?: string | null;
  children: ReactNode;
};

/**
 * Side panel (v3, DA-53): the record of an element opens beside its list, which stays usable; another row
 * replaces the content. Escape or the close button closes it. Creation and edit forms stay in centred modals.
 */
export function PanneauLateral({ title, onClose, actions, error, cle, children }: Props) {
  const { t } = useTranslation();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, [cle]);

  const clavier = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape' && !e.defaultPrevented) {
      e.stopPropagation();
      onClose();
    }
  };

  return (
    <aside ref={ref} tabIndex={-1} aria-label={title} className={classes.panneau} onKeyDown={clavier}>
      <div className={classes.tete}>
        <p className={classes.titre}>{title}</p>
        <ActionIcon variant="subtle" color="gray" onClick={onClose} aria-label={t('commun.actions.fermer')}>
          <Icon name="close" size={20} />
        </ActionIcon>
      </div>
      <div className={classes.corps} key={cle ?? undefined}>
        <ModalError error={error} />
        {children}
      </div>
      {actions && <div className={classes.pied}>{actions}</div>}
    </aside>
  );
}
