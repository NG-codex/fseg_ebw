import { useSearchParams } from 'react-router-dom';
import { useEtudiants } from '../../api/etudiants';
import { useUrlModal } from '../../components/useUrlModal';
import { useDroits } from '../../droits/useDroits';
import type { NavigationFiche } from './FenetreFicheEtudiant';

/** Address parameter of the student record opened from another screen (É-07, É-14, É-25): `?fiche=<matricule>`. */
export const PARAM_FICHE = 'fiche';

/**
 * Student record opened from another screen by its matricule (DA-55): the matricule in the address is resolved by
 * `GET /etudiants?matricule=` (F-09 L, perimeter of the account); `matricules` (the rows of the screen, in the
 * order shown) give « Previous » and « Next ».
 */
export function useFicheParMatricule(matricules: readonly string[] = []) {
  const { can } = useDroits();
  const fiche = useUrlModal(PARAM_FICHE);
  const [, setParams] = useSearchParams();
  const matricule = can('F-09') ? fiche.value : null;
  const { data } = useEtudiants({ matricule: matricule ?? undefined }, !!matricule);
  const id = matricule ? data?.elements.find((e) => e.matricule === matricule)?.id : undefined;
  const position = matricule ? matricules.indexOf(matricule) : -1;
  const vers = (cible: string | undefined) => (cible ? () => fiche.open(cible) : undefined);
  const navigation: NavigationFiche | undefined =
    position >= 0
      ? {
          position: position + 1,
          total: matricules.length,
          precedent: vers(matricules[position - 1]),
          suivant: vers(matricules[position + 1]),
        }
      : undefined;
  const fermer = () =>
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.delete(PARAM_FICHE);
      next.delete('onglet');
      return next;
    });
  return { id, navigation, fermer, ouvrir: can('F-09') ? fiche.open : undefined };
}
