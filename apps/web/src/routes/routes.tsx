import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { EcranChargement } from '../components/EcranChargement';
import { Loading } from '../components/Loading';
import { NotFoundPage } from '../components/NotFoundPage';
import { AppLayout } from '../layout/AppLayout';
import { ProtectedRoute } from './ProtectedRoute';

type LazyPage = LazyExoticComponent<ComponentType>;

/** Lazily loads a named page of a screen folder (code split per screen, § 3.6). */
function page<M extends Record<string, ComponentType>>(load: () => Promise<M>, name: keyof M): LazyPage {
  return lazy(() => load().then((m) => ({ default: m[name] as ComponentType })));
}

const e01 = () => import('../pages/e01-connexion');
const e02 = () => import('../pages/e02-tableau-de-bord');
const e03 = () => import('../pages/e03-maquette');
const e04 = () => import('../pages/e04-regles');
const e05 = () => import('../pages/e05-imports');
const e06 = () => import('../pages/e06-etudiants');
const e07 = () => import('../pages/e07-inscriptions');
const e08 = () => import('../pages/e08-autorisations');
const e09 = () => import('../pages/e09-notes-td');
const e10 = () => import('../pages/e10-en-tetes');
const e11 = () => import('../pages/e11-notes-examen');
const e12 = () => import('../pages/e12-controle');
const e13 = () => import('../pages/e13-suivi-session');
const e14 = () => import('../pages/e14-resultats');
const e15 = () => import('../pages/e15-seance-jury');
const e17jury = () => import('../pages/e17-jury-synthese');
const e16 = () => import('../pages/e16-requetes');
const e17 = () => import('../pages/e17-editions');
const e19 = () => import('../pages/e19-enseignants-salles');
const e20 = () => import('../pages/e20-comptes-journal');
const e21 = () => import('../pages/e21-etablissement');
const e22 = () => import('../pages/e22-parcours');
const e25 = () => import('../pages/e25-moratoires-retenues');
const e27 = () => import('../pages/e27-parametrage-excel');
const e30 = () => import('../pages/e30-demandes-correction');

type ScreenRoute = {
  path: string;
  ecran: string;
  /** Delivery phase: the route exists only once `phaseLivree` reaches it. */
  phase: 1 | 2 | 3;
  fonctions: readonly string[];
  Page: LazyPage;
};

/**
 * Screen routes (specs docs/ecrans/E-xx, "Route" line) and the F-xx functions that open them ("Fonctions"
 * line). Empty list: any signed-in account. Phase 1 = increments 1 and 2 (backend note of 11/12/2026).
 */
