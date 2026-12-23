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
  CALCULEE: ['CALCULER', 'PUBLIER'],
  PUBLIEE: ['CREER_RATTRAPAGE', 'VERROUILLER'],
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
};

const RF: Moi['droits'] = {
  'F-01': ['L'],
  'F-28': ['L'],
  'F-31': ['L'],
  'F-36': ['L'],
  'F-40': ['V', 'L'],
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

const sent = (calls: ReturnType<typeof mockApi>, method: string, path: string) =>
  calls.mock.calls
    .filter(([url, init]) => String(url).endsWith(path) && (init?.method ?? 'GET') === method)
    .map(([, init]) => (typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body));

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
    expect(screen.queryByRole('button', { name: 'Éditer le PV provisoire' })).not.toBeInTheDocument();
  });

  it('state actions not yet served: shown disabled with their reason (RG-10 for the provisional report)', async () => {
    render(session('CALCULEE'), suivi('CALCULEE'));
    const pv = await screen.findByRole('button', { name: 'Éditer le PV provisoire' });
    expect(pv).toBeDisabled();
    expect(await raison(pv)).toBe(
      'Pas de délibération en session normale : les résultats se publient après le calcul.',
    );
    fireEvent.mouseLeave(pv.parentElement!);
    expect(screen.getByRole('button', { name: 'Verrouiller' })).toBeDisabled();
    // F-40 E (head of examinations) does not publish: publication is served at the approving right (F-40 V).
    expect(screen.queryByRole('button', { name: 'Publier' })).not.toBeInTheDocument();
  });

  it('publication (F-40 V): sensitive confirmation with motif and typed word, then POST with the version', async () => {
    const calls = render(session('CALCULEE'), suivi('CALCULEE'), RF, {
      [`POST /sessions/${SESSION}/publier`]: session('PUBLIEE'),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Publier' }));
    const dialog = (await screen.findByRole('heading', { name: 'Publier les résultats ?' })).closest<HTMLElement>(
      '[role="dialog"]',
    )!;
    expect(within(dialog).getByText(/ont leurs résultats retenus/)).toBeInTheDocument();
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

  it('publication disabled with its reason before the calculation', async () => {
    render(session('ANONYMAT_LEVE'), suivi('ANONYMAT_LEVE'), RF);
    const publier = await screen.findByRole('button', { name: 'Publier' });
    expect(publier).toBeDisabled();
    expect(await raison(publier)).toBe("Possible seulement dans l'état « Calculée » (état actuel : « Anonymat levé »).");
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
