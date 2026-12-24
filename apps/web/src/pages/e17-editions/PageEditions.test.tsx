import type { EntreeCatalogue, Moi, Session } from '@fseg/contrats';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageEditions } from '.';

configure({ asyncUtilTimeout: 15_000 });

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ANNEE = {
  id: id(1),
  libelle: '2026-2027',
  dateDebut: '2026-10-01T00:00:00.000Z',
  dateFin: '2027-09-30T00:00:00.000Z',
  statut: 'OUVERTE',
};
const session = (n: number, type: Session['type'], etat: Session['etat']): Session => ({
  id: id(n),
  anneeId: id(1),
  annee: '2026-2027',
  semestre: 1,
  type,
  etat,
  version: 3,
  frise: [],
  historique: [],
  modeCalcul: 'PONDERE',
  actionsPermises: [],
});
const libelle = (code: string, texte: string) => ({ code, libelle: texte, libelleEn: null });
const FORMATION = {
  id: id(60),
  anneeId: id(1),
  cycle: libelle('LIC', 'Licence'),
  niveau: { ...libelle('L1', 'Licence 1'), ordre: 1 },
  filiere: libelle('SEG', 'Sciences économiques et gestion'),
  specialite: null,
  intitule: 'Licence 1 SEG',
  credits: '30',
  ues: 1,
  maquetteValideeLe: null,
  version: 1,
};
const MATIERE = {
  id: id(71),
  ueId: id(70),
  code: 'MAE1406',
  intitule: 'Macroéconomie',
  intituleEn: null,
  credits: '6',
  matieres: [],
};
const MAQUETTE = {
  formation: FORMATION,
  sansResponsable: 0,
  ues: [
    {
      id: id(70),
      formationId: id(60),
      code: 'ECO1401',
      intitule: 'Économie fondamentale',
      intituleEn: null,
      semestre: 1,
      credits: '12',
      matieres: [MATIERE],
    },
  ],
};

const parametre = (
  nom: string,
  type: EntreeCatalogue['parametres'][number]['type'],
  obligatoire: boolean,
  texte: string,
) => ({
  nom,
  type,
  obligatoire,
  source: null,
  libelle: texte,
});
const entree = (
  type: EntreeCatalogue['type'],
  groupe: EntreeCatalogue['groupe'],
  texte: string,
  extra: Partial<EntreeCatalogue>,
): EntreeCatalogue => ({
  type,
  groupe,
  libelle: texte,
  fonction: 'F-43',
  formats: ['pdf'],
  languesPermises: ['fr', 'en'],
  definitivePermise: true,
  definitiveImposee: false,
  confidentiel: false,
  phase: 1,
  parametres: [],
  ...extra,
});
const CATALOGUE: EntreeCatalogue[] = [
  entree('RESULTATS_MATIERE', 'PV', 'PV des notes par matière', {
    fonction: 'F-29',
    formats: ['pdf', 'xlsx'],
    parametres: [
      parametre('session', 'session', true, "Session d'examen"),
      parametre('ue', 'ue', false, 'UE'),
      parametre('matiere', 'matiere', false, 'Matière'),
    ],
  }),
  entree('LISTE_ETUDIANTS', 'LISTES', 'Liste des étudiants', {
    formats: ['pdf', 'xlsx'],
    parametres: [
      parametre('annee', 'annee', false, 'Année académique'),
      parametre('niveau', 'niveau', false, 'Niveau'),
    ],
  }),
  entree('LISTE_ANONYMATS', 'LISTES', "Liste d'anonymats", {
    fonction: 'F-22',
    confidentiel: true,
    definitiveImposee: true,
    parametres: [parametre('epreuve', 'epreuve', true, 'Épreuve')],
  }),
];
const edition = (n: number, statut: 'PROVISOIRE' | 'DEFINITIVE' | 'INTERNE', extra: Record<string, unknown> = {}) => ({
  id: id(90 + n),
  type: 'RESULTATS_MATIERE',
  libelle: 'PV des notes par matière',
  parametres: { session: id(10), matiere: id(71) },
  langue: 'fr',
  format: 'pdf',
  definitive: statut === 'DEFINITIVE',
  statut,
  reference: null,
  empreinte: null,
  versionEntete: 1,
  auteur: 'NDONGO Martin',
  creeLe: '2027-02-20T13:18:00.000Z',
  tacheId: null,
  fichierDisponible: true,
  ...extra,
});

