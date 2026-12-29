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

const DEMANDE = {
  id: id(70),
  sessionId: id(10),
  statut: 'EN_ATTENTE',
  motif: 'Calcul vérifié',
  demandeParId: id(71),
  demandeParNom: 'NDONGO Paul',
  demandeLe: '2027-01-21T09:00:00.000Z',
  decisionParId: null,
  decisionLe: null,
  motifDecision: null,
};
const apercu = (demande: typeof DEMANDE | null) => ({ retenues: { nonPaye: 0, moratoire: 0 }, demande });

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

const sent = (calls: ReturnType<typeof mockApi>, path: string, method = 'POST') =>
  calls.mock.calls
    .filter(
      ([url, init]) =>
        new URL(String(url), 'http://localhost').pathname.endsWith(path) && (init?.method ?? 'GET') === method,
    )
    .map(([, init]) => (typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body));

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

  it('a pending publication request is marked on the line of its session (6.36-b)', async () => {
    render({ 'F-76': ['L'] }, [
      { ...session(10, 1, 'NORMALE', 'CALCULEE'), demandePublicationEnAttente: true },
      session(12, 2, 'NORMALE', 'SAISIE'),
    ]);
    expect(await screen.findByText('Session normale – S1')).toBeInTheDocument();
    expect(screen.getAllByText('Demande de publication en attente')).toHaveLength(1);
  });

  it('without F-28 the follow-up is not offered; F-27 E (calculation) alone does not create a session', async () => {
    render({ 'F-76': ['L'], 'F-27': ['E', 'L'] }, [session(10, 1, 'NORMALE', 'SAISIE')]);
    expect(await screen.findByText('Session normale – S1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ouvrir|Consulter/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nouvelle session' })).not.toBeInTheDocument();
  });

  it('the dean publishes from the list (F-40 V without F-28): only the session ready for it, on the pending request', async () => {
    const prete = {
      ...session(10, 1, 'NORMALE', 'CALCULEE'),
      actionsPermises: ['CALCULER', 'DEMANDER_PUBLICATION', 'PUBLIER'],
    };
    const calls = render({ 'F-76': ['L'], 'F-40': ['V'] }, [prete, session(12, 2, 'NORMALE', 'SAISIE')], {
      [`GET /sessions/${id(10)}/publication/apercu`]: apercu(DEMANDE),
      [`POST /sessions/${id(10)}/publier`]: { ...prete, etat: 'PUBLIEE' },
    });
    expect(await screen.findByText('Session normale – S2')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ouvrir|Consulter/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Demander la publication' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Refuser la publication' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Publier' })).toHaveLength(1);
    // ActionDesactivee renders a new button once enabled: read the current one.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publier' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Publier' }));
    const dialog = (await screen.findByRole('heading', { name: 'Publier les résultats ?' })).closest<HTMLElement>(
      '[role="dialog"]',
    )!;
    expect(within(dialog).getByText('Motif : Calcul vérifié')).toBeInTheDocument();
    expect(within(dialog).getByText("Aucun étudiant n'aura ses résultats retenus.")).toBeInTheDocument();
    const confirmer = within(dialog).getByRole('button', { name: 'Publier les résultats' });
    fireEvent.change(within(dialog).getByLabelText(/Motif/), { target: { value: 'Résultats du semestre 1' } });
    fireEvent.change(within(dialog).getByLabelText(/PUBLIER/), { target: { value: 'publier' } });
    fireEvent.click(confirmer);
    await waitFor(() =>
      expect(sent(calls, `/sessions/${id(10)}/publier`)).toEqual([{ motif: 'Résultats du semestre 1', version: 3 }]),
    );
  });

  it('the dean refuses the request from the list; without a request, publication is disabled', async () => {
    const prete = {
      ...session(10, 1, 'NORMALE', 'CALCULEE'),
      actionsPermises: ['CALCULER', 'DEMANDER_PUBLICATION', 'PUBLIER'],
    };
    const sansDemande = {
      ...session(12, 2, 'NORMALE', 'CALCULEE'),
      actionsPermises: ['CALCULER', 'DEMANDER_PUBLICATION', 'PUBLIER'],
    };
    const calls = render({ 'F-76': ['L'], 'F-40': ['V'] }, [prete, sansDemande], {
      [`GET /sessions/${id(10)}/publication/apercu`]: apercu(DEMANDE),
      [`GET /sessions/${id(12)}/publication/apercu`]: apercu(null),
      [`POST /sessions/${id(10)}/publication/refus`]: apercu(null),
    });
    const ligne12 = (await screen.findByText('Session normale – S2')).closest('li')!;
    const ligne10 = screen.getByText('Session normale – S1').closest('li')!;
    await waitFor(() => expect(within(ligne10).getByRole('button', { name: 'Refuser la publication' })).toBeEnabled());
    await waitFor(() => expect(sent(calls, `/sessions/${id(12)}/publication/apercu`, 'GET')).toHaveLength(1));
    expect(within(ligne12).getByRole('button', { name: 'Publier' })).toBeDisabled();
    expect(within(ligne12).getByRole('button', { name: 'Refuser la publication' })).toBeDisabled();
    fireEvent.click(within(ligne10).getByRole('button', { name: 'Refuser la publication' }));
    const dialog = (
      await screen.findByRole('heading', { name: 'Refuser la demande de publication ?' })
    ).closest<HTMLElement>('[role="dialog"]')!;
    fireEvent.change(within(dialog).getByLabelText(/Motif/), { target: { value: 'Deux PV restent à corriger' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Refuser la demande' }));
    await waitFor(() =>
      expect(sent(calls, `/sessions/${id(10)}/publication/refus`)).toEqual([{ motif: 'Deux PV restent à corriger' }]),
    );
  });

  it('the head of examinations (F-40 E) asks for the publication from the list, and does not publish', async () => {
    const prete = {
      ...session(10, 1, 'NORMALE', 'CALCULEE'),
      actionsPermises: ['CALCULER', 'DEMANDER_PUBLICATION', 'PUBLIER'],
    };
    const calls = render({ 'F-76': ['L'], 'F-28': ['L'], 'F-40': ['E'] }, [prete], {
      [`GET /sessions/${id(10)}/publication/apercu`]: apercu(null),
      [`POST /sessions/${id(10)}/publication/demande`]: apercu(DEMANDE),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Demander la publication' }));
    expect(screen.queryByRole('button', { name: 'Publier' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Refuser la publication' })).not.toBeInTheDocument();
    const dialog = (await screen.findByRole('heading', { name: 'Demander la publication ?' })).closest<HTMLElement>(
      '[role="dialog"]',
    )!;
    fireEvent.change(within(dialog).getByLabelText(/Motif/), { target: { value: 'Calcul vérifié' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Demander la publication' }));
    await waitFor(() =>
      expect(sent(calls, `/sessions/${id(10)}/publication/demande`)).toEqual([{ motif: 'Calcul vérifié', version: 3 }]),
    );
  });

  it('without F-40 no publication action is offered on the list', async () => {
    render({ 'F-76': ['L'], 'F-28': ['L'] }, [
      { ...session(10, 1, 'NORMALE', 'CALCULEE'), actionsPermises: ['CALCULER', 'DEMANDER_PUBLICATION', 'PUBLIER'] },
    ]);
    expect(await screen.findByText('Session normale – S1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publier' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Demander la publication' })).not.toBeInTheDocument();
  });

  it('the dean decides on a reopening request from the list (F-78 V): locked sessions only', async () => {
    const verrouillee = {
      ...session(10, 1, 'NORMALE', 'VERROUILLEE'),
      actionsPermises: ['DEMANDER_REOUVERTURE', 'ROUVRIR'],
    };
    const calls = render(
      { 'F-76': ['L'], 'F-78': ['V', 'L'] },
      [verrouillee, session(11, 1, 'RATTRAPAGE', 'PUBLIEE')],
      {
        [`GET /sessions/${id(10)}/reouverture/apercu`]: {
          demande: DEMANDE,
          acquis: 12,
          vers: 'CALCULEE',
          anneeCloturee: false,
        },
        [`POST /sessions/${id(10)}/rouvrir`]: { ...verrouillee, etat: 'CALCULEE' },
      },
    );
    expect(await screen.findAllByRole('button', { name: 'Rouvrir' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Refuser la réouverture' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Demander la réouverture' })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Rouvrir' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Rouvrir' }));
    const dialog = (await screen.findByRole('heading', { name: 'Rouvrir la session ?' })).closest<HTMLElement>(
      '[role="dialog"]',
    )!;
    fireEvent.change(within(dialog).getByLabelText(/Motif/), { target: { value: 'Requête fondée vérifiée' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Rouvrir la session' }));
    await waitFor(() =>
      expect(sent(calls, `/sessions/${id(10)}/rouvrir`)).toEqual([{ motif: 'Requête fondée vérifiée', version: 3 }]),
    );
  });

  it('the jury secretary (F-34 E without F-28) closes the deliberation of a resit from the list', async () => {
    const resit = {
      ...session(11, 1, 'RATTRAPAGE', 'PV_PROVISOIRE'),
      actionsPermises: ['SAISIR_DECISIONS', 'DELIBERER'],
    };
    const calls = render({ 'F-76': ['L'], 'F-34': ['E', 'L'] }, [resit, session(10, 1, 'NORMALE', 'PUBLIEE')], {
      [`POST /sessions/${id(11)}/deliberer`]: { ...resit, etat: 'DELIBEREE' },
    });
    const deliberer = await screen.findAllByRole('button', { name: 'Délibérer' });
    expect(deliberer).toHaveLength(1);
    fireEvent.click(deliberer[0]!);
    const dialog = (await screen.findByRole('heading', { name: 'Clore la délibération ?' })).closest<HTMLElement>(
      '[role="dialog"]',
    )!;
    fireEvent.change(within(dialog).getByLabelText(/Motif/), { target: { value: 'Séance du jury du 2 mars' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Clore la délibération' }));
    await waitFor(() =>
      expect(sent(calls, `/sessions/${id(11)}/deliberer`)).toEqual([{ motif: 'Séance du jury du 2 mars', version: 3 }]),
    );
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
