import type { Annee } from '@fseg/contrats';
import { createContext, useContext } from 'react';

/**
 * Current year: the whole year for an account that reads the years (F-01), otherwise only its identifier and label,
 * as the dashboard serves them to every signed-in account (dates and status unknown).
 */
export type AnneeCourante = Pick<Annee, 'id' | 'libelle'> & Partial<Omit<Annee, 'id' | 'libelle'>>;

export type AnneeContextValue = {
  /** Years readable by the account (F-01 L); empty if the account lacks that right. */
  annees: Annee[];
  /** Year chosen in the header, otherwise the latest open one; without F-01, the open year of the dashboard. */
  annee: AnneeCourante | undefined;
  /** Label shown ("2026-2027"). */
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
