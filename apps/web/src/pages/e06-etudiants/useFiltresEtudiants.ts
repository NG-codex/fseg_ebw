import { useSearchParams } from 'react-router-dom';
import type { RechercheEtudiants } from '../../api/etudiants';
import { useAnnee } from '../../context/annee';

export type CleFiltre = 'q' | 'annee' | 'niveau' | 'specialite' | 'statut' | 'sexe' | 'secours' | 'page';

const STATUTS = ['NOUVEAU', 'REDOUBLANT', 'PASSAGE_CONDITIONNEL'] as const;
const SEXES = ['M', 'F'] as const;
// Emergency entries: not confirmed by an import (`true`), or still to be validated by the head of exams (10.8-b).
const SECOURS = ['true', 'A_VALIDER'] as const;
const parmi = <T extends string>(liste: readonly T[], v: string | null) => liste.find((x) => x === v);

/**
 * Filters of the list kept in the address (refresh, sharing, "Back" after the record): search, year, level,
 * speciality (`-` = common core, no speciality), status, sex and page.
 */
export function useFiltresEtudiants() {
  const { annee } = useAnnee();
  const [params, setParams] = useSearchParams();
  const recherche: RechercheEtudiants = {
    q: params.get('q') ?? undefined,
    annee: params.get('annee') ?? annee?.id,
    niveau: params.get('niveau') ?? undefined,
    specialite: params.get('specialite') ?? undefined,
    statut: parmi(STATUTS, params.get('statut')),
    sexe: parmi(SEXES, params.get('sexe')),
    secours: parmi(SECOURS, params.get('secours')),
    page: Math.max(1, Number(params.get('page')) || 1),
  };
  const set = (cle: CleFiltre, valeur: string | null) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        if (valeur) next.set(cle, valeur);
        else next.delete(cle);
        if (cle !== 'page') next.delete('page');
        if (cle === 'annee') {
          next.delete('niveau');
          next.delete('specialite');
        }
        return next;
      },
      { replace: true },
    );
  const actifs = ['q', 'niveau', 'specialite', 'statut', 'sexe', 'secours'].some((k) => params.has(k));
  return { recherche, valeur: (cle: CleFiltre) => params.get(cle), set, actifs };
}
