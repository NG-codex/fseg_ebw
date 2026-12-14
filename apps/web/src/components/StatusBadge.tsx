import type { ReactNode } from 'react';
import classes from './StatusBadge.module.css';

export type Tone = 'success' | 'info' | 'warning' | 'danger' | 'neutral' | 'primary';

/** Status badge of the design system: always a text, never colour alone (Stitch design system, statuses). */
export function StatusBadge({
  tone = 'neutral',
  children,
  icon,
}: {
  tone?: Tone;
  children: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <span className={`${classes.badge} ${classes[tone]}`}>
      {icon}
      {children}
    </span>
  );
}