export const SCREEN_ROUTES: readonly ScreenRoute[] = [
  { path: '/', ecran: 'É-02', phase: 1, fonctions: [], Page: page(e02, 'PageTableauDeBord') },
  {
    path: '/parametrage/maquette',
    ecran: 'É-03',
    phase: 1,
    fonctions: ['F-01', 'F-02', 'F-03', 'F-04', 'F-06'],
    Page: page(e03, 'PageMaquette'),
  },
  { path: '/parametrage/regles', ecran: 'É-04', phase: 1, fonctions: ['F-05'], Page: page(e04, 'PageRegles') },
  {
    path: '/imports',
    ecran: 'É-05',
    phase: 1,
    fonctions: ['F-06', 'F-07', 'F-17', 'F-71'],
    Page: page(e05, 'PageHistoriqueImports'),
  },
  {
    path: '/imports/nouveau',
    ecran: 'É-05',
    phase: 1,
    fonctions: ['F-06', 'F-07', 'F-17', 'F-71'],
    Page: page(e05, 'PageImport'),
  },
  {
    path: '/etudiants',
    ecran: 'É-06',
    phase: 1,
    fonctions: ['F-08', 'F-08bis', 'F-09'],
    Page: page(e06, 'PageEtudiants'),
  },
  {
    path: '/etudiants/nouveau-secours',
    ecran: 'É-06',
    phase: 1,
    fonctions: ['F-08bis'],
    Page: page(e06, 'PageEtudiants'),
  },
  {
    path: '/etudiants/:id',
    ecran: 'É-06',
    phase: 1,
    fonctions: ['F-08', 'F-08bis', 'F-09'],
    Page: page(e06, 'PageEtudiants'),
  },
  {
    path: '/parcours',
    ecran: 'É-22',
    phase: 1,
    fonctions: ['F-58'],
    Page: page(e22, 'PageListeParcours'),
  },
  {
    path: '/etudiants/:id/parcours',
    ecran: 'É-22',
    phase: 1,
    fonctions: ['F-58', 'F-59', 'F-60'],
    Page: page(e22, 'PageParcoursEtudiant'),
  },
  {
    path: '/inscriptions',
    ecran: 'É-07',
    phase: 1,
    fonctions: ['F-11', 'F-12', 'F-13', 'F-14'],
    Page: page(e07, 'PageInscriptions'),
  },
  {
    path: '/inscriptions/:id',
    ecran: 'É-07',
    phase: 1,
    fonctions: ['F-11', 'F-12', 'F-13', 'F-14'],
    Page: page(e07, 'PageInscriptions'),
  },
  {
    path: '/inscriptions/autorisations',
    ecran: 'É-08',
    phase: 1,
    fonctions: ['F-15'],
    Page: page(e08, 'PageAutorisations'),
  },
  { path: '/inscriptions/moratoires', ecran: 'É-25', phase: 1, fonctions: ['F-61'], Page: page(e25, 'PageMoratoires') },
  {
    path: '/evaluations/td',
    ecran: 'É-09',
    phase: 1,
    fonctions: ['F-16', 'F-17', 'F-18', 'F-19'],
    Page: page(e09, 'PageNotesTd'),
  },
  {
    path: '/evaluations/en-tetes',
    ecran: 'É-10',
    phase: 1,
    fonctions: ['F-20', 'F-22'],
    Page: page(e10, 'PageEnTetes'),
  },
  {
    path: '/sessions/:sessionId/epreuves/:epreuveId/anonymats',
    ecran: 'É-10',
    phase: 1,
    fonctions: ['F-20', 'F-22'],
    Page: page(e10, 'PageEnTetes'),
  },
  {
    path: '/evaluations/notes',
    ecran: 'É-11',
    phase: 1,
    fonctions: ['F-23', 'F-24'],
    Page: page(e11, 'PageNotesExamen'),
  },
  {
    path: '/sessions/:sessionId/epreuves/:epreuveId/notes',
    ecran: 'É-11',
    phase: 1,
    fonctions: ['F-23', 'F-24'],
    Page: page(e11, 'PageNotesExamen'),
  },
  {
    path: '/evaluations/controle',
    ecran: 'É-12',
    phase: 1,
    fonctions: ['F-25', 'F-26'],
    Page: page(e12, 'PageControle'),
  },
  {
    path: '/sessions/:sessionId/controle',
    ecran: 'É-12',
    phase: 1,
    fonctions: ['F-25', 'F-26'],
    Page: page(e12, 'PageControle'),
  },
  // Correction requests (RG-57): any account that may file or handle one (section demandes_correction of
  // habilitations.yaml, F-03 and F-57 included); the server filters the list and checks each object.
  {
    path: '/demandes-correction',
    ecran: 'É-30',
    phase: 1,
    fonctions: ['F-77', 'F-20', 'F-23', 'F-25', 'F-16', 'F-18', 'F-03', 'F-57'],
    Page: page(e30, 'PageDemandesCorrection'),
  },
  // List of the sessions: `GET /sessions` (F-76 L). Follow-up of one session: `GET /sessions/{id}` and
  // `GET /sessions/{id}/suivi` (F-28 L).
  { path: '/sessions', ecran: 'É-13', phase: 1, fonctions: ['F-76'], Page: page(e13, 'PageSessions') },
  { path: '/sessions/:sessionId', ecran: 'É-13', phase: 1, fonctions: ['F-28'], Page: page(e13, 'PageSuiviSession') },
  { path: '/resultats', ecran: 'É-14', phase: 1, fonctions: ['F-29', 'F-30'], Page: page(e14, 'PageResultats') },
  {
    path: '/sessions/:sessionId/resultats',
    ecran: 'É-14',
    phase: 1,
    fonctions: ['F-29', 'F-30'],
    Page: page(e14, 'PageResultats'),
  },
  // Jury session (RG-13): decisions of the jury `GET|POST /sessions/{id}/decisions` (F-34 L, F-34 E).
  { path: '/jury', ecran: 'É-15', phase: 1, fonctions: ['F-34'], Page: page(e15, 'PageSeanceJury') },
  {
    path: '/sessions/:sessionId/jury',
    ecran: 'É-15',
    phase: 1,
    fonctions: ['F-34'],
    Page: page(e15, 'PageSeanceJury'),
  },
  // Students' requests: read (F-39 L) for every profile that follows them; recording (F-37 E) and handling (F-38 V)
  // are actions of the screen, checked by the server.
  { path: '/requetes', ecran: 'É-16', phase: 1, fonctions: ['F-39'], Page: page(e16, 'PageRequetes') },
  { path: '/editions', ecran: 'É-17', phase: 1, fonctions: ['F-43', 'F-44'], Page: page(e17, 'PageEditions') },
  // Summary board (RG-44, W-09): boards, lists signed by the board (F-43 L); creation F-41 E, lists F-43 E/V.
  { path: '/jurys', ecran: 'É-17', phase: 1, fonctions: ['F-43'], Page: page(e17jury, 'PageJurySynthese') },
  {
    path: '/referentiels/enseignants',
    ecran: 'É-19',
    phase: 1,
    fonctions: ['F-49', 'F-51', 'F-67'],
    Page: page(e19, 'PageEnseignants'),
  },
  {
    path: '/referentiels/enseignants/affectations',
    ecran: 'É-19',
    phase: 1,
    fonctions: ['F-67'],
    Page: page(e19, 'PageAffectations'),
  },
  {
    path: '/administration/comptes',
    ecran: 'É-20',
    phase: 1,
    fonctions: ['F-52', 'F-53'],
    Page: page(e20, 'PageComptes'),
  },
  { path: '/administration/journal', ecran: 'É-20', phase: 1, fonctions: ['F-55'], Page: page(e20, 'PageJournal') },
  {
    path: '/parametrage/etablissement',
    ecran: 'É-21',
    phase: 1,
    fonctions: ['F-57'],
    Page: page(e21, 'PageEtablissement'),
  },
  {
    path: '/parametrage/fichier',
    ecran: 'É-27',
    phase: 1,
    fonctions: ['F-71'],
    Page: page(e27, 'PageParametrageExcel'),
  },
  {
    path: '/parametrage/fichier/historique',
    ecran: 'É-27',
    phase: 1,
    fonctions: ['F-71'],
    Page: page(e27, 'PageParametrageExcel'),
  },
];

const PageConnexion = page(e01, 'PageConnexion');
const PageMotDePasse = page(e01, 'PageMotDePasse');

const suspended = (Page: LazyPage, attente = <Loading />) => (
  <Suspense fallback={attente}>
    <Page />
  </Suspense>
);

export const routes: RouteObject[] = [
  // Sign-in screens: the start-up screen while their code loads, so that the green never flashes white.
  { path: '/connexion', element: suspended(PageConnexion, <EcranChargement />) },
  { path: '/mot-de-passe', element: suspended(PageMotDePasse, <EcranChargement />) },
  {
    element: <AppLayout />,
    children: [
      ...SCREEN_ROUTES.map(({ path, phase, fonctions, Page }) => ({
        path,
        element: (
          <ProtectedRoute fonctions={fonctions} phase={phase}>
            {suspended(Page)}
          </ProtectedRoute>
        ),
      })),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const createAppRouter = () => createBrowserRouter(routes);