const RE: Moi['droits'] = {
  'F-01': ['L'],
  'F-02': ['L'],
  'F-03': ['L'],
  'F-27': ['E', 'L'],
  'F-28': ['E', 'L'],
  'F-44': ['E', 'L'],
  'F-76': ['E', 'L'],
};

function render(droits: Moi['droits'] = RE, extra: Record<string, unknown> = {}, url = '/editions') {
  const calls = mockApi({
    'GET /moi': testMoi(droits),
    'GET /annees': [ANNEE],
    'GET /sessions': [session(10, 'NORMALE', 'PUBLIEE'), session(11, 'RATTRAPAGE', 'CALCULEE')],
    'GET /formations': [FORMATION],
    [`GET /formations/${id(60)}/ues`]: MAQUETTE,
    'GET /editions/catalogue': CATALOGUE,
    'GET /editions': [
      edition(1, 'DEFINITIVE'),
      edition(2, 'INTERNE', { libelle: 'Liste des étudiants', parametres: { annee: id(1), niveau: 'L1' } }),
    ],
    'POST /editions': { editionId: id(99), tacheId: id(98) },
    [`GET /taches/${id(98)}`]: { id: id(98), etat: 'TERMINEE', pourcentage: 100 },
    [`GET /editions/${id(99)}/fichier`]: '%PDF-1.7',
    ...extra,
  });
  renderWithProviders(<PageEditions />, { url, pattern: '/editions' });
  return calls;
}

const posted = (calls: ReturnType<typeof mockApi>) =>
  calls.mock.calls
    .filter(
      ([u, init]) => new URL(String(u), 'http://localhost').pathname.endsWith('/editions') && init?.method === 'POST',
    )
    .map(([, init]) => JSON.parse(String(init?.body)));

const choisir = async (champ: RegExp, option: string | RegExp) => {
  fireEvent.click(screen.getByRole('textbox', { name: champ }));
  fireEvent.click(await screen.findByRole('option', { name: option, hidden: true }));
};

beforeEach(() => {
  Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:apercu'), revokeObjectURL: vi.fn() });
});

