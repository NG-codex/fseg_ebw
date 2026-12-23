import type { Annee, Moi, Session } from '@fseg/contrats';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageSessions } from './PageSessions';

configure({ asyncUtilTimeout: 20_000 });

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ANNEE: Annee = {
  id: id(1),
  libelle: '2026-2027',
  dateDebut: '2026-10-01T00:00:00.000Z',
  dateFin: '2027-09-30T00:00:00.000Z',
  statut: 'OUVERTE',
  formations: 10,
  inscrits: 300,
  valideLe: null,
} as Annee;
const session = (n: number, semestre: 1 | 2, type: Session['type'], etat: Session['etat']): Session => ({
  id: id(n),
  anneeId: id(1),
  annee: '2026-2027',
  semestre,
  type,
  etat,
  version: 3,
  frise: [],
  historique: [],
  modeCalcul: 'PONDERE',
  actionsPermises: [],
});

function render(droits: Moi['droits'], sessions: Session[], extra: Record<string, unknown> = {}) {
  const calls = mockApi({
    'GET /moi': testMoi({ 'F-01': ['L'], ...droits }),
    'GET /annees': [ANNEE],
    'GET /sessions': sessions,
    ...extra,
  });
  renderWithProviders(<PageSessions />, { url: '/sessions', pattern: '/sessions' });
  return calls;
}

const sent = (calls: ReturnType<typeof mockApi>, path: string) =>
  calls.mock.calls
    .filter(
      ([url, init]) => new URL(String(url), 'http://localhost').pathname.endsWith(path) && init?.method === 'POST',
    )
    .map(([, init]) => JSON.parse(String(init?.body)));

describe('É-13 Sessions d’examen', { timeout: 60_000 }, () => {
  it('lists the sessions of the year with their state', async () => {
    render({ 'F-76': ['L'], 'F-28': ['L'] }, [
      session(11, 1, 'RATTRAPAGE', 'OUVERTE'),
      session(10, 1, 'NORMALE', 'PUBLIEE'),
    ]);
    expect(await screen.findByText('Session normale – S1')).toBeInTheDocument();
    expect(screen.getByText('Session de rattrapage – S1')).toBeInTheDocument();
    expect(screen.getByText('Publiée')).toBeInTheDocument();
    expect(screen.getByText("2 sessions pour l'année 2026-2027.")).toBeInTheDocument();
    // Read-only: no creation.
    expect(screen.queryByRole('button', { name: 'Nouvelle session' })).not.toBeInTheDocument();
    // The follow-up (GET /sessions/{id}) needs F-28.
    expect(screen.getAllByRole('button', { name: /Ouvrir|Consulter/ })).toHaveLength(2);
  });

  it('without F-28 the follow-up is not offered; F-27 E (calculation) alone does not create a session', async () => {
    render({ 'F-76': ['L'], 'F-27': ['E', 'L'] }, [session(10, 1, 'NORMALE', 'SAISIE')]);
    expect(await screen.findByText('Session normale – S1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ouvrir|Consulter/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nouvelle session' })).not.toBeInTheDocument();
  });

  it('the dean publishes from the list (F-40 V without F-28): only the session ready for it, then POST with the version', async () => {
    const prete = { ...session(10, 1, 'NORMALE', 'CALCULEE'), actionsPermises: ['CALCULER', 'PUBLIER'] };
    const calls = render({ 'F-76': ['L'], 'F-40': ['V'] }, [prete, session(12, 2, 'NORMALE', 'SAISIE')], {
      [`POST /sessions/${id(10)}/publier`]: { ...prete, etat: 'PUBLIEE' },
    });
    expect(await screen.findByText('Session normale – S2')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ouvrir|Consulter/ })).not.toBeInTheDocument();
    const publier = screen.getAllByRole('button', { name: 'Publier' });
    expect(publier).toHaveLength(1);
    fireEvent.click(publier[0]!);
    const dialog = (await screen.findByRole('heading', { name: 'Publier les résultats ?' })).closest<HTMLElement>(
      '[role="dialog"]',
    )!;
    const confirmer = within(dialog).getByRole('button', { name: 'Publier les résultats' });
    fireEvent.change(within(dialog).getByLabelText(/Motif/), { target: { value: 'Résultats du semestre 1' } });
    fireEvent.change(within(dialog).getByLabelText(/PUBLIER/), { target: { value: 'publier' } });
    fireEvent.click(confirmer);
    await waitFor(() =>
      expect(sent(calls, `/sessions/${id(10)}/publier`)).toEqual([{ motif: 'Résultats du semestre 1', version: 3 }]),
    );
  });

  it('without F-40 V no publication is offered on the list', async () => {
    render({ 'F-76': ['L'], 'F-28': ['L'], 'F-40': ['E'] }, [
      { ...session(10, 1, 'NORMALE', 'CALCULEE'), actionsPermises: ['CALCULER', 'PUBLIER'] },
    ]);
    expect(await screen.findByText('Session normale – S1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publier' })).not.toBeInTheDocument();
  });

  it('creates a normal session (POST /sessions, F-76 E)', async () => {
    const calls = render({ 'F-76': ['E', 'L'] }, [], { 'POST /sessions': session(10, 1, 'NORMALE', 'OUVERTE') });
    fireEvent.click((await screen.findAllByRole('button', { name: 'Nouvelle session' }))[0]!);
    fireEvent.click(await screen.findByRole('button', { name: 'Créer la session' }));
    await waitFor(() =>
      expect(sent(calls, '/sessions')).toEqual([
        { anneeId: id(1), semestre: 1, type: 'NORMALE', modeCalcul: 'PONDERE' },
      ]),
    );
  });

  it('refuses a resit before the normal session is published', async () => {
    const calls = render({ 'F-76': ['E', 'L'], 'F-32': ['V'] }, [session(10, 1, 'NORMALE', 'CALCULEE')]);
    fireEvent.click(await screen.findByRole('button', { name: 'Nouvelle session' }));
    fireEvent.click(await screen.findByRole('radio', { name: 'Session de rattrapage' }));
    fireEvent.click(screen.getByRole('button', { name: 'Créer la session' }));
    expect(
      await screen.findByText(
        "La session normale du semestre 1 doit d'abord être publiée (état actuel : « Calculée »).",
      ),
    ).toBeInTheDocument();
    expect(calls.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0);
  });

  it('creates the resit from the published normal session of the semester (F-32 V)', async () => {
    const calls = render({ 'F-76': ['L'], 'F-32': ['V'] }, [session(10, 1, 'NORMALE', 'PUBLIEE')], {
      [`POST /sessions/${id(10)}/rattrapage`]: session(11, 1, 'RATTRAPAGE', 'OUVERTE'),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Nouvelle session' }));
    // Only the resit is offered without F-76 E.
    expect(screen.queryByRole('radio', { name: 'Session normale' })).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Créer la session' }));
    await waitFor(() => expect(sent(calls, '/rattrapage')).toEqual([{ version: 3 }]));
  });
});
