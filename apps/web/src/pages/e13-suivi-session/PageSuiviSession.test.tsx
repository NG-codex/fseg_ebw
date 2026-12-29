import type { Moi, Session, SuiviSession } from '@fseg/contrats';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageSuiviSession } from './PageSuiviSession';

// Pages load several queries: leave them time on a busy machine.
configure({ asyncUtilTimeout: 20_000 });

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SESSION = id(10);
const ANNEE = {
  id: id(1),
  libelle: '2026-2027',
  dateDebut: '2026-10-01T00:00:00.000Z',
  dateFin: '2027-09-30T00:00:00.000Z',
  statut: 'OUVERTE',
};

const ACTIONS: Partial<Record<Session['etat'], string[]>> = {
  ANONYMAT_LEVE: ['CALCULER'],
  CALCULEE: ['CALCULER', 'DEMANDER_PUBLICATION', 'PUBLIER'],
  PUBLIEE: ['CREER_RATTRAPAGE', 'VERROUILLER'],
  VERROUILLEE: ['DEMANDER_REOUVERTURE', 'ROUVRIR'],
};

function session(etat: Session['etat'], overrides: Partial<Session> = {}): Session {
  return {
    id: SESSION,
    anneeId: id(1),
    annee: '2026-2027',
    semestre: 1,
    type: 'NORMALE',
    etat,
    version: 4,
    frise: [
      { etat: 'OUVERTE', date: '2027-01-10T08:00:00.000Z', par: 'M. Ndongo' },
      { etat: 'SAISIE', date: '2027-01-17T08:00:00.000Z', par: 'Mme Eyenga' },
      { etat: 'CONTROLEE', date: '2027-01-19T08:00:00.000Z', par: 'M. Ndongo' },
      { etat: 'ANONYMAT_LEVE', date: '2027-01-20T08:00:00.000Z', par: 'M. Ndongo' },
    ],
    historique: [],
    modeCalcul: 'PONDERE',
    actionsPermises: ACTIONS[etat] ?? [],
    ...overrides,
  };
}

const epreuve = (n: number, code: string, copies: number, notees: number) => ({
  epreuveId: id(100 + n),
  code,
  intitule: `Matière ${code}`,
  copies,
  notees,
  absentes: 0,
  sansNote: copies - notees,
  nonRattachees: 0,
  sansCopie: 0,
  tdManquants: 0,
});

function suivi(etat: Session['etat'], overrides: Partial<SuiviSession> = {}): SuiviSession {
  return {
    sessionId: SESSION,
    etat,
    type: 'NORMALE',
    version: 4,
    completude: { epreuves: [epreuve(1, 'MAE1406', 294, 294), epreuve(2, 'CPT1404', 289, 284)], anomalies: 0 },
    calcul: null,
    executions: [],
    synthese: [],
    rattrapage: null,
    ...overrides,
  };
}

const RE: Moi['droits'] = {
  'F-01': ['L'],
  'F-27': ['E', 'L'],
  'F-28': ['E', 'L'],
  'F-29': ['E', 'L'],
  'F-31': ['L'],
  'F-32': ['V', 'L'],
  'F-33': ['E', 'L'],
  'F-36': ['V', 'L'],
  'F-40': ['E', 'L'],
  'F-78': ['E', 'L'],
};

/** Jury secretary, given the follow-up here to test the header button (the list carries it otherwise). */
const SJ: Moi['droits'] = {
  'F-01': ['L'],
  'F-28': ['L'],
  'F-33': ['L'],
  'F-34': ['E', 'L'],
  'F-36': ['L'],
};

const RF: Moi['droits'] = {
  'F-01': ['L'],
  'F-28': ['L'],
  'F-31': ['L'],
  'F-36': ['L'],
  'F-40': ['V', 'L'],
  'F-78': ['V', 'L'],
};

function render(s: Session, data: SuiviSession, droits: Moi['droits'] = RE, extra: Record<string, unknown> = {}) {
  const calls = mockApi({
    'GET /moi': testMoi(droits),
    'GET /annees': [ANNEE],
    [`GET /sessions/${SESSION}`]: s,
    [`GET /sessions/${SESSION}/suivi`]: data,
    ...extra,
  });
  renderWithProviders(<PageSuiviSession />, { url: `/sessions/${SESSION}`, pattern: '/sessions/:sessionId' });
  return calls;
}

