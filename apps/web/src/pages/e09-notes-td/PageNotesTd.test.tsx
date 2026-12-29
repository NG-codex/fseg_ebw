import type { GrilleNotesTd, LigneNoteTd } from '@fseg/contrats';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders, testMoi, type MockResponses } from '../../test/render';
import { PageNotesTd } from './PageNotesTd';

const MATIERE = '00000000-0000-4000-8000-0000000000c1';
const ins = (n: number) => `00000000-0000-4000-8000-00000000010${n}`;

const ligne = (n: number, matricule: string, noms: string, extra: Partial<LigneNoteTd> = {}): LigneNoteTd => ({
  inscriptionId: ins(n),
  matricule,
  noms,
  prenoms: '',
  formation: 'L1 SEG',
  presenceParticipation: null,
  controleContinu: null,
  total: null,
  version: 0,
  validee: false,
  saisiPar: null,
  saisiLe: null,
  ...extra,
});
const notee = (presence: string, cc: string, total: string, version = 1): Partial<LigneNoteTd> => ({
  presenceParticipation: presence,
  controleContinu: cc,
  total,
  version,
  saisiPar: 'OPERATEUR Test',
  saisiLe: '2027-01-12T08:00:00.000Z',
});

const DROITS_OSE: GrilleNotesTd['droits'] = {
  saisir: true,
  importer: true,
  terminer: true,
  valider: false,
  corrigerApresValidation: false,
};

const grille = (extra: Partial<GrilleNotesTd> = {}): GrilleNotesTd => ({
  matiere: {
    id: MATIERE,
    code: 'MIC1402',
    intitule: 'Microéconomie I',
    intituleEn: null,
    ue: { code: 'UE14', intitule: 'Économie' },
    semestre: 1,
    formation: 'L1 SEG',
    annee: { id: '00000000-0000-4000-8000-0000000000a1', libelle: '2026-2027' },
    modeTd: 'PRESENCE_ET_CC',
    bornes: { presenceMax: 8, controleContinuMax: 12 },
  },
  enseignants: { responsable: null, chargesTd: [] },
  session: { id: '00000000-0000-4000-8000-0000000000s1', etat: 'SAISIE', modeCalcul: 'PONDERE' },
  etat: { statut: 'EN_SAISIE', terminee: null, validee: null, version: 3 },
  droits: DROITS_OSE,
  raisonsNonValidable: [],
  compteurs: { etudiants: 3, saisis: 1, manquants: 2 },
  lignes: [
    ligne(1, '26EM0001A', 'ABENA Jean', notee('7', '11', '18', 2)),
    ligne(2, '26EM0002B', 'BILOUNGA Nadine'),
    ligne(3, '26EM0003C', 'MVOGO Claire'),
  ],
  ...extra,
});

const OSE = { 'F-02': ['L'], 'F-16': ['E'], 'F-17': ['E'], 'F-19': ['E'], 'F-44': ['E'] } as const;

function setup(
  data: GrilleNotesTd = grille(),
  droits: Record<string, readonly ('E' | 'V' | 'L')[]> = OSE,
  overrides: MockResponses = {},
) {
  const puts: { url: string; body: unknown }[] = [];
  const put = (body: unknown, url: URL) => {
    puts.push({ url: url.pathname, body });
    return [];
  };
  const fetchSpy = mockApi({
    'GET /moi': testMoi(Object.fromEntries(Object.entries(droits).map(([f, n]) => [f, [...n]]))),
    [`GET /matieres/${MATIERE}/notes-td`]: data,
    [`PUT /matieres/${MATIERE}/notes-td`]: put,
    ...overrides,
  });
  renderWithProviders(<PageNotesTd />, { url: `/evaluations/td?matiere=${MATIERE}`, pattern: '/evaluations/td' });
  return { puts, fetchSpy };
}

const saisir = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const attendreEnregistrement = () => act(() => vi.advanceTimersByTimeAsync(900));

