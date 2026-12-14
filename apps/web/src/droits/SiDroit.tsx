import type { NiveauDroit } from './droits';
import type { ReactNode } from 'react';
import { useDroits } from './useDroits';

type Props = { fonction: string; niveau?: NiveauDroit; children: ReactNode; fallback?: ReactNode };

/** Renders its content only when the account holds the right (no right at all: action hidden, rule 1). */
export function SiDroit({ fonction, niveau = 'L', children, fallback = null }: Props) {
  const { can } = useDroits();
  return <>{can(fonction, niveau) ? children : fallback}</>;
}
