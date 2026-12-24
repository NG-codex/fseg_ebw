/**
 * Common side menu (mockup V00): the single table of menu entries. An entry appears only if the account has
 * at least one right on a function of the screen (common frame) and if its phase is delivered (`phaseLivree`
 * of `GET /moi`); with read-only rights alone, only if its key is in `menuLecture` of `GET /moi` (lighter menu,
 * DA-79, `menu_lecture` of docs/habilitations.yaml); no profile list here (invariant 11). Phase 1 = increments 1 and 2 of docs/plan-increments.md.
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
  section?: 'scolarite' | 'examens' | 'documents';
  /** Paths (prefixes) that make the entry active, besides `path`. */
  activeOn?: readonly string[];
  children?: readonly MenuEntry[];
};

/**
 * Entries in the order of the work: student records, then the examinations in the order of the cycle of a session,
 * the documents, the settings and the administration. Each entry lists the F-xx functions of its screen route
 * (routes/routes.tsx), so that an entry never leads to « Accès refusé ».
 */
export const MENU: readonly MenuEntry[] = [
  { key: 'tableauDeBord', path: '/', phase: 1, icon: 'dashboard', fonctions: [] },
  // ── Scolarité
  {
    key: 'etudiants',
    path: '/etudiants',
    phase: 1,
    icon: 'group',
    section: 'scolarite',
    fonctions: ['F-08', 'F-08bis', 'F-09'],
  },
  {
    key: 'inscriptions',
    path: '/inscriptions',
    phase: 1,
    icon: 'receipt_long',
    section: 'scolarite',
    fonctions: ['F-11', 'F-12', 'F-13', 'F-14'],
  },
  {
    key: 'autorisations',
    path: '/inscriptions/autorisations',
    phase: 1,
    icon: 'how_to_reg',
    section: 'scolarite',
    fonctions: ['F-15'],
  },
  {
    key: 'parcours',
    path: '/parcours',
    phase: 1,
    icon: 'route',
    section: 'scolarite',
    fonctions: ['F-58'],
  },
  {
    key: 'moratoires',
    path: '/inscriptions/moratoires',
    phase: 1,
    icon: 'event_busy',
    section: 'scolarite',
    fonctions: ['F-61'],
  },
  // ── Examens, in the order of the cycle of a session
  { key: 'sessions', path: '/sessions', phase: 1, icon: 'event_note', section: 'examens', fonctions: ['F-76'] },
  {
    key: 'notesTd',
    path: '/evaluations/td',
    phase: 1,
    icon: 'edit_note',
    section: 'examens',
    fonctions: ['F-16', 'F-17', 'F-18', 'F-19'],
  },
  {
    key: 'entetes',
    path: '/evaluations/en-tetes',
    phase: 1,
    icon: 'assignment_ind',
    section: 'examens',
    fonctions: ['F-20', 'F-22'],
    activeOn: ['/anonymats'],
  },
  {
    key: 'saisieNotes',
    path: '/evaluations/notes',
    phase: 1,
    icon: 'grading',
    section: 'examens',
    fonctions: ['F-23', 'F-24'],
    activeOn: ['/notes'],
  },
  {
    key: 'controle',
    path: '/evaluations/controle',
    phase: 1,
    icon: 'verified',
    section: 'examens',
    fonctions: ['F-25', 'F-26'],
    activeOn: ['/controle'],
  },
  {
    key: 'demandesCorrection',
    path: '/demandes-correction',
    phase: 1,
    icon: 'rate_review',
    section: 'examens',
    // F-03 E and F-57 E handle the requests on the curriculum and the institution (registrar, RG-57): a working
    // screen for that account, shown without menuLecture (DA-79).
    fonctions: ['F-77', 'F-20', 'F-23', 'F-25', 'F-16', 'F-18', 'F-03', 'F-57'],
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
  {
    key: 'seanceJury',
    path: '/jury',
    phase: 1,
    icon: 'gavel',
    section: 'examens',
    fonctions: ['F-34'],
    activeOn: ['/jury'],
  },
  {
    key: 'requetes',
    path: '/requetes',
    phase: 1,
    icon: 'forum',
    section: 'examens',
    // F-37 (enregistrer) et F-38 (traiter) font de l'écran un écran de travail (menu allégé, DA-79).
    fonctions: ['F-37', 'F-38', 'F-39'],
  },
  { key: 'jurys', path: '/jurys', phase: 1, icon: 'workspace_premium', section: 'examens', fonctions: ['F-43'] },
  // ── Documents
  { key: 'editions', path: '/editions', phase: 1, icon: 'print', section: 'documents', fonctions: ['F-43', 'F-44'] },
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
      {
        key: 'imports',
        path: '/imports',
        phase: 1,
        icon: 'upload_file',
        fonctions: ['F-06', 'F-07', 'F-17', 'F-71'],
      },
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