describe('É-17 Centre des éditions', { timeout: 60_000 }, () => {
  it('shows the catalogue served for the account and the recent editions with their status and parameters', async () => {
    render();
    const catalogue = await screen.findByRole('navigation', { name: 'Catalogue' });
    expect(within(catalogue).getByText('Procès-verbaux')).toBeInTheDocument();
    expect(within(catalogue).getByRole('button', { name: 'Liste des étudiants' })).toBeInTheDocument();
    // The parameters are named once the years are loaded (the cells are then built again).
    expect(await screen.findByText('2026-2027 · L1')).toBeInTheDocument();
    expect(screen.getByText('Définitive')).toBeInTheDocument();
    expect(screen.getByText('Interne')).toBeInTheDocument();
    expect(screen.getByText('2 documents récents')).toBeInTheDocument();
  });

  it('produces the PDF with the chosen parameters and language, then shows its first page', async () => {
    const calls = render();
    await screen.findByText('PV des notes par matière', { selector: '[class*="badge"]' });
    await choisir(/^Session d'examen/, 'Session normale – S1');
    await choisir(/^Matière/, /MAE1406/);
    fireEvent.click(screen.getByRole('radio', { name: 'Anglais' }));
    fireEvent.click(screen.getByRole('button', { name: 'Générer le PDF' }));
    await waitFor(() =>
      expect(posted(calls)).toEqual([
        {
          type: 'RESULTATS_MATIERE',
          parametres: { session: id(10), matiere: id(71) },
          format: 'pdf',
          langue: 'en',
          definitive: false,
        },
      ]),
    );
    expect(await screen.findByTitle('Première page : PV des notes par matière')).toHaveAttribute(
      'src',
      'blob:apercu#page=1&toolbar=0&navpanes=0&view=FitH',
    );
  });

  it('flags the missing required parameters and sends nothing', async () => {
    const calls = render();
    fireEvent.click(await screen.findByRole('button', { name: 'Générer le PDF' }));
    expect(await screen.findAllByText('Ce champ est obligatoire.')).toHaveLength(1);
    expect(posted(calls)).toHaveLength(0);
  });

  it('criterion 4: refuses the final edition on a CALCULEE session and allows it on a published one', async () => {
    const calls = render();
    await screen.findByText('PV des notes par matière', { selector: '[class*="badge"]' });
    await choisir(/^Session d'examen/, 'Session de rattrapage – S1');
    expect(screen.getByRole('checkbox', { name: 'Édition définitive' })).toBeDisabled();
    expect(screen.getByText(/La session est à l'état « Calculée »/)).toBeInTheDocument();
    await choisir(/^Session d'examen/, 'Session normale – S1');
    await choisir(/^Matière/, /MAE1406/);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Édition définitive' }));
    fireEvent.click(screen.getByRole('button', { name: 'Générer le PDF' }));
    await waitFor(() => expect(posted(calls)[0]).toMatchObject({ type: 'RESULTATS_MATIERE', definitive: true }));
  });

  it('opens the document asked by É-14 with its parameters', async () => {
    const calls = render(RE, {}, `/editions?type=RESULTATS_MATIERE&session=${id(10)}&matiere=${id(71)}`);
    await screen.findByText('PV des notes par matière', { selector: '[class*="badge"]' });
    fireEvent.click(screen.getByRole('button', { name: 'Générer le PDF' }));
    await waitFor(() => expect(posted(calls)[0]).toMatchObject({ parametres: { session: id(10), matiere: id(71) } }));
  });

  it('hides the production without F-44 E; the verification stays available', async () => {
    render({ ...RE, 'F-44': ['L'] });
    await screen.findByText('PV des notes par matière', { selector: '[class*="badge"]' });
    expect(screen.queryByRole('button', { name: 'Générer le PDF' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Référence du document à vérifier' })).toBeInTheDocument();
  });

  it('control list: épreuve chosen in a session, confidential and always final, exported only as PDF', async () => {
    const calls = render(
      RE,
      {
        [`GET /sessions/${id(10)}/epreuves`]: [
          {
            id: id(80),
            sessionId: id(10),
            codeMatiere: 'MAE1406',
            intitule: 'Macroéconomie',
            intituleEn: null,
            ue: 'ECO1401',
            semestre: 1,
            formations: [],
            inscrits: 300,
          },
        ],
      },
      '/editions?type=LISTE_ANONYMATS',
    );
    await screen.findByText("Liste d'anonymats", { selector: '[class*="badge"]' });
    expect(screen.getByText(/Document confidentiel/)).toBeInTheDocument();
    expect(screen.getByText(/toujours édité en définitif/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Exporter Excel' })).not.toBeInTheDocument();
    await choisir(/^Session des épreuves/, 'Session normale – S1');
    await choisir(/^Épreuve/, /MAE1406/);
    fireEvent.click(screen.getByRole('button', { name: 'Générer le PDF' }));
    await waitFor(() =>
      expect(posted(calls)[0]).toMatchObject({ type: 'LISTE_ANONYMATS', parametres: { epreuve: id(80) } }),
    );
  });

  it('exports a list to Excel with the year of the header by default', async () => {
    const calls = render(RE, {}, '/editions?type=LISTE_ETUDIANTS');
    await screen.findByText('Liste des étudiants', { selector: '[class*="badge"]' });
    await waitFor(() => expect(screen.getByRole('textbox', { name: /^Année académique/ })).toHaveValue('2026-2027'));
    fireEvent.click(screen.getByRole('button', { name: 'Exporter Excel' }));
    await waitFor(() =>
      expect(posted(calls)).toEqual([
        { type: 'LISTE_ETUDIANTS', parametres: { annee: id(1) }, format: 'xlsx', langue: 'fr', definitive: false },
      ]),
    );
  });

  it('reports an unknown reference when verifying a document', async () => {
    render(RE, { 'GET /editions/verification': { __status: 404, code: 'INTROUVABLE', message: 'Introuvable' } });
    fireEvent.change(await screen.findByRole('textbox', { name: 'Référence du document à vérifier' }), {
      target: { value: 'FSEG-PV-9999' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Vérifier' }));
    expect(await screen.findByText('Aucun document édité sous cette référence.')).toBeInTheDocument();
  });

  it('criterion 11: shows the archived document and its fingerprint for a known reference', async () => {
    render(
      RE,
      {
        'GET /editions/verification': {
          editionId: id(91),
          reference: 'FSEG-PV-2027-0042',
          statut: 'DEFINITIVE',
          type: 'RESULTATS_MATIERE',
          libelle: 'PV des notes par matière',
          parametres: { session: id(10), matiere: id(71) },
          editeLe: '2027-02-19T15:42:00.000Z',
          auteur: 'NDONGO Martin',
          empreinte: 'a'.repeat(64),
          versionEntete: 2,
        },
      },
      '/editions?verifier=FSEG-PV-2027-0042',
    );
    expect(await screen.findByText('a'.repeat(64))).toBeInTheDocument();
    expect(screen.getAllByText('NDONGO Martin').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Ouvrir le PDF archivé' })).toBeInTheDocument();
    expect(screen.queryByText(/pas de valeur officielle/)).not.toBeInTheDocument();
  });

  it('DA-82: says outright that a verified document is only provisional', async () => {
    render(
      RE,
      {
        'GET /editions/verification': {
          editionId: id(92),
          reference: 'FSEG-PROV-2027-0007',
          statut: 'PROVISOIRE',
          type: 'RESULTATS_MATIERE',
          libelle: 'PV des notes par matière',
          parametres: {},
          editeLe: '2027-02-19T15:42:00.000Z',
          auteur: 'NDONGO Martin',
          empreinte: 'b'.repeat(64),
          versionEntete: 2,
        },
      },
      '/editions?verifier=FSEG-PROV-2027-0007',
    );
    expect(await screen.findByText(/pas de valeur officielle/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ouvrir le document' })).toBeInTheDocument();
  });

  it('PV annuel (I3-05): formation chosen, refused while a session is missing, with what is missing', async () => {
    const annuel = entree('PV_SYNTHESE_GENERALE', 'PV', 'PV annuel', {
      fonction: 'F-41',
      formats: ['pdf', 'xlsx'],
      parametres: [
        parametre('annee', 'annee', false, 'Année académique'),
        parametre('formation', 'formation', true, 'Formation'),
      ],
    });
    const calls = render(
      { ...RE, 'F-41': ['E', 'L'] },
      {
        'GET /editions/catalogue': [...CATALOGUE, annuel],
        'POST /editions': {
          __status: 409,
          code: 'PV_INCOMPLET',
          message: 'Ce PV ne peut pas encore être édité.',
          params: { manques: [{ code: 'S2', intitule: 'Session normale', motif: 'SESSION_ABSENTE' }] },
        },
      },
      '/editions?type=PV_SYNTHESE_GENERALE',
    );
    await screen.findByText('PV annuel', { selector: '[class*="badge"]' });
    await choisir(/^Formation/, 'Licence 1 · SEG');
    fireEvent.click(screen.getByRole('button', { name: 'Générer le PDF' }));
    await waitFor(() =>
      expect(posted(calls)).toEqual([
        {
          type: 'PV_SYNTHESE_GENERALE',
          parametres: { annee: id(1), formation: id(60) },
          format: 'pdf',
          langue: 'fr',
          definitive: false,
        },
      ]),
    );
    expect(await screen.findByText('S2 – Session normale : session non créée')).toBeInTheDocument();
  });
});
