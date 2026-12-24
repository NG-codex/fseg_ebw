// Carte des parcours de bout en bout (DA-81) : quel parcours joue quel écran, et quel module de l'API il traverse.
// La sélection (selection.mjs) la lit pour ne jouer, sur une demande de fusion, que les parcours concernés.
//
// Un nouvel écran (dossier de apps/web/src/pages) ou un nouveau module de l'API doit être déclaré ici, sinon
// l'intégration continue échoue. Un parcours porte le nom de son fichier : parcours/<nom>.spec.ts.
//   ecrans  : écrans dont l'action est faite dans le navigateur
//   aussi   : écrans non joués eux-mêmes, dont ce parcours utilise des composants
//   modules : modules de l'API traversés
export const PARCOURS = {
  'connexion-menu': {
    ecrans: ['e01-connexion', 'e02-tableau-de-bord'],
    aussi: [],
    modules: ['auth', 'comptes', 'tableau', 'notifications', 'sante'],
  },
  'inscription-paiement': {
    ecrans: ['e07-inscriptions', 'e08-autorisations'],
    aussi: ['e06-etudiants'],
    modules: ['inscriptions', 'etudiants'],
  },
  'parcours-note': {
    ecrans: ['e11-notes-examen', 'e13-suivi-session', 'e14-resultats'],
    aussi: ['e10-en-tetes', 'e12-controle'],
    modules: ['sessions', 'evaluations', 'notes-td', 'parcours', 'resultats'],
  },
};

// Joué à chaque changement de code, quel que soit l'écran touché.
export const TOUJOURS = ['connexion-menu'];

// Écrans et modules qui existaient avant les parcours et n'en ont pas encore. Ces listes ne font que RACCOURCIR :
// un nouvel écran n'y entre pas, il arrive avec son parcours.
export const ECRANS_SANS_PARCOURS = [
  'e03-maquette',
  'e04-regles',
  'e05-imports',
  'e06-etudiants',
  'e09-notes-td',
  'e10-en-tetes',
  'e12-controle',
  'e15-seance-jury',
  'e16-requetes',
  'e17-editions',
  'e17-jury-synthese',
  'e19-enseignants-salles',
  'e20-comptes-journal',
  'e21-etablissement',
  'e22-parcours',
  'e25-moratoires-retenues',
  'e27-parametrage-excel',
  'e30-demandes-correction',
];
export const MODULES_SANS_PARCOURS = [
  'deliberations',
  'demandes-correction',
  'editions',
  'enseignants',
  'etablissement',
  'imports',
  'parametrage',
  'requetes',
  'taches',
];

// Modules de l'API dont dépendent tous les autres : leur changement rejoue tous les parcours.
export const MODULES_COMMUNS = ['audit', 'commun', 'config', 'generated', 'prisma', 'seed'];