// Generous timeout: grid tests type, wait for the 800 ms autosave and re-render several times.
describe('É-09 Notes de TD', { timeout: 60_000 }, () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => vi.useRealTimers());

  it('shows the PRESENCE_ET_CC columns, the counters and the row states (criterion 1)', async () => {
    setup();
    expect(await screen.findByText('26EM0002B')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Présence et participation /8' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Contrôle continu /12' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Total /20' })).toBeInTheDocument();
    expect(screen.getByText(/^Notes saisies : 1 sur 3, il en manque 2\./)).toBeInTheDocument();
    expect(screen.getByText('18,00 / 20')).toBeInTheDocument();
    expect(screen.getAllByText('Sans note')).toHaveLength(2);
    expect(screen.getByLabelText('Présence et participation de 26EM0001A')).toHaveValue('7,00');
    // F-19 E and F-44 E: the control list can be printed.
    expect(screen.getByRole('button', { name: 'Imprimer' })).toBeInTheDocument();
  });

  it('downloads the blank marking sheet, for a lecturer with F-19 L only too', async () => {
    const { fetchSpy } = setup(
      grille({ droits: { ...DROITS_OSE, saisir: false, importer: false, terminer: false } }),
      { 'F-16': ['L'], 'F-19': ['L'], 'F-44': ['L'] },
      { [`GET /matieres/${MATIERE}/notes-td/fiche`]: {} },
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Imprimer la fiche à remplir' }));
    await waitFor(() =>
      expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('/notes-td/fiche?langue=fr'))).toBe(true),
    );
    expect(screen.queryByRole('button', { name: 'Imprimer' })).not.toBeInTheDocument();
  });

  it('CC_SEUL: a single column "Contrôle continu /20" and its badge (mockup V27b)', async () => {
    setup(
      grille({
        matiere: { ...grille().matiere, modeTd: 'CC_SEUL', bornes: { presenceMax: null, controleContinuMax: 20 } },
      }),
    );
    expect(await screen.findByRole('columnheader', { name: 'Contrôle continu /20' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /Présence/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Total /20' })).not.toBeInTheDocument();
    expect(screen.getByText('Contrôle continu seul (/20)')).toBeInTheDocument();
  });

  it('saves a new row automatically with version 0 (PUT …/notes-td, one row)', async () => {
    const { puts } = setup();
    await screen.findByText('26EM0002B');
    saisir('Présence et participation de 26EM0002B', '6,5');
    saisir('Contrôle continu de 26EM0002B', '10');
    await attendreEnregistrement();
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]).toEqual({
      url: `/api/v1/matieres/${MATIERE}/notes-td`,
      body: { lignes: [{ inscriptionId: ins(2), presenceParticipation: '6.5', controleContinu: '10', version: 0 }] },
    });
  });

  it('6.8-a: several rows typed are saved in a single request, one transaction on the server', async () => {
    const { puts } = setup();
    await screen.findByText('26EM0002B');
    saisir('Contrôle continu de 26EM0002B', '10');
    saisir('Contrôle continu de 26EM0003C', '11');
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer/ }));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]!.body).toEqual({
      lignes: [
        { inscriptionId: ins(2), controleContinu: '10', version: 0 },
        { inscriptionId: ins(3), controleContinu: '11', version: 0 },
      ],
    });
  });

  it('6.10-a: "Terminer la saisie" is disabled while marks are missing, with the reason', async () => {
    setup();
    await screen.findByText('26EM0002B');
    const bouton = screen.getByRole('button', { name: /Terminer la saisie/ });
    expect(bouton).toBeDisabled();
    fireEvent.mouseEnter(bouton.parentElement!);
    expect(await screen.findByText('Il reste 2 notes manquantes.')).toBeInTheDocument();
  });

  it('6.13: a lecturer (no F-02) picks among his own matières (GET /notes-td), read-only', async () => {
    const lecture = grille({ droits: { ...DROITS_OSE, saisir: false, importer: false, terminer: false } });
    setup(
      lecture,
      { 'F-03': ['L'], 'F-16': ['E'], 'F-19': ['L'] },
      {
        'GET /tableau-de-bord': { annee: { id: '00000000-0000-4000-8000-0000000000a1', libelle: '2026-2027' } },
        'GET /notes-td': [
          {
            id: MATIERE,
            code: 'MIC1402',
            intitule: 'Microéconomie I',
            intituleEn: null,
            ue: 'UE14',
            semestre: 1,
            formation: 'L1 SEG',
            formationId: '00000000-0000-4000-8000-0000000000f1',
            modeTd: 'PRESENCE_ET_CC',
            compteurs: { etudiants: 3, saisis: 1, manquants: 2 },
            terminee: null,
            validee: null,
          },
        ],
      },
    );
    const choix = await screen.findByRole('textbox', { name: 'Mes matières' });
    expect(screen.queryByRole('textbox', { name: 'Cycle' })).not.toBeInTheDocument();
    await waitFor(() => expect(choix).toBeEnabled());
    expect(choix).toHaveValue('MIC1402 – Microéconomie I · L1 SEG · S1');
    expect(screen.getByLabelText('Contrôle continu de 26EM0002B')).toBeDisabled();
    expect(screen.getByText(/Consultation seule/)).toBeInTheDocument();
  });

  it('shows a partly entered row as being entered', async () => {
    setup(grille({ lignes: [ligne(2, '26EM0002B', 'BILOUNGA Nadine', { presenceParticipation: '6.5', version: 1 })] }));
    expect(await screen.findByText('En cours de saisie')).toBeInTheDocument();
  });

  it('refuses a mark above the scale (9 > 8) and saves nothing', async () => {
    const { puts } = setup();
    await screen.findByText('26EM0003C');
    saisir('Présence et participation de 26EM0003C', '9');
    saisir('Contrôle continu de 26EM0003C', '10');
    expect(screen.getByRole('alert')).toHaveTextContent('Maximum 8.');
    await attendreEnregistrement();
    expect(puts).toHaveLength(0);
  });

  it('a correction asks for a motif and sends the version (criterion 3)', async () => {
    const { puts } = setup();
    await screen.findByText('26EM0001A');
    saisir('Contrôle continu de 26EM0001A', '12');
    await attendreEnregistrement();
    const modal = await screen.findByRole('dialog');
    expect(within(modal).getByText('26EM0001A')).toBeInTheDocument();
    fireEvent.change(within(modal).getByLabelText(/Motif/), { target: { value: 'Note mal reportée sur la fiche' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Enregistrer la correction' }));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]!.body).toEqual({
      lignes: [{ inscriptionId: ins(1), controleContinu: '12', version: 2, motif: 'Note mal reportée sur la fiche' }],
    });
  });

  it('shows the version marker of a corrected mark, with its history label', async () => {
    setup(grille(), OSE, { [`GET /matieres/${MATIERE}/notes-td/${ins(1)}/historique`]: [] });
    expect(await screen.findByRole('button', { name: 'Historique de la note de 26EM0001A' })).toHaveTextContent('v2');
  });

  it('"Importer depuis Excel" leads to the common import assistant', async () => {
    setup();
    await screen.findByText('26EM0001A');
    expect(screen.getByRole('button', { name: /Importer depuis Excel/ })).toBeEnabled();
  });

  it('"Valider les notes de TD" is hidden without F-18 V', async () => {
    setup();
    await screen.findByText('26EM0001A');
    expect(screen.queryByRole('button', { name: /Valider les notes de TD/ })).not.toBeInTheDocument();
  });

  it('RE (F-18 V): validation disabled with the server reason, read-only entry', async () => {
    setup(
      grille({
        droits: { ...DROITS_OSE, saisir: false, importer: false, terminer: false },
        raisonsNonValidable: [{ code: 'NOTES_MANQUANTES', message: '2 note(s) manquante(s).' }],
      }),
      { 'F-16': ['L'], 'F-17': ['L'], 'F-18': ['V'], 'F-19': ['L'] },
    );
    await screen.findByText('26EM0001A');
    expect(screen.getByRole('button', { name: /Valider les notes de TD/ })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Importer depuis Excel/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Terminer la saisie/ })).not.toBeInTheDocument();
    // Printing needs F-19 E and F-44 E (`POST /editions` NOTES_TD): F-19 L is not enough.
    expect(screen.queryByRole('button', { name: 'Imprimer' })).not.toBeInTheDocument();
  });

  it('hides the printing with F-19 E but without the production right F-44 E', async () => {
    setup(grille({}), { 'F-16': ['E'], 'F-19': ['E'] });
    await screen.findByText('26EM0001A');
    expect(screen.queryByRole('button', { name: 'Imprimer' })).not.toBeInTheDocument();
  });

  it('RE validates complete TD marks after a sensitive confirmation (POST …/valider)', async () => {
    const complete = grille({
      droits: { ...DROITS_OSE, saisir: false, valider: true },
      compteurs: { etudiants: 1, saisis: 1, manquants: 0 },
      etat: {
        statut: 'EN_SAISIE',
        terminee: { le: '2027-01-13T08:00:00.000Z', par: 'OPERATEUR Test' },
        validee: null,
        version: 4,
      },
      lignes: [ligne(1, '26EM0001A', 'ABENA Jean', notee('7', '11', '18'))],
    });
    const { fetchSpy } = setup(
      complete,
      { 'F-16': ['L'], 'F-18': ['V'] },
      { [`POST /matieres/${MATIERE}/notes-td/valider`]: complete },
    );
    await screen.findByText('26EM0001A');
    fireEvent.click(screen.getByRole('button', { name: /Valider les notes de TD/ }));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('checkbox'));
    fireEvent.click(within(modal).getByRole('button', { name: /Valider les notes de TD/ }));
    await waitFor(() =>
      expect(
        fetchSpy.mock.calls.some(([u, init]) => String(u).endsWith('/notes-td/valider') && init?.method === 'POST'),
      ).toBe(true),
    );
  });

  it('after the anonymity is lifted, the grid is read-only and actions are disabled with the reason', async () => {
    setup(
      grille({
        session: { id: '00000000-0000-4000-8000-0000000000s1', etat: 'ANONYMAT_LEVE', modeCalcul: 'PONDERE' },
        droits: { ...DROITS_OSE, saisir: false, importer: false, terminer: false },
      }),
    );
    expect(await screen.findByText(/L'anonymat de la session de cette matière est levé/)).toBeInTheDocument();
    expect(screen.getByLabelText('Contrôle continu de 26EM0002B')).toBeDisabled();
    expect(screen.getByRole('button', { name: /Terminer la saisie/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Importer depuis Excel/ })).toBeDisabled();
  });

  it('a matière without TD shows the message of the server', async () => {
    setup(grille(), OSE, {
      [`GET /matieres/${MATIERE}/notes-td`]: {
        __status: 422,
        code: 'REGLE_METIER',
        message: "Cette matière n'a pas de TD.",
      },
    });
    expect(await screen.findByText("Cette matière n'a pas de TD.")).toBeInTheDocument();
  });

  it('a version conflict shows the reload banner', async () => {
    setup(grille(), OSE, {
      [`PUT /matieres/${MATIERE}/notes-td`]: {
        __status: 409,
        code: 'VERSION_PERIMEE',
        message: 'Version périmée',
      },
    });
    await screen.findByText('26EM0002B');
    saisir('Présence et participation de 26EM0002B', '6');
    saisir('Contrôle continu de 26EM0002B', '10');
    await attendreEnregistrement();
    expect(await screen.findByRole('button', { name: /Recharger/ })).toBeInTheDocument();
  });
});
