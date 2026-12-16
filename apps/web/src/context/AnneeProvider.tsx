import type { Annee } from '@fseg/contrats';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../api/client';
import { useTableauDeBord } from '../api/tableauDeBord';
import { actif } from '../apercu/apercu';
import { useDroits } from '../droits/useDroits';
import { AnneeContext, type AnneeContextValue } from './annee';
import { retenirAnnee } from './anneeConnue';

const STORAGE_KEY = 'fseg.annee';

/**
 * Provides the current academic year, chosen in the header and shared by every screen. An account that does not
 * read the years (F-01: entry operators, jury secretary) gets the open year served by the dashboard to every
 * signed-in account, so that its working screens (context selector, lists) know the year too.
 */
export function AnneeProvider({ children }: { children: ReactNode }) {
  const { droits, can } = useDroits();
  const canRead = can('F-01');
  const { data: tableau } = useTableauDeBord(undefined, droits !== undefined && !canRead);
  const servie = canRead ? undefined : (tableau?.annee ?? undefined);
  const { data: annees = [] } = useQuery({
    queryKey: ['annees'],
    queryFn: () => api.get<Annee[]>('/annees'),
    enabled: actif(canRead),
    staleTime: 5 * 60_000,
  });
  const [selectedId, setSelectedId] = useState<string | null>(() => localStorage.getItem(STORAGE_KEY));

  const value = useMemo<AnneeContextValue>(() => {
    const sorted = [...annees].sort((a, b) => b.libelle.localeCompare(a.libelle));
    const annee =
      sorted.find((a) => a.id === selectedId) ?? sorted.find((a) => a.statut === 'OUVERTE') ?? sorted[0] ?? servie;
    return {
      annees: sorted,
      annee,
      label: annee?.libelle,
      select: (id: string) => {
        localStorage.setItem(STORAGE_KEY, id);
        setSelectedId(id);
      },
    };
  }, [annees, selectedId, servie]);

  // The open year, with its dates, is shown on the sign-in screen of this workstation next time (É-01).
  const ouverte = value.annees.find((a) => a.statut === 'OUVERTE') ?? servie;
  useEffect(() => {
    if (ouverte) retenirAnnee(ouverte);
  }, [ouverte]);

  return <AnneeContext.Provider value={value}>{children}</AnneeContext.Provider>;
}