/** Reason of an action disabled by ActionDesactivee: shown in a tooltip when hovering the button. */
async function raison(bouton: HTMLElement) {
  fireEvent.mouseEnter(bouton.parentElement!);
  return (await screen.findByRole('tooltip')).textContent;
}

/** The reason is among the tooltips shown when hovering the button (a previous tooltip may still be closing). */
async function attendreRaison(bouton: HTMLElement, texte: string) {
  fireEvent.mouseEnter(bouton.parentElement!);
  await waitFor(() => expect(screen.getAllByRole('tooltip').map((t) => t.textContent)).toContain(texte));
}

/** ActionDesactivee renders a new button when it becomes enabled or disabled: always read the current one. */
const boutonCourant = (name: string) => screen.getByRole('button', { name });

const sent = (calls: ReturnType<typeof mockApi>, method: string, path: string) =>
  calls.mock.calls
    .filter(([url, init]) => String(url).endsWith(path) && (init?.method ?? 'GET') === method)
    .map(([, init]) => (typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body));

const APERCU = `GET /sessions/${SESSION}/publication/apercu`;
const DEMANDE = {
  id: id(70),
  sessionId: SESSION,
  statut: 'EN_ATTENTE',
  motif: 'Calcul vérifié, PV contrôlés',
  demandeParId: id(71),
  demandeParNom: 'NDONGO Paul',
  demandeLe: '2027-01-21T09:00:00.000Z',
  decisionParId: null,
  decisionLe: null,
  motifDecision: null,
};
const apercu = (demande: typeof DEMANDE | null) => ({ retenues: { nonPaye: 3, moratoire: 2 }, demande });
const APERCU_REOUVERTURE = `GET /sessions/${SESSION}/reouverture/apercu`;
const apercuReouverture = (demande: typeof DEMANDE | null) => ({
  demande,
  acquis: 149,
  vers: 'CALCULEE',
  anneeCloturee: false,
});

/** Opens the confirmation of a button and returns the dialog. */
async function ouvrir(bouton: string, titre: string) {
  fireEvent.click(await screen.findByRole('button', { name: bouton }));
  return (await screen.findByRole('heading', { name: titre })).closest<HTMLElement>('[role="dialog"]')!;
}

const execution = (anomalies: unknown[] = []) => ({
  id: id(50),
  numero: 2,
  reference: 'CALC-2027-0002',
  date: '2027-01-20T14:32:00.000Z',
  auteur: 'M. Ndongo',
  jeuRegles: { id: id(60), numero: 2 },
  empreinteEntrees: 'a1b2c3d4e5f6a7b8c9d0',
  empreinteSorties: 'f0e1d2c3b4a5',
  anomalies,
  inscriptions: 302,
  resultats: 1812,
});

