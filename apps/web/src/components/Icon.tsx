import type { CSSProperties } from 'react';

type Props = {
  /** Material Symbols Outlined name (e.g. "dashboard"). */
  name: string;
  size?: number;
  /** Design-system CSS variable, e.g. "var(--fseg-gold-accent)". */
  color?: string;
  filled?: boolean;
  className?: string;
  style?: CSSProperties;
};

/** Material Symbols Outlined icon, served locally (material-symbols package); decorative by default. */
export function Icon({ name, size = 20, color, filled = false, className, style }: Props) {
  return (
    <span
      aria-hidden="true"
      className={['material-symbols-outlined', className].filter(Boolean).join(' ')}
      style={{
        fontSize: size,
        width: '1em',
        height: '1em',
        lineHeight: 1,
        overflow: 'hidden',
        flexShrink: 0,
        verticalAlign: 'middle',
        color,
        fontVariationSettings: filled ? "'FILL' 1" : undefined,
        ...style,
      }}
    >
      {name}
    </span>
  );
}
