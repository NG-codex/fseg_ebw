import { FenetreFicheEtudiant } from './FenetreFicheEtudiant';
import { useFicheParMatricule } from './useFicheParMatricule';

/** Student record window mounted by a screen other than É-06 (É-07, É-14, É-25), opened by `?fiche=<matricule>`. */
export function FicheDepuisEcran({ matricules }: { matricules?: readonly string[] }) {
  const { id, navigation, fermer } = useFicheParMatricule(matricules);
  return <FenetreFicheEtudiant id={id} onClose={fermer} navigation={navigation} />;
}
