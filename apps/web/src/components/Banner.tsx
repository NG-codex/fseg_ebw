import { Alert } from '@mantine/core';
import type { ReactNode } from 'react';
import { Icon } from './Icon';

export type BannerTone = 'info' | 'success' | 'warning' | 'danger';

const STYLES: Record<BannerTone, { background: string; border: string; text: string; icon: string }> = {
  info: {
    background: 'var(--fseg-info-bg)',
    border: 'var(--fseg-info-border)',
    text: 'var(--fseg-on-info-bg)',
    icon: 'info',
  },
  success: {
    background: 'var(--fseg-success-bg)',
    border: 'var(--fseg-success-border)',
    text: 'var(--fseg-on-success-bg)',
    icon: 'check_circle',
  },
  warning: {
    background: 'var(--fseg-warning-bg)',
    border: 'var(--fseg-warning-border)',
    text: 'var(--fseg-on-warning-bg)',
    icon: 'warning',
  },
  danger: {
    background: 'var(--fseg-danger-bg)',
    border: 'var(--fseg-danger)',
    text: 'var(--fseg-on-danger-bg)',
    icon: 'error',
  },
};

type Props = { tone?: BannerTone; title?: ReactNode; children?: ReactNode; action?: ReactNode; icon?: string };

/** State banner (v3, as on the sign-in card): tinted, a coloured edge on the left, always with a text. */
export function Banner({ tone = 'info', title, children, action, icon }: Props) {
  const s = STYLES[tone];
  return (
    <Alert
      role={tone === 'danger' ? 'alert' : 'status'}
      radius={12}
      icon={<Icon name={icon ?? s.icon} size={20} color={s.text} />}
      title={title}
      styles={{
        root: { background: s.background, boxShadow: `inset 3px 0 0 ${s.border}`, padding: '12px 16px' },
        title: { color: s.text, fontWeight: 700, fontSize: 15, marginBottom: children ? 2 : 0 },
        message: { color: s.text, fontSize: 14 },
        body: { gap: 4 },
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>{children}</div>
        {action}
      </div>
    </Alert>
  );
}
