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
  'E-08': '/inscriptions/autorisations',
  'E-09': '/evaluations/td',
  'E-10': '/evaluations/en-tetes',
  'E-11': '/evaluations/notes',
  'E-12': '/evaluations/controle',
  'E-13': '/sessions',
  'E-19': '/referentiels/enseignants/affectations',
  'E-20': '/administration/comptes',
  'E-21': '/parametrage/etablissement',
  'E-25': '/inscriptions/moratoires',
  'E-30': '/demandes-correction',
};

/** Target screen of a "To do" card with its filters pre-filled (É-02, actions), or null if not available yet. */
export function lienCarte(carte: Pick<Carte, 'ecran' | 'filtres'>): string | null {
  const path = ECRANS[carte.ecran];
  if (!path) return null;
  const query = new URLSearchParams(carte.filtres).toString();
  return query ? `${path}?${query}` : path;
}

/** Menu entry of each target screen (translation key under "menu."), named under the card. */
const MENUS: Record<string, string> = {
  'E-03': 'anneesMaquettes',
  'E-04': 'regles',
  'E-05': 'imports',
  'E-06': 'etudiants',
  'E-07': 'inscriptions',
  'E-08': 'autorisations',
  'E-09': 'notesTd',
  'E-10': 'entetes',
  'E-11': 'saisieNotes',
  'E-12': 'controle',
  'E-13': 'sessions',
  'E-19': 'enseignantsSalles',
  'E-20': 'comptes',
  'E-21': 'etablissement',
  'E-22': 'parcours',
  'E-25': 'moratoires',
  'E-30': 'demandesCorrection',
};

/** Translation key of the screen where a card is handled ("menu.controle"), or null if unknown. */
export function menuCarte(carte: Pick<Carte, 'ecran'>): string | null {
  const cle = MENUS[carte.ecran];
  return cle ? `menu.${cle}` : null;
}
