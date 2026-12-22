import type { DemandeCorrection } from '@fseg/contrats';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi, type MockResponses } from '../../test/render';
import { FenetreDemandeCorrection } from './FenetreDemandeCorrection';
import { PageDemandesCorrection } from './PageDemandesCorrection';

const id = (n: number) => `00000000-0000-4000-8000-0000000000c${n}`;

const demande = (extra: Partial<DemandeCorrection> = {}): DemandeCorrection => ({
  id: id(1),
  numero: 'DC-2027-0001',
  objet: 'NOTE_EXAMEN',
  statut: 'EN_ATTENTE',
  sessionId: id(2),
  epreuveId: id(3),
  copieId: id(4),
  matiereId: null,
  inscriptionId: null,
  codeMatiere: 'MAE1406',
  numeroAnonymat: '0412',
  cible: null,
  valeurActuelle: { note: '12.00', presence: 'PRESENT' },
  valeurProposee: { note: '14.50', presence: 'PRESENT' },
  motif: 'Erreur de report depuis la fiche',
  pieceReference: 'FR-2027-014',
  recalculRequis: false,
  demandePar: 'OPERATEUR',
  demandeLe: '2027-01-20T10:00:00.000Z',
  traitePar: null,
  traiteLe: null,
  motifDecision: null,
  actions: { annuler: false, appliquer: true, traiter: false, refuser: true },
  version: 1,
  ...extra,
});

type DroitsTest = Record<string, ('E' | 'V' | 'L')[]>;
const RE: DroitsTest = { 'F-20': ['V'], 'F-23': ['L'], 'F-25': ['V'], 'F-26': ['E'] };

function setup(overrides: MockResponses = {}, droits: DroitsTest = RE, query = '') {
  const fetchSpy = mockApi({
    'GET /moi': testMoi(droits),
    'GET /demandes-correction': [demande()],
    [`GET /demandes-correction/${id(1)}`]: demande(),
    ...overrides,
  });
  renderWithProviders(<PageDemandesCorrection />, { url: `/demandes-correction${query}` });
  return fetchSpy;
}

const posted = (spy: ReturnType<typeof mockApi>, suffix: string) =>
  spy.mock.calls
    .filter(([u, i]) => String(u).split('?')[0]!.endsWith(suffix) && i?.method === 'POST')
    .map(([, i]) => JSON.parse(String(i?.body ?? 'null')));

describe('É-30 Demandes de correction (RG-57)', { timeout: 60_000 }, () => {
  it('lists the requests with the filter of the address, the copy named by its anonymity number only', async () => {
    const spy = setup({}, RE, '?statut=EN_ATTENTE');
    expect(await screen.findByText('DC-2027-0001')).toBeInTheDocument();
    expect(screen.getByText('MAE1406 · n° 0412')).toBeInTheDocument();
    expect(screen.getByText('Note : 14,50')).toBeInTheDocument();
    const appel = spy.mock.calls.map(([u]) => String(u)).find((u) => u.includes('/demandes-correction?'));
    expect(appel).toContain('statut=EN_ATTENTE');
  });

  it('applies an exam request with its version (examinations officer)', async () => {
    const spy = setup({
      [`POST /demandes-correction/${id(1)}/appliquer`]: demande({ statut: 'APPLIQUEE' }),
    });
    fireEvent.click(await screen.findByText('DC-2027-0001'));
    const modal = await screen.findByRole('dialog');
    expect(within(modal).getByText('Note : 12,00')).toBeInTheDocument();
    fireEvent.click(within(modal).getByRole('button', { name: 'Appliquer' }));
    await waitFor(() => expect(posted(spy, '/appliquer')).toEqual([{ version: 1 }]));
  });

  it('refusing needs a comment of at least 10 characters', async () => {
    const spy = setup({
      [`POST /demandes-correction/${id(1)}/refuser`]: demande({ statut: 'REFUSEE' }),
    });
    fireEvent.click(await screen.findByText('DC-2027-0001'));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'Refuser' }));
    expect(await within(modal).findByText('Le motif doit compter au moins 10 caractères.')).toBeInTheDocument();
    expect(posted(spy, '/refuser')).toEqual([]);
    fireEvent.change(within(modal).getByLabelText(/Commentaire/), {
      target: { value: 'La fiche de report confirme 12' },
    });
    fireEvent.click(within(modal).getByRole('button', { name: 'Refuser' }));
    await waitFor(() =>
      expect(posted(spy, '/refuser')).toEqual([{ version: 1, motif: 'La fiche de report confirme 12' }]),
    );
  });

  it('shows the refusal of the server when the account handles its own request (422 memeAuteur)', async () => {
    setup({
      [`POST /demandes-correction/${id(1)}/appliquer`]: {
        __status: 422,
        code: 'REGLE_METIER',
        message: 'Vous ne pouvez pas traiter votre propre demande.',
      },
    });
    fireEvent.click(await screen.findByText('DC-2027-0001'));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'Appliquer' }));
    expect(await within(modal).findByText('Vous ne pouvez pas traiter votre propre demande.')).toBeInTheDocument();
  });

  it('the faculty files a maquette request from this screen (F-77 E)', async () => {
    const spy = setup(
      {
        'GET /demandes-correction': [],
        'POST /demandes-correction': demande({ objet: 'MAQUETTE', numero: 'DC-2027-0002' }),
      },
      { 'F-77': ['E'] },
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Demander une correction' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Maquette (formation, UE, matière)' }));
    const modal = await screen.findByRole('dialog');
    fireEvent.change(within(modal).getByLabelText(/Élément à corriger/), { target: { value: 'UE ECO101, intitulé' } });
    fireEvent.change(within(modal).getByLabelText(/Correction attendue/), {
      target: { value: 'Introduction à l’économie' },
    });
    fireEvent.change(within(modal).getByLabelText(/Motif/), { target: { value: 'Faute dans l’intitulé imprimé' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Déposer la demande' }));
    await waitFor(() =>
      expect(posted(spy, '/demandes-correction')).toEqual([
        {
          objet: 'MAQUETTE',
          cible: 'UE ECO101, intitulé',
          valeurProposee: 'Introduction à l’économie',
          motif: 'Faute dans l’intitulé imprimé',
        },
      ]),
    );
  });

  it('an exam mark request names the copy by its anonymity number and sends the mark with a dot', async () => {
    const depots: unknown[] = [];
    mockApi({
      'GET /moi': testMoi({ 'F-23': ['E'] }),
      'POST /demandes-correction': (body: unknown) => {
        depots.push(body);
        return demande();
      },
    });
    renderWithProviders(
      <FenetreDemandeCorrection
        opened
        onClose={() => undefined}
        contextes={[{ objet: 'NOTE_EXAMEN', epreuveId: id(3) }]}
      />,
    );
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'Déposer la demande' }));
    expect(await within(modal).findByText('Le motif doit contenir au moins 10 caractères.')).toBeInTheDocument();
    expect(depots).toEqual([]);
    fireEvent.change(within(modal).getByLabelText(/N° d’anonymat de la copie/), { target: { value: '0412' } });
    fireEvent.change(within(modal).getByLabelText(/Note proposée/), { target: { value: '14,5' } });
    fireEvent.change(within(modal).getByLabelText(/Motif/), { target: { value: 'Erreur de report depuis la fiche' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Déposer la demande' }));
    await waitFor(() =>
      expect(depots).toEqual([
        {
          objet: 'NOTE_EXAMEN',
          epreuveId: id(3),
          numeroAnonymat: '0412',
          note: '14.5',
          absent: false,
          motif: 'Erreur de report depuis la fiche',
        },
      ]),
    );
  });
});
