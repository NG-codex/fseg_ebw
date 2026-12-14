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

/** State banner (mockup V40): information, success, warning, error; always with a text. */
export function Banner({ tone = 'info', title, children, action, icon }: Props) {
  const s = STYLES[tone];
  return (
    <Alert
      role={tone === 'danger' ? 'alert' : 'status'}
      radius="md"
      icon={<Icon name={icon ?? s.icon} size={20} color={s.text} />}
      title={title}
      styles={{
        root: { background: s.background, border: `1px solid ${s.border}`, padding: '12px 16px' },
        title: { color: s.text, fontWeight: 700, fontSize: 14, marginBottom: children ? 2 : 0 },
        message: { color: s.text, fontSize: 13 },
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
