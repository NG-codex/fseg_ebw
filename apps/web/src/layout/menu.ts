/**
 * Common side menu (mockup V00): the single table of menu entries. An entry appears only if the account has
 * at least one right on a function of the screen (common frame) and if its phase is delivered (`phaseLivree`
 * of `GET /moi`); no profile list here (invariant 11). Phase 1 = increments 1 and 2 of docs/plan-increments.md.
 */
export type MenuEntry = {
  /** Translation key under "menu.". */
  key: string;
  path: string;
  /** Delivery phase of the screen: hidden while `phaseLivree` is lower. */
  phase: 1 | 2 | 3;
  /** Material Symbols Outlined name (top-level entries). */
  icon?: string;
  /** F-xx functions; [] = any signed-in account. */
  fonctions: readonly string[];
  /**
   * Heading of the side menu under which a top-level entry is listed (translation key under "menu.sections.").
   * A top-level entry with children and no section is itself a heading, its children listed below it.
   */
  section?: 'scolarite' | 'examens';
  /** Paths (prefixes) that make the entry active, besides `path`. */
  activeOn?: readonly string[];
  children?: readonly MenuEntry[];
};

export const MENU: readonly MenuEntry[] = [
  { key: 'tableauDeBord', path: '/', phase: 1, icon: 'dashboard', fonctions: [] },
  {
    key: 'etudiants',
    path: '/etudiants',
    phase: 1,
    icon: 'group',
    section: 'scolarite',
    fonctions: ['F-07', 'F-08', 'F-08bis', 'F-09'],
    activeOn: ['/imports'],
  },
  {
    key: 'inscriptions',
    path: '/inscriptions',
    phase: 1,
    icon: 'receipt_long',
    section: 'scolarite',
    fonctions: ['F-11', 'F-12', 'F-13', 'F-14', 'F-15', 'F-61'],
  },
  {
    key: 'evaluations',
    path: '/evaluations/td',
    phase: 1,
    icon: 'grading',
    section: 'examens',
    fonctions: [],
    children: [
      { key: 'notesTd', path: '/evaluations/td', phase: 1, fonctions: ['F-16', 'F-17', 'F-18', 'F-19'] },
      {
        key: 'entetes',
        path: '/evaluations/en-tetes',
        phase: 1,
        fonctions: ['F-20', 'F-22'],
        activeOn: ['/anonymats'],
      },
      { key: 'saisieNotes', path: '/evaluations/notes', phase: 1, fonctions: ['F-23', 'F-24'], activeOn: ['/notes'] },
      {
        key: 'controle',
        path: '/evaluations/controle',
        phase: 1,
        fonctions: ['F-25', 'F-26'],
        activeOn: ['/controle'],
      },
    ],
  },
  {
    key: 'sessions',
    path: '/sessions',
    phase: 1,
    icon: 'event_note',
    section: 'examens',
    fonctions: ['F-27', 'F-28', 'F-31', 'F-32'],
  },
  {
    key: 'resultats',
    path: '/resultats',
    phase: 1,
    icon: 'fact_check',
    section: 'examens',
    fonctions: ['F-29', 'F-30'],
    activeOn: ['/resultats'],
  },
  { key: 'editions', path: '/editions', phase: 1, icon: 'print', section: 'examens', fonctions: ['F-43', 'F-44'] },
  {
    key: 'parametrage',
    path: '/parametrage/maquette',
    phase: 1,
    icon: 'settings',
    fonctions: [],
    children: [
      {
        key: 'etablissement',
        path: '/parametrage/etablissement',
        phase: 1,
        icon: 'account_balance',
        fonctions: ['F-57'],
      },
      {
        key: 'anneesMaquettes',
        path: '/parametrage/maquette',
        phase: 1,
        icon: 'account_tree',
        fonctions: ['F-01', 'F-02', 'F-03', 'F-04', 'F-06'],
      },
      { key: 'regles', path: '/parametrage/regles', phase: 1, icon: 'rule', fonctions: ['F-05'] },
      {
        key: 'enseignantsSalles',
        path: '/referentiels/enseignants',
        phase: 1,
        icon: 'badge',
        fonctions: ['F-49', 'F-51', 'F-67'],
        activeOn: ['/referentiels'],
      },
      { key: 'parametrageExcel', path: '/parametrage/fichier', phase: 1, icon: 'table_view', fonctions: ['F-71'] },
    ],
  },
  {
    key: 'administration',
    path: '/administration/comptes',
    phase: 1,
    icon: 'admin_panel_settings',
    fonctions: [],
    children: [
      {
        key: 'comptes',
        path: '/administration/comptes',
        phase: 1,
        icon: 'manage_accounts',
        fonctions: ['F-52', 'F-53'],
      },
      { key: 'journal', path: '/administration/journal', phase: 1, icon: 'history', fonctions: ['F-55'] },
    ],
  },
];
