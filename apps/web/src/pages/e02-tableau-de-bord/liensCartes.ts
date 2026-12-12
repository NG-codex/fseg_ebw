import type { Carte } from '@fseg/contrats';

/**
 * Address of each target screen named by a card (`ecran`, e.g. "E-05"). A screen of a phase not yet delivered
 * has no address here: its card is shown without a link.
 */
const ECRANS: Record<string, string> = {
  'E-03': '/parametrage/maquette',
  'E-04': '/parametrage/regles',
  'E-05': '/imports',
  'E-06': '/etudiants',
  'E-07': '/inscriptions',
  'E-09': '/evaluations/td',
  'E-10': '/evaluations/en-tetes',
  'E-11': '/evaluations/notes',
  'E-12': '/evaluations/controle',
  'E-19': '/referentiels/enseignants/affectations',
  'E-20': '/administration/comptes',
  'E-21': '/parametrage/etablissement',
  'E-25': '/inscriptions/moratoires',
};

/** Target screen of a "To do" card with its filters pre-filled (É-02, actions), or null if not available yet. */
export function lienCarte(carte: Pick<Carte, 'ecran' | 'filtres'>): string | null {
  const path = ECRANS[carte.ecran];
  if (!path) return null;
  const query = new URLSearchParams(carte.filtres).toString();
  return query ? `${path}?${query}` : path;
}
