import type { Annee } from '@fseg/contrats';
import { createContext, useContext } from 'react';

export type AnneeContextValue = {
  /** Years readable by the account (F-01 L); empty if the account lacks that right. */
  annees: Annee[];
  /** Year chosen in the header, otherwise the latest open one. */
  annee: Annee | undefined;
  /** Label shown ("2026-2027"); none for an account without F-01. */
  label: string | undefined;
  select: (id: string) => void;
};

export const AnneeContext = createContext<AnneeContextValue | null>(null);

/** Current academic year, chosen in the header and shared by every screen. */
export function useAnnee(): AnneeContextValue {
  const value = useContext(AnneeContext);
  if (!value) throw new Error('useAnnee must be used inside AnneeProvider');
  return value;
}
