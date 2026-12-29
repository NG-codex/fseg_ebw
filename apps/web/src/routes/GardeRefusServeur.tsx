import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { AccessDenied } from '../components/AccessDenied';
import { bilanRequetes, pageRefusee } from './bilanRequetes';

/**
 * Screen opened by its address with a read right that the server does not accept for its data (test report 11.2):
 * when every request of the page is refused (403) and none answered, « Accès refusé » replaces the page instead of
 * empty lists (« 0 enseignant à la faculté »). The server stays the only judge (invariant 4); a page that loaded
 * anything is left as it is, and the refusal holds until the address changes.
 */
export function GardeRefusServeur({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const { pathname } = useLocation();
  const [refuse, setRefuse] = useState(false);
  useEffect(() => {
    setRefuse(false);
    const depuis = Date.now();
    const cache = client.getQueryCache();
    return cache.subscribe(() => {
      if (pageRefusee(bilanRequetes(cache.getAll(), depuis))) setRefuse(true);
    });
  }, [client, pathname]);
  return refuse ? <AccessDenied /> : <>{children}</>;
}
