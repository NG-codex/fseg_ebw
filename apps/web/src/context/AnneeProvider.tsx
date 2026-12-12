import type { Annee } from '@fseg/contrats';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState, type ReactNode } from 'react';
import { api } from '../api/client';
import { actif } from '../apercu/apercu';
import { useDroits } from '../droits/useDroits';
import { AnneeContext, type AnneeContextValue } from './annee';

const STORAGE_KEY = 'fseg.annee';

/** Provides the current academic year, chosen in the header and shared by every screen. */
export function AnneeProvider({ children }: { children: ReactNode }) {
  const { can } = useDroits();
  const canRead = can('F-01');
  const { data: annees = [] } = useQuery({
    queryKey: ['annees'],
    queryFn: () => api.get<Annee[]>('/annees'),
    enabled: actif(canRead),
    staleTime: 5 * 60_000,
  });
  const [selectedId, setSelectedId] = useState<string | null>(() => localStorage.getItem(STORAGE_KEY));

  const value = useMemo<AnneeContextValue>(() => {
    const sorted = [...annees].sort((a, b) => b.libelle.localeCompare(a.libelle));
    const annee = sorted.find((a) => a.id === selectedId) ?? sorted.find((a) => a.statut === 'OUVERTE') ?? sorted[0];
    return {
      annees: sorted,
      annee,
      label: annee?.libelle,
      select: (id: string) => {
        localStorage.setItem(STORAGE_KEY, id);
        setSelectedId(id);
      },
    };
  }, [annees, selectedId]);

  return <AnneeContext.Provider value={value}>{children}</AnneeContext.Provider>;
}
