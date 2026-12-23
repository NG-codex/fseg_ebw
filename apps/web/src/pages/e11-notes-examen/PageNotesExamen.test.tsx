import type { CopieAnonyme, Epreuve, Session, VueNotes } from '@fseg/contrats';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders, testMoi, type MockResponses } from '../../test/render';
import { PageNotesExamen } from './PageNotesExamen';

const SESSION = '00000000-0000-4000-8000-0000000000a1';
const EPREUVE = '00000000-0000-4000-8000-0000000000b1';
const EDITION = '00000000-0000-4000-8000-0000000000e1';

const session: Session = {
  id: SESSION,
  anneeId: SESSION,
  annee: '2026-2027',
  semestre: 1,
  type: 'NORMALE',
  etat: 'SAISIE',
  version: 3,
  frise: [],
  historique: [],
  modeCalcul: 'PONDERE',
  actionsPermises: [],
};

const epreuveTest: Epreuve = {
  id: EPREUVE,
  sessionId: SESSION,
  codeMatiere: 'ECO1101',
  intitule: 'Microéconomie I',
  intituleEn: 'Microeconomics I',
  ue: 'ECO101',
  semestre: 1,
  formations: ['L1 TC'],
  inscrits: 4,
  compteurs: {
    copies: 3,
    notees: 1,
    absentes: 0,
    sansNote: 2,
    annulees: 0,
    nonRattachees: 0,
    sansAutorisation: 0,
    horsIntervalle: 0,
  },
  intervalles: [],
  enTetesTermines: null,
  notesTerminees: null,
  controlee: null,
  associationsPointees: null,
  notesPointees: null,
  anonymatLeve: false,
  listesControle: { enTetes: null, notes: null },
  version: 7,
};

const copie = (n: number, extra: Partial<CopieAnonyme> = {}): CopieAnonyme => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  numeroAnonymat: `000${n}`,
  note: null,
  absent: false,
  version: 0,
  ...extra,
});
const copies = [copie(1, { note: '14.5', version: 1 }), copie(2), copie(3)];

const vue = (liste: CopieAnonyme[] = copies, contexte: Partial<VueNotes['contexte']> = {}): VueNotes => ({
  contexte: {
    epreuveId: EPREUVE,
    codeMatiere: 'ECO1101',
    intitule: 'Microéconomie I',
    intituleEn: 'Microeconomics I',
    ue: 'ECO101',
    semestre: 1,
    typeSession: 'NORMALE',
    etatSession: 'SAISIE',
    notesValidees: false,
    notesTerminees: false,
    ...contexte,
  },
  compteurs: {
    copies: liste.length,
    notees: liste.filter((c) => c.note !== null).length,
    absentes: liste.filter((c) => c.absent).length,
    sansNote: liste.filter((c) => c.version === 0).length,
  },
  copies: liste,
});

const OSN = { 'F-23': ['E'], 'F-24': ['E'], 'F-44': ['E'] } as const;

function setup(overrides: MockResponses = {}, droits: Record<string, readonly ('E' | 'V' | 'L')[]> = OSN) {
  const puts: { url: string; body: unknown }[] = [];
  const fetchSpy = mockApi({
    'GET /moi': testMoi(Object.fromEntries(Object.entries(droits).map(([f, n]) => [f, [...n]]))),
    [`GET /sessions/${SESSION}`]: session,
    [`GET /sessions/${SESSION}/epreuves`]: [epreuveTest],
    [`GET /epreuves/${EPREUVE}/notes`]: vue(),
    'PUT /copies/00000000-0000-4000-8000-000000000001/note': (body: unknown, url: URL) =>
      puts.push({ url: url.pathname, body }) && copies[0],
    'PUT /copies/00000000-0000-4000-8000-000000000002/note': (body: unknown, url: URL) =>
      puts.push({ url: url.pathname, body }) && copies[1],
    'PUT /copies/00000000-0000-4000-8000-000000000003/note': (body: unknown, url: URL) =>
      puts.push({ url: url.pathname, body }) && copies[2],
    ...overrides,
  });
  renderWithProviders(<PageNotesExamen />, {
    url: `/sessions/${SESSION}/epreuves/${EPREUVE}/notes`,
    pattern: '/sessions/:sessionId/epreuves/:epreuveId/notes',
  });
  return { puts, fetchSpy };
}

const saisir = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const attendreEnregistrement = () => act(() => vi.advanceTimersByTimeAsync(900));

