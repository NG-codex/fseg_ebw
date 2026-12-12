import { useMoi } from '../api/moi';
import { hasRight, type Droits, type NiveauDroit } from './droits';

/** Rights of the signed-in account and a test of one F-xx right. */
export function useDroits() {
  const { data: moi } = useMoi();
  const droits: Droits | undefined = moi?.droits ?? undefined;
  return {
    droits,
    can: (fonction: string, niveau: NiveauDroit = 'L') => hasRight(droits, fonction, niveau),
  };
}