describe('É-13 Suivi de session', { timeout: 60_000 }, () => {
  it('shows the time line with dates and authors, the current state and the completeness per épreuve', async () => {
    render(session('ANONYMAT_LEVE'), suivi('ANONYMAT_LEVE'));
    expect(
      await screen.findByRole('heading', { name: 'Session normale – Semestre 1 – 2026-2027' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Étape 4 sur 7 : « Anonymat levé ». Prochaine étape : « Calculée ».')).toBeInTheDocument();
    const frise = screen.getByRole('region', { name: 'Cycle de vie de la session' });
    expect(within(frise).getByText('2. Saisie')).toBeInTheDocument();
    expect(within(frise).getByText('Mme Eyenga')).toBeInTheDocument();
    expect(within(frise).getByText('État courant')).toBeInTheDocument();
    // Normal session: no provisional report nor deliberation (RG-10).
    expect(within(frise).queryByText(/PV provisoire|Délibérée/)).not.toBeInTheDocument();
    expect(
      within(frise).getByText('Pas de délibération en session normale : les résultats se publient après le calcul.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('98 % · 5 manquantes')).toBeInTheDocument();
    expect(screen.getByText('2 épreuves affichées · 99,1 % saisies')).toBeInTheDocument();
    expect(screen.getAllByText('Levé')).toHaveLength(2);
  });

  it('criterion 2: the calculation is refused with its blocking anomalies and saves nothing', async () => {
    const anomalie = {
      code: 'NOTE_MANQUANTE',
      bloquante: true,
      inscriptionId: null,
      matricule: null,
      nomsPrenoms: null,
      matiereId: id(202),
      codeMatiere: 'CPT1404',
      nombre: 5,
      detail: 'CPT1404',
    };
    const calls = render(session('ANONYMAT_LEVE'), suivi('ANONYMAT_LEVE'), RE, {
      [`POST /sessions/${SESSION}/calculer`]: {
        __status: 409,
        code: 'CALCUL_IMPOSSIBLE',
        message: 'Calcul impossible',
        params: { n: 1, notesManquantes: 5, anomalies: [anomalie] },
      },
    });
    const bouton = await screen.findByRole('button', { name: 'Calculer les résultats' });
    expect(bouton).toBeEnabled();
    fireEvent.click(bouton);
    expect(
      await screen.findByText("Calcul impossible : 5 notes manquantes. Aucun résultat n'a été enregistré."),
    ).toBeInTheDocument();
    expect(screen.getByText("CPT1404 – Matière CPT1404 (5 copies sans note d'examen).")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Corriger' })).toHaveAttribute(
      'href',
      `/sessions/${SESSION}/epreuves/${id(102)}/notes`,
    );
    expect(sent(calls, 'POST', `/sessions/${SESSION}/calculer`)).toEqual([{ version: 4 }]);
  });

  it('shows the last run; an undefined rule (RG-12) is reported without blocking', async () => {
    const anomalie = {
      code: 'REGLE_NON_DEFINIE',
      bloquante: false,
      inscriptionId: null,
      matricule: null,
      nomsPrenoms: null,
      matiereId: null,
      codeMatiere: null,
      nombre: null,
      detail: 'RG-12',
    };
    render(session('CALCULEE'), suivi('CALCULEE', { calcul: execution([anomalie]) as SuiviSession['calcul'] }));
    expect(
      await screen.findByText('Capitalisation et passage : règle en attente de la décision de la faculté.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Par M. Ndongo · règles version 2 · empreinte a1b2c3d4e5f6')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Recalculer les résultats' })).toBeEnabled();
  });

  it('calculation disabled with its reason before the lifting of anonymity', async () => {
    render(session('SAISIE'), suivi('SAISIE'));
    expect(await screen.findByRole('button', { name: 'Calculer les résultats' })).toBeDisabled();
    expect(
      screen.getByLabelText(
        "Le calcul se lance quand l'anonymat de toutes les épreuves est levé (écran « Contrôle et levée d'anonymat »).",
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Non levé')).toHaveLength(2);
  });

  it('without the rights, the state actions and the calculation are hidden', async () => {
    render(session('ANONYMAT_LEVE'), suivi('ANONYMAT_LEVE'), { 'F-01': ['L'], 'F-28': ['L'] });
    await screen.findByRole('heading', { name: 'Complétude' });
    expect(screen.queryByRole('button', { name: 'Calculer les résultats' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publier' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Verrouiller' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rouvrir' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Demander la réouverture' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Délibérer' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Demander la publication' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Refuser la publication' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Éditer le PV provisoire' })).not.toBeInTheDocument();
  });

  it('state actions outside their state: shown disabled with their reason (RG-10 for the provisional report)', async () => {
    const calls = render(session('CALCULEE'), suivi('CALCULEE'), RE, { [APERCU]: apercu(null) });
    const pv = await screen.findByRole('button', { name: 'Éditer le PV provisoire' });
    expect(pv).toBeDisabled();
    expect(await raison(pv)).toBe(
      'Pas de délibération en session normale : les résultats se publient après le calcul.',
    );
    fireEvent.mouseLeave(pv.parentElement!);
    const verrouiller = screen.getByRole('button', { name: 'Verrouiller' });
    expect(verrouiller).toBeDisabled();
    await attendreRaison(verrouiller, "Possible seulement dans l'état « Publiée » (état actuel : « Calculée »).");
    fireEvent.mouseLeave(verrouiller.parentElement!);
    // F-78 E (head of examinations) asks for the reopening; reopening and refusing are at the approving right.
    const rouvrir = screen.getByRole('button', { name: 'Demander la réouverture' });
    expect(rouvrir).toBeDisabled();
    await attendreRaison(rouvrir, "Possible seulement dans l'état « Verrouillée » (état actuel : « Calculée »).");
    expect(screen.queryByRole('button', { name: 'Rouvrir' })).not.toBeInTheDocument();
    // No reopening preview is read outside the locked state.
    expect(sent(calls, 'GET', '/reouverture/apercu')).toEqual([]);
    // F-40 E (head of examinations) asks for the publication; publishing and refusing are at the approving right.
    expect(screen.getByRole('button', { name: 'Demander la publication' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Publier' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Refuser la publication' })).not.toBeInTheDocument();
    // F-34 E is not held: no closing of the deliberation.
    expect(screen.queryByRole('button', { name: 'Délibérer' })).not.toBeInTheDocument();
  });

  it('request for publication (F-40 E): withheld results per motif, motif, then POST with the version', async () => {
    const calls = render(session('CALCULEE'), suivi('CALCULEE'), RE, {
      [APERCU]: apercu(null),
      [`POST /sessions/${SESSION}/publication/demande`]: apercu(DEMANDE),
    });
    const dialog = await ouvrir('Demander la publication', 'Demander la publication ?');
    expect(within(dialog).getByText(/La session ne change pas d'état/)).toBeInTheDocument();
    expect(
      within(dialog).getByText('5 auront leurs résultats retenus pour défaut de paiement ou moratoire non régularisé.'),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('Droits non soldés : 3 ; moratoire non régularisé : 2.')).toBeInTheDocument();
    const confirmer = within(dialog).getByRole('button', { name: 'Demander la publication' });
    expect(confirmer).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText(/Motif/), { target: { value: 'Calcul vérifié, PV contrôlés' } });
    fireEvent.click(confirmer);
    await waitFor(() =>
      expect(sent(calls, 'POST', `/sessions/${SESSION}/publication/demande`)).toEqual([
        { motif: 'Calcul vérifié, PV contrôlés', version: 4 },
      ]),
    );
  });

  it('last refusal of the dean (6.36-a): date, author and motif on the page and in the new request', async () => {
    const refus = {
      ...DEMANDE,
      statut: 'REFUSEE',
      decisionParId: id(72),
      decisionParNom: 'ESSOMBA Marie',
      decisionLe: '2027-01-22T10:00:00.000Z',
      motifDecision: 'Retenues à revoir',
    };
    render(session('CALCULEE'), suivi('CALCULEE'), RE, { [APERCU]: { ...apercu(null), dernierRefus: refus } });
    expect(await screen.findByText('Dernière demande de publication refusée')).toBeInTheDocument();
    expect(screen.getByText(/par ESSOMBA Marie\. Motif : Retenues à revoir/)).toBeInTheDocument();
    const dialog = await ouvrir('Demander la publication', 'Demander la publication ?');
    expect(within(dialog).getByText(/par ESSOMBA Marie\. Motif : Retenues à revoir/)).toBeInTheDocument();
  });

  it('request for publication disabled while a request is pending, with its date', async () => {
    render(session('CALCULEE'), suivi('CALCULEE'), RE, { [APERCU]: apercu(DEMANDE) });
    await screen.findByRole('button', { name: 'Demander la publication' });
    await waitFor(() => expect(boutonCourant('Demander la publication')).toBeDisabled());
    expect(await raison(boutonCourant('Demander la publication'))).toBe(
      'Une demande de publication est en attente depuis le 21/01/2027 : le responsable de la faculté doit la publier ou la refuser.',
    );
  });

  it('publication (F-40 V): the confirmation shows the request and the withheld results, then POST with the version', async () => {
    const calls = render(session('CALCULEE'), suivi('CALCULEE'), RF, {
      [APERCU]: apercu(DEMANDE),
      [`POST /sessions/${SESSION}/publier`]: session('PUBLIEE'),
    });
    await screen.findByRole('button', { name: 'Publier' });
    await waitFor(() => expect(boutonCourant('Publier')).toBeEnabled());
    // The dean does not ask for the publication (F-40 E).
    expect(screen.queryByRole('button', { name: 'Demander la publication' })).not.toBeInTheDocument();
    const dialog = await ouvrir('Publier', 'Publier les résultats ?');
    expect(within(dialog).getByText(/Les étudiants qui n'ont pas payé ce qui est exigé/)).toBeInTheDocument();
    expect(within(dialog).getByText('Demande du responsable des examens')).toBeInTheDocument();
    expect(within(dialog).getByText(/^Déposée le 21\/01\/2027 .* par NDONGO Paul\.$/)).toBeInTheDocument();
    expect(within(dialog).getByText('Motif : Calcul vérifié, PV contrôlés')).toBeInTheDocument();
    expect(
      within(dialog).getByText('5 auront leurs résultats retenus pour défaut de paiement ou moratoire non régularisé.'),
    ).toBeInTheDocument();
    const confirmer = within(dialog).getByRole('button', { name: 'Publier les résultats' });
    expect(confirmer).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText(/Motif/), { target: { value: 'Résultats du semestre 1' } });
    expect(confirmer).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText(/PUBLIER/), { target: { value: 'publier' } });
    fireEvent.click(confirmer);
    await waitFor(() =>
      expect(sent(calls, 'POST', `/sessions/${SESSION}/publier`)).toEqual([
        { motif: 'Résultats du semestre 1', version: 4 },
      ]),
    );
  });

  it('publication and refusal disabled without a pending request', async () => {
    const calls = render(session('CALCULEE'), suivi('CALCULEE'), RF, { [APERCU]: apercu(null) });
    const publier = await screen.findByRole('button', { name: 'Publier' });
    await waitFor(() => expect(sent(calls, 'GET', '/publication/apercu')).toHaveLength(1));
    expect(boutonCourant('Publier')).toBeDisabled();
    expect(await raison(publier)).toBe(
      "Aucune demande de publication n'est en attente : le responsable des examens doit d'abord demander la publication.",
    );
    expect(screen.getByRole('button', { name: 'Refuser la publication' })).toBeDisabled();
  });

  it('refusal of the request (F-40 V): the request is shown, motif required, POST without changing the session', async () => {
    const calls = render(session('CALCULEE'), suivi('CALCULEE'), RF, {
      [APERCU]: apercu(DEMANDE),
      [`POST /sessions/${SESSION}/publication/refus`]: apercu(null),
    });
    await screen.findByRole('button', { name: 'Refuser la publication' });
    await waitFor(() => expect(boutonCourant('Refuser la publication')).toBeEnabled());
    const dialog = await ouvrir('Refuser la publication', 'Refuser la demande de publication ?');
    expect(within(dialog).getByText(/La session ne change pas d'état et rien n'est publié/)).toBeInTheDocument();
    expect(within(dialog).getByText('Motif : Calcul vérifié, PV contrôlés')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Motif/), { target: { value: 'Deux PV restent à corriger' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Refuser la demande' }));
    await waitFor(() =>
      expect(sent(calls, 'POST', `/sessions/${SESSION}/publication/refus`)).toEqual([
        { motif: 'Deux PV restent à corriger' },
      ]),
    );
  });

  it('publication disabled with its reason before the calculation', async () => {
    const calls = render(session('ANONYMAT_LEVE'), suivi('ANONYMAT_LEVE'), RF);
    const publier = await screen.findByRole('button', { name: 'Publier' });
    expect(publier).toBeDisabled();
    expect(await raison(publier)).toBe(
      "Possible seulement dans l'état « Calculée » (état actuel : « Anonymat levé »).",
    );
    // No preview is read outside the publication states.
    expect(sent(calls, 'GET', '/publication/apercu')).toEqual([]);
  });

  it('locking (F-36 V): consequences, motif, then POST with the version', async () => {
    const calls = render(session('PUBLIEE'), suivi('PUBLIEE'), RE, {
      [`POST /sessions/${SESSION}/verrouiller`]: session('VERROUILLEE'),
    });
    const dialog = await ouvrir('Verrouiller', 'Verrouiller la session ?');
    expect(
      within(dialog).getByText(/Les acquis des étudiants \(matières et UE validées\) sont créés/),
    ).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Motif/), { target: { value: 'Délai des requêtes écoulé' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Verrouiller la session' }));
    await waitFor(() =>
      expect(sent(calls, 'POST', `/sessions/${SESSION}/verrouiller`)).toEqual([
        { motif: 'Délai des requêtes écoulé', version: 4 },
      ]),
    );
  });

  it('request for reopening (F-78 E): state reached, acquired courses cancelled, then POST with the version', async () => {
    const calls = render(session('VERROUILLEE'), suivi('VERROUILLEE'), RE, {
      [APERCU_REOUVERTURE]: apercuReouverture(null),
      [`POST /sessions/${SESSION}/reouverture/demande`]: apercuReouverture(DEMANDE),
    });
    expect(await screen.findByRole('button', { name: 'Verrouiller' })).toBeDisabled();
    // The head of examinations does not reopen himself (F-78 V).
    expect(screen.queryByRole('button', { name: 'Rouvrir' })).not.toBeInTheDocument();
    await waitFor(() => expect(boutonCourant('Demander la réouverture')).toBeEnabled());
    const dialog = await ouvrir('Demander la réouverture', 'Demander la réouverture ?');
    // 8.4-a: a normal session goes back to « Calculée », never to « Délibérée ».
    expect(within(dialog).getByText(/rouverte, elle reviendra à l'état « Calculée »/)).toBeInTheDocument();
    expect(within(dialog).getByText('149 acquis de la session (matières et UE) seront annulés.')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Motif/), { target: { value: 'Requête fondée sur MAE1406' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Demander la réouverture' }));
    await waitFor(() =>
      expect(sent(calls, 'POST', `/sessions/${SESSION}/reouverture/demande`)).toEqual([
        { motif: 'Requête fondée sur MAE1406', version: 4 },
      ]),
    );
  });

  it('request for reopening disabled while a request is pending, and in a closed year (8.5-a)', async () => {
    render(session('VERROUILLEE', { actionsPermises: [] }), suivi('VERROUILLEE'), RE, {
      [APERCU_REOUVERTURE]: { ...apercuReouverture(null), anneeCloturee: true },
    });
    await screen.findByRole('button', { name: 'Demander la réouverture' });
    await waitFor(() => expect(boutonCourant('Demander la réouverture')).toBeDisabled());
    expect(await raison(boutonCourant('Demander la réouverture'))).toBe(
      "L'année 2026-2027 est clôturée : ses sessions ne se rouvrent plus.",
    );
  });

  it('reopening (F-78 V): the dean sees the request, the state reached, then POST with the version', async () => {
    const calls = render(session('VERROUILLEE'), suivi('VERROUILLEE'), RF, {
      [APERCU_REOUVERTURE]: apercuReouverture(DEMANDE),
      [`POST /sessions/${SESSION}/rouvrir`]: session('CALCULEE'),
    });
    expect(screen.queryByRole('button', { name: 'Demander la réouverture' })).not.toBeInTheDocument();
    await screen.findByRole('button', { name: 'Rouvrir' });
    await waitFor(() => expect(boutonCourant('Rouvrir')).toBeEnabled());
    expect(boutonCourant('Refuser la réouverture')).toBeEnabled();
    const dialog = await ouvrir('Rouvrir', 'Rouvrir la session ?');
    expect(within(dialog).getByText(/la session revient à l'état « Calculée »/)).toBeInTheDocument();
    expect(within(dialog).getByText('Motif : Calcul vérifié, PV contrôlés')).toBeInTheDocument();
    const confirmer = within(dialog).getByRole('button', { name: 'Rouvrir la session' });
    expect(confirmer).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText(/Motif/), { target: { value: 'Requête fondée vérifiée' } });
    fireEvent.click(confirmer);
    await waitFor(() =>
      expect(sent(calls, 'POST', `/sessions/${SESSION}/rouvrir`)).toEqual([
        { motif: 'Requête fondée vérifiée', version: 4 },
      ]),
    );
  });

  it('reopening and its refusal (F-78 V): disabled without a pending request, refusal POST with the motif', async () => {
    render(session('VERROUILLEE'), suivi('VERROUILLEE'), RF, { [APERCU_REOUVERTURE]: apercuReouverture(null) });
    await screen.findByRole('button', { name: 'Rouvrir' });
    expect(await raison(boutonCourant('Rouvrir'))).toBe(
      "Aucune demande de réouverture n'est en attente : le responsable des examens doit d'abord la demander.",
    );
    expect(boutonCourant('Refuser la réouverture')).toBeDisabled();
  });

  it('refusal of a pending reopening request (F-78 V): motif, then POST', async () => {
    const calls = render(session('VERROUILLEE'), suivi('VERROUILLEE'), RF, {
      [APERCU_REOUVERTURE]: apercuReouverture(DEMANDE),
      [`POST /sessions/${SESSION}/reouverture/refus`]: apercuReouverture(null),
    });
    await screen.findByRole('button', { name: 'Refuser la réouverture' });
    await waitFor(() => expect(boutonCourant('Refuser la réouverture')).toBeEnabled());
    const dialog = await ouvrir('Refuser la réouverture', 'Refuser la demande de réouverture ?');
    fireEvent.change(within(dialog).getByLabelText(/Motif/), { target: { value: 'Pièce justificative absente' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Refuser la demande' }));
    await waitFor(() =>
      expect(sent(calls, 'POST', `/sessions/${SESSION}/reouverture/refus`)).toEqual([
        { motif: 'Pièce justificative absente' },
      ]),
    );
  });

  it('closing of the deliberation (F-34 E): a resit in provisional report, then POST with the version', async () => {
    const resit = session('PV_PROVISOIRE', { type: 'RATTRAPAGE', actionsPermises: ['SAISIR_DECISIONS', 'DELIBERER'] });
    const calls = render(resit, { ...suivi('PV_PROVISOIRE'), type: 'RATTRAPAGE' }, SJ, {
      [`POST /sessions/${SESSION}/deliberer`]: { ...resit, etat: 'DELIBEREE', actionsPermises: ['PUBLIER'] },
    });
    const dialog = await ouvrir('Délibérer', 'Clore la délibération ?');
    expect(within(dialog).getByText(/La séance du jury est close/)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Motif/), { target: { value: 'Séance du jury du 2 mars' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Clore la délibération' }));
    await waitFor(() =>
      expect(sent(calls, 'POST', `/sessions/${SESSION}/deliberer`)).toEqual([
        { motif: 'Séance du jury du 2 mars', version: 4 },
      ]),
    );
    // Without F-36 V nor F-40, the other state actions are hidden.
    expect(screen.queryByRole('button', { name: 'Verrouiller' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publier' })).not.toBeInTheDocument();
  });

  it('closing of the deliberation disabled for a normal session (RG-10)', async () => {
    render(session('CALCULEE'), suivi('CALCULEE'), SJ);
    const deliberer = await screen.findByRole('button', { name: 'Délibérer' });
    expect(deliberer).toBeDisabled();
    expect(await raison(deliberer)).toBe(
      'Pas de délibération en session normale : les résultats se publient après le calcul.',
    );
  });

  it('summary after the calculation, with the link to the results (É-14)', async () => {
    const synthese = [
      {
        matiereId: id(201),
        code: 'MAE1406',
        intitule: 'Macroéconomie',
        formation: 'Licence 1 · SEG',
        inscrits: 294,
        valides: 200,
        nonValides: 90,
        absents: 4,
        tauxReussite: '68.03',
      },
    ];
    render(session('CALCULEE'), suivi('CALCULEE', { calcul: execution() as SuiviSession['calcul'], synthese }));
    expect(
      await screen.findByText((_, el) => el?.tagName === 'P' && el.textContent === 'MAE1406 – Macroéconomie'),
    ).toBeInTheDocument();
    expect(screen.getByText('Licence 1 · SEG')).toBeInTheDocument();
    expect(screen.getByText('68,0 %')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir les résultats' })).toHaveAttribute(
      'href',
      `/sessions/${SESSION}/resultats`,
    );
  });

  it('resit: admitted students, creation from the published normal session (F-32 V)', async () => {
    const rattrapage = { etudiants: 87, matieres: 14, parMatiere: [], sessionRattrapageId: null };
    const calls = render(session('PUBLIEE'), suivi('PUBLIEE', { rattrapage }), RE, {
      [`POST /sessions/${SESSION}/rattrapage`]: { ...session('OUVERTE'), id: id(11), type: 'RATTRAPAGE', frise: [] },
    });
    expect(await screen.findByText('87 étudiants, 14 matières')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Créer la session de rattrapage' }));
    expect(await screen.findByText(/avec une épreuve pour chacune des 14 matières/)).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Créer la session de rattrapage' }));
    await waitFor(() => expect(sent(calls, 'POST', `/sessions/${SESSION}/rattrapage`)).toEqual([{ version: 4 }]));
  });

  it('resit creation disabled before the publication of the normal session', async () => {
    render(session('CALCULEE'), suivi('CALCULEE'));
    expect(await screen.findByRole('button', { name: 'Créer la session de rattrapage' })).toBeDisabled();
    expect(
      screen.getByLabelText('La session de rattrapage se crée après la publication de la session normale.'),
    ).toBeInTheDocument();
  });
});