// Generous timeout: grid tests type, wait for the 800 ms autosave and re-render several times.
describe('É-11 Saisie des notes par anonymat', { timeout: 60_000 }, () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => vi.useRealTimers());

  it('shows the anonymity numbers and never any identity (criterion 1)', async () => {
    setup();
    expect(await screen.findByText('0001')).toBeInTheDocument();
    expect(screen.getByText('ECO1101')).toBeInTheDocument();
    expect(screen.getByText('Microéconomie I')).toBeInTheDocument();
    expect(screen.getByText('L1 TC')).toBeInTheDocument();
    expect(screen.getByText('Session normale, semestre 1')).toBeInTheDocument();
    expect(screen.getByText('Saisie anonyme')).toBeInTheDocument();
    expect(screen.getByText(/^Copies notées : 1 sur 3, 2 sans note\./)).toBeInTheDocument();
    expect(screen.getByLabelText('Note pour 0001')).toHaveValue('14,5');
  });

  it('an answer carrying an identity field is refused: nothing of it is shown (invariant 3)', async () => {
    const avecIdentite = { ...vue(), copies: copies.map((c) => ({ ...c, matricule: '26EM0137A', noms: 'NGONO' })) };
    setup({ [`GET /epreuves/${EPREUVE}/notes`]: avecIdentite });
    expect(await screen.findByText("Échec de l'opération")).toBeInTheDocument();
    expect(screen.queryByText(/26EM0137A|NGONO/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Note pour 0001')).not.toBeInTheDocument();
  });

  it('saves a new mark automatically with version 0 (criterion 5)', async () => {
    const { puts } = setup();
    await screen.findByText('0002');
    saisir('Note pour 0002', '12,25');
    await attendreEnregistrement();
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]).toEqual({
      url: '/api/v1/copies/00000000-0000-4000-8000-000000000002/note',
      body: { absent: false, note: '12.25', version: 0 },
    });
  });

  it('refuses 21 and saves nothing (criterion 2)', async () => {
    const { puts } = setup();
    await screen.findByText('0002');
    saisir('Note pour 0002', '21');
    expect(screen.getByLabelText('Note pour 0002')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('0002');
    await attendreEnregistrement();
    expect(puts).toHaveLength(0);
  });

  it('with double entry, 7,5 then 7 is refused: "Les deux saisies diffèrent." (criterion 4)', async () => {
    const { puts } = setup();
    await screen.findByText('0002');
    saisir('Note pour 0002', '7,5');
    expect(screen.getByRole('alert')).toHaveTextContent('Retapez la note');
    saisir('Note retapée pour 0002', '7');
    await act(() => vi.advanceTimersByTimeAsync(10));
    expect(screen.getByLabelText('Note retapée pour 0002')).toHaveAttribute('aria-invalid', 'true');
    expect(
      screen
        .getAllByRole('alert')
        .map((a) => a.textContent)
        .join(' '),
    ).toMatch(/Les deux saisies diffèrent\./);
    await attendreEnregistrement();
    expect(puts).toHaveLength(0);
    saisir('Note retapée pour 0002', '7,50');
    await attendreEnregistrement();
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]!.body).toEqual({ absent: false, note: '7.5', version: 0 });
  });

  it('"Absent" sends no mark, and an absent copy has its mark disabled (criterion 3)', async () => {
    const absent = copie(3, { absent: true, version: 1 });
    const { puts } = setup({ [`GET /epreuves/${EPREUVE}/notes`]: vue([copies[0]!, copies[1]!, absent]) });
    await screen.findByText('0002');
    expect(screen.getByLabelText('Note pour 0003')).toBeDisabled();
    expect(screen.getByLabelText('Note pour 0003')).toHaveValue('');
    fireEvent.change(screen.getByLabelText('Présence pour 0002'), { target: { value: 'ABSENT' } });
    expect(screen.getByLabelText('Note pour 0002')).toBeDisabled();
    await attendreEnregistrement();
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]!.body).toEqual({ absent: true, note: null, version: 0 });
  });

  it('a correction of a saved mark asks for a motif in a modal, then sends a new version', async () => {
    const { puts } = setup();
    await screen.findByText('0001');
    saisir('Note pour 0001', '15');
    await attendreEnregistrement();
    const modal = await screen.findByRole('dialog');
    expect(within(modal).getByText('Corriger une note enregistrée')).toBeInTheDocument();
    expect(within(modal).getByText('14,50')).toBeInTheDocument();
    expect(puts).toHaveLength(0);
    fireEvent.change(within(modal).getByLabelText(/Motif/), { target: { value: 'Écart fiche de report n° 14' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Enregistrer la correction' }));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]!.body).toEqual({
      absent: false,
      note: '15',
      version: 1,
      motif: 'Écart fiche de report n° 14',
    });
  });

  it('closed entry: read-only grid with the message, actions disabled with their reason', async () => {
    setup({ [`GET /epreuves/${EPREUVE}/notes`]: vue(copies, { etatSession: 'CONTROLEE' }) });
    expect(
      await screen.findByText(
        "La saisie est close. Pour corriger une note, le responsable des examens renvoie l'épreuve en saisie ; après la levée d'anonymat, faites une demande de correction.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Note pour 0002')).toBeDisabled();
    expect(screen.getByRole('button', { name: /Terminer la saisie/ })).toBeDisabled();
  });

  it('whoever saw the correspondence cannot read the marks: the refusal of the server is shown (RG-39)', async () => {
    setup({
      [`GET /epreuves/${EPREUVE}/notes`]: {
        __status: 403,
        code: 'SEPARATION_ANONYMAT',
        message: 'Vous avez consulté la correspondance de cette épreuve.',
      },
    });
    expect(await screen.findByText(/Vous avez consulté la correspondance de cette épreuve/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Note pour 0002')).not.toBeInTheDocument();
  });

  it('"Terminer la saisie" is disabled while copies have no mark, hidden without F-23', async () => {
    setup();
    await screen.findByText('0001');
    expect(screen.getByRole('button', { name: /Terminer la saisie/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Terminer la saisie/ }).parentElement).toBeInTheDocument();
  });

  it('hides entry actions without the right F-23 E (consultation)', async () => {
    setup({}, { 'F-23': ['L'], 'F-24': ['E'], 'F-44': ['E'] });
    await screen.findByText('0001');
    expect(screen.queryByRole('button', { name: /Terminer la saisie/ })).not.toBeInTheDocument();
    // No Excel format for this list on the server: the button of the mockup stays disabled.
    expect(screen.getByRole('button', { name: /Exporter Excel/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Imprimer/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Note pour 0002')).toBeDisabled();
  });

  it('without F-23 the grid is not asked for: a note explains the screen, printing stays (F-25 V, F-44 E)', async () => {
    const { fetchSpy } = setup({}, { 'F-24': ['L'], 'F-25': ['V'], 'F-26': ['E'], 'F-44': ['E'] });
    expect(await screen.findByText('Grille des notes réservée à la saisie')).toBeInTheDocument();
    expect(await screen.findByText('ECO1101')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Imprimer/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ouvrir le contrôle' })).toHaveAttribute(
      'href',
      `/sessions/${SESSION}/controle`,
    );
    expect(screen.getByText(/^Copies notées : 1 sur 3, 2 sans note\./)).toBeInTheDocument();
    expect(screen.queryByLabelText('Note pour 0002')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(fetchSpy.mock.calls.map(([u]) => String(u))).not.toContain(`/api/v1/epreuves/${EPREUVE}/notes`);
  });

  it('hides the printing without the right to produce the list (F-24 E or F-25 V, and F-44 E)', async () => {
    setup({}, { 'F-24': ['L'] });
    expect(await screen.findByText('ECO1101')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Imprimer/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ouvrir le contrôle' })).not.toBeInTheDocument();
  });

  it('"Terminer la saisie" generates the control list once every copy has a mark (RG-53)', async () => {
    const complet = [copies[0]!, copie(2, { note: '10', version: 1 }), copie(3, { absent: true, version: 1 })];
    const liste = {
      editionId: EDITION,
      tacheId: null,
      reference: 'CTL-1',
      fichierDisponible: true,
      editeeLe: '2027-01-20',
    };
    const { fetchSpy } = setup({
      [`GET /epreuves/${EPREUVE}/notes`]: vue(complet),
      [`POST /epreuves/${EPREUVE}/terminer-notes`]: { ...epreuveTest, listesControle: { enTetes: null, notes: liste } },
      [`GET /editions/${EDITION}`]: { id: EDITION, fichierDisponible: true },
      [`GET /editions/${EDITION}/fichier`]: {},
    });
    URL.createObjectURL = vi.fn(() => 'blob:liste');
    URL.revokeObjectURL = vi.fn();
    await screen.findByText('0001');
    fireEvent.click(screen.getByRole('button', { name: /Terminer la saisie/ }));
    await waitFor(() =>
      expect(fetchSpy.mock.calls.map(([u]) => String(u))).toContain(`/api/v1/editions/${EDITION}/fichier`),
    );
    expect(
      fetchSpy.mock.calls.some(([u, init]) => String(u).endsWith('/terminer-notes') && init?.method === 'POST'),
    ).toBe(true);
  });

  it('"Aller au n°" moves the focus to the copy', async () => {
    setup();
    await screen.findByText('0003');
    const champ = screen.getByLabelText('Aller au n°');
    fireEvent.change(champ, { target: { value: '0003' } });
    fireEvent.keyDown(champ, { key: 'Enter' });
    await waitFor(() => expect(screen.getByLabelText('Note pour 0003')).toHaveFocus());
    fireEvent.change(champ, { target: { value: '9999' } });
    fireEvent.keyDown(champ, { key: 'Enter' });
    expect(await screen.findByText('Numéro introuvable.')).toBeInTheDocument();
  });
});
