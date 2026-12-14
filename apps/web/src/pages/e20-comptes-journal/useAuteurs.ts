import { useComptes } from '../../api/comptes';
import { useDroits } from '../../droits/useDroits';
import { nomComplet } from './affichage';

export type Auteur = { identifiant: string; nom: string } | null;

/**
 * Authors of the journal lines: the journal gives an account id only, so the accounts list (`GET /utilisateurs`,
 * F-52 L, shared with the accounts page) names them when it may be read. Unknown or not readable: null.
 */
export function useAuteurs(): (id: string | null) => Auteur {
  const { can } = useDroits();
  const { data: comptes } = useComptes({}, can('F-52'));
  return (id) => {
    const c = id ? comptes?.find((x) => x.id === id) : undefined;
    return c ? { identifiant: c.identifiant, nom: nomComplet(c) } : null;
  };
}
