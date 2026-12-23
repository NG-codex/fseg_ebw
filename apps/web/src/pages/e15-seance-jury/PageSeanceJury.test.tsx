import type { DecisionJuryVue, Moi, ResultatsMatiere, ResultatsUe, Session, StatistiquesCredits } from '@fseg/contrats';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageSeanceJury } from './PageSeanceJury';

// Pages load several queries: leave them time on a busy machine.
configure({ asyncUtilTimeout: 20_000 });

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SR = id(10); // resit session, provisional report issued
const SN = id(11); // normal session, calculated
const F = id(2);
const M1 = id(201);
const ANNEE = {
  id: id(1),
  libelle: '2026-2027',
  dateDebut: '2026-10-01T00:00:00.000Z',
  dateFin: '2027-09-30T00:00:00.000Z',
  statut: 'OUVERTE',
};

const session = (sid: string, type: Session['type'], etat: Session['etat'], actionsPermises: string[]): Session => ({
  id: sid,
  anneeId: ANNEE.id,
  annee: '2026-2027',
  semestre: 1,
  type,
  etat,
  modeCalcul: 'PONDERE',
  version: 4,
  frise: [],
  historique: [],
  actionsPermises,
});
const SR2 = id(12); // semester-2 resit session, provisional report issued
const SESSIONS = [
  session(SR, 'RATTRAPAGE', 'PV_PROVISOIRE', ['SAISIR_DECISIONS', 'DELIBERER']),
  session(SN, 'NORMALE', 'CALCULEE', ['CALCULER', 'PUBLIER']),
];

const ligne = (noteCalculee: string, noteDeliberee: string | null): ResultatsMatiere['lignes'][number] => ({
  inscriptionId: id(501),
  matricule: '25EM0104B',
  nomsPrenoms: 'ATANGANA Brigitte',
  redoublant: false,
  formationId: F,
  matiereId: M1,
  typeLigne: 'COURANTE',
  dispensee: false,
  numeroAnonymat: null,
  noteTd: '11',
  noteTpe: null,
  noteExamen: '9.25',
  noteExamenDeliberee: null,
  noteCalculee,
  noteDeliberee,
  decision: noteDeliberee ? { id: id(700), dateJury: '2027-03-01T00:00:00.000Z', motif: 'Délibération' } : null,
  statut: noteDeliberee ? 'VALIDE' : 'NON_VALIDE',
  credits: '6',
  creditsAcquis: null,
  acquisition: null,
  cote: null,
  mention: null,
  mentionRattrapage: '(R)',
  retenue: false,
});

const resultats = (noteDeliberee: string | null): ResultatsMatiere => ({
  execution: {
    id: id(50),
    numero: 1,
    reference: 'CALC-S1R-001',
    date: '2027-02-20T14:00:00.000Z',
    auteur: 'M. Ndongo',
  },
  matieres: [
    {
      id: M1,
      code: 'ECO2401',
      intitule: 'Macroéconomie II',
      credits: '6',
      avecTd: true,
      ue: { id: id(300), code: 'ECO2400', intitule: 'Économie' },
      formation: { id: F, intitule: 'Licence 2 · SEG' },
    },
  ],
  lignes: [ligne('9.65', noteDeliberee)],
  statistiques: [
    {
      referenceId: M1,
      inscrits: 109,
      presents: 109,
      valides: 63,
      tauxReussite: '57.80',
      tranches: [
        {
          min: '8',
          max: '10',
          maxInclus: false,
          effectif: 14,
          pourcentage: '12.8',
          effectifCumule: 77,
          pourcentageCumule: '70.6',
        },
      ],
    },
  ],
});

const decision = (n: number, d: Partial<DecisionJuryVue> = {}): DecisionJuryVue => ({
  id: id(700 + n),
  type: 'COLLECTIVE',
  portee: 'NOTE_EXAMEN',
  referenceId: M1,
  borneInferieure: '9.00',
  borneSuperieure: '10.00',
  noteAttribuee: '10.00',
  creditsAttribues: null,
  motif: 'Délibération du jury de rattrapage',
  dateJury: '2027-03-01T00:00:00.000Z',
  ordre: n,
  statut: 'ACTIVE',
  reference: { code: 'ECO2401', intitule: 'Macroéconomie II' },
  auteur: 'Awono Marie',
  ...d,
});

// Semester summary of the formation (vue « semestre ») and its annual credit statistics (RG-28).
const semestre: ResultatsUe = {
  execution: null,
  formation: { id: F, intitule: 'Licence 2 · SEG' },
  regleNonDefinie: true,
  ues: [],
  lignes: [],
  statistiques: [],
};
const tranche = (min: string, max: string, effectif: number) => ({
  min,
  max,
  maxInclus: min === max,
  effectif,
  pourcentage: '50.00',
  effectifCumule: effectif,
  pourcentageCumule: '50.00',
});
const credits: StatistiquesCredits = {
  execution: null,
  formation: { id: F, intitule: 'L2 SEG' },
  statistique: {
    referenceId: F,
    inscrits: 2,
    presents: 2,
    valides: 1,
    tauxReussite: '50.00',
    tranches: [tranche('60', '60', 1), tranche('45', '50', 1)],
  },
};

async function choisirPortee(nom: string) {
  fireEvent.click(await screen.findByRole('textbox', { name: 'Portée' }));
  fireEvent.click(await screen.findByRole('option', { name: nom, hidden: true }));
}

const SJ: Moi['droits'] = {
  'F-29': ['L'],
  'F-30': ['L'],
  'F-33': ['L'],
  'F-34': ['E', 'L'],
  'F-76': ['L'],
};
const RF: Moi['droits'] = { 'F-28': ['L'], 'F-29': ['L'], 'F-30': ['L'], 'F-34': ['L'], 'F-76': ['L'] };

function render(droits: Moi['droits'], url: string, extra: Record<string, unknown> = {}) {
  const calls = mockApi({
    'GET /moi': testMoi({ 'F-01': ['L'], ...droits }),
    'GET /annees': [ANNEE],
    'GET /sessions': SESSIONS,
    [`GET /sessions/${SR}/resultats`]: resultats(null),
    [`GET /sessions/${SR}/decisions`]: [decision(1)],
    [`GET /sessions/${SN}/resultats`]: resultats(null),
    [`GET /sessions/${SN}/decisions`]: [],
    ...extra,
  });
  renderWithProviders(<PageSeanceJury />, {
    url,
    pattern: url.startsWith('/jury') ? '/jury' : '/sessions/:sessionId/jury',
  });
  return calls;
}

const appels = (calls: ReturnType<typeof mockApi>, method: string, path: string) =>
  calls.mock.calls
    .filter(
      ([url, init]) =>
        new URL(String(url), 'http://localhost').pathname.endsWith(path) && (init?.method ?? 'GET') === method,
    )
    .map(([, init]) => (typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body));

const aujourdhui = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

describe('É-15 Séance du jury', () => {
  it('ne propose que les sessions en délibération', async () => {
    render(SJ, '/jury');
    expect(await screen.findByText('1 session en délibération en 2026-2027.')).toBeInTheDocument();
    expect(screen.getByText('Choisissez une session en délibération')).toBeInTheDocument();
  }, 60_000);

  it('SJ (F-34 E) : PV, fiche de délibération, décisions déjà prises et formulaire', async () => {
    render(SJ, `/sessions/${SR}/jury?matiere=${M1}`);
    expect(await screen.findByText('ATANGANA')).toBeInTheDocument();
    const decisions = screen.getByRole('region', { name: 'Décisions déjà prises' });
    expect(await within(decisions).findByText(/ECO2401 - Macroéconomie II/)).toBeInTheDocument();
    expect(within(decisions).getByText('[9,00 ; 10,00[ → 10,00')).toBeInTheDocument();
    expect(within(decisions).getByText('Jury du 01/03/2027 · saisie par Awono Marie')).toBeInTheDocument();
    expect(within(decisions).getByText('Motif : Délibération du jury de rattrapage')).toBeInTheDocument();
    expect(screen.getByText(/Taux de réussite actuel : 57,8/)).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Remplir les bornes avec la tranche [8 ; 10[' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enregistrer la décision' })).toBeEnabled();
    // Pas de bouton « Délibérer » ici (É-13) ; pas de lien vers le suivi sans F-28.
    expect(screen.queryByRole('link', { name: /Suivi de la session/ })).toBeNull();
  }, 60_000);

  it('F-34 L sans E : lecture seule, sans formulaire ; lien vers le suivi avec F-28', async () => {
    render(RF, `/sessions/${SR}/jury?matiere=${M1}`);
    const decisions = await screen.findByRole('region', { name: 'Décisions déjà prises' });
    expect(await within(decisions).findByText('[9,00 ; 10,00[ → 10,00')).toBeInTheDocument();
    expect(screen.getByText(/Consultation seulement/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enregistrer la décision' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Remplir les bornes/ })).toBeNull();
    expect(await screen.findByRole('link', { name: /Suivi de la session/ })).toHaveAttribute('href', `/sessions/${SR}`);
  }, 60_000);

  it('session normale : pas de délibération, enregistrement désactivé', async () => {
    render(SJ, `/sessions/${SN}/jury?matiere=${M1}`);
    expect(
      await screen.findByText('Pas de délibération en session normale : ses résultats se publient après le calcul.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enregistrer la décision' })).toBeDisabled();
  }, 60_000);

  it('champs requis et bornes vérifiés par le schéma partagé, sans envoi', async () => {
    const calls = render(SJ, `/sessions/${SR}/jury?matiere=${M1}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Enregistrer la décision' }));
    expect(await screen.findAllByText('Renseignez ce champ de la décision du jury.')).toHaveLength(3);
    fireEvent.change(screen.getByLabelText(/Borne inférieure/), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText(/Borne supérieure/), { target: { value: '9,5' } });
    fireEvent.change(screen.getByLabelText(/Note attribuée/), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText(/Motif/), { target: { value: 'Délibération du jury de rattrapage' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la décision' }));
    expect(
      await screen.findByText('La borne inférieure doit être plus petite que la borne supérieure.'),
    ).toBeInTheDocument();
    expect(appels(calls, 'POST', '/decisions')).toHaveLength(0);
  }, 60_000);

  it('enregistre la décision (corps, version) puis relit le PV recalculé', async () => {
    let decide = false;
    const liste = () => [
      decision(1),
      ...(decide ? [decision(2, { borneInferieure: '8.00', motif: 'Bornes du jury de rattrapage' })] : []),
    ];
    const calls = render(SJ, `/sessions/${SR}/jury?matiere=${M1}`, {
      [`POST /sessions/${SR}/decisions`]: () => {
        decide = true;
        return liste();
      },
      [`GET /sessions/${SR}/decisions`]: liste,
      [`GET /sessions/${SR}/resultats`]: () => resultats(decide ? '10' : null),
    });
    // Un clic sur la tranche [8 ; 10[ de la fiche remplit les bornes.
    fireEvent.click(await screen.findByRole('button', { name: 'Remplir les bornes avec la tranche [8 ; 10[' }));
    expect(screen.getByLabelText(/Borne inférieure/)).toHaveValue('8');
    expect(screen.getByLabelText(/Borne supérieure/)).toHaveValue('10');
    fireEvent.change(screen.getByLabelText(/Note attribuée/), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText(/Motif/), { target: { value: 'Bornes du jury de rattrapage' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la décision' }));
    const dialogue = await screen.findByRole('dialog');
    expect(within(dialogue).getByText(/ECO2401 - Macroéconomie II/)).toBeInTheDocument();
    const lectures = appels(calls, 'GET', `/sessions/${SR}/resultats`).length;
    fireEvent.click(within(dialogue).getByRole('button', { name: 'Enregistrer et recalculer' }));

    await waitFor(() => expect(appels(calls, 'POST', '/decisions')).toHaveLength(1));
    expect(appels(calls, 'POST', '/decisions')[0]).toEqual({
      portee: 'NOTE_EXAMEN',
      referenceId: M1,
      borneInferieure: '8',
      borneSuperieure: '10',
      noteAttribuee: '10',
      dateJury: aujourdhui(),
      motif: 'Bornes du jury de rattrapage',
      version: 4,
    });
    // Le recalcul est relu : PV, session (version) et décisions.
    await waitFor(() => expect(appels(calls, 'GET', `/sessions/${SR}/resultats`).length).toBeGreaterThan(lectures));
    expect(await screen.findByText('[8,00 ; 10,00[ → 10,00')).toBeInTheDocument();
    // Formulaire vidé pour la décision suivante (portée et date gardées).
    expect(screen.getByLabelText(/Motif/)).toHaveValue('');
  }, 60_000);

  it('moyenne du semestre : la décision vise la formation des filtres, PV du semestre, sans fiche', async () => {
    const calls = render(SJ, `/sessions/${SR}/jury?matiere=${M1}`, {
      [`GET /sessions/${SR}/resultats/ue`]: semestre,
    });
    await screen.findByText('ATANGANA');
    await choisirPortee('Moyenne du semestre');
    const formulaire = screen.getByRole('region', { name: 'Nouvelle décision collective' });
    expect(await within(formulaire).findByText('Licence 2 · SEG')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Fiche de délibération/ })).toBeNull();
    fireEvent.change(screen.getByLabelText(/Borne inférieure/), { target: { value: '9,5' } });
    fireEvent.change(screen.getByLabelText(/Borne supérieure/), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText(/Note attribuée/), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText(/Motif/), { target: { value: 'Moyennes du semestre arrondies' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la décision' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Enregistrer et recalculer' }),
    );
    await waitFor(() => expect(appels(calls, 'POST', '/decisions')).toHaveLength(1));
    expect(appels(calls, 'POST', '/decisions')[0]).toMatchObject({
      portee: 'SEMESTRE',
      referenceId: F,
      borneInferieure: '9.5',
      noteAttribuee: '10',
    });
    expect(appels(calls, 'GET', '/resultats/credits')).toHaveLength(0);
  }, 60_000);

  it('crédits annuels (semestre 2) : statistiques des crédits de la formation, une tranche remplit les bornes', async () => {
    const calls = render(SJ, `/sessions/${SR2}/jury?matiere=${M1}`, {
      'GET /sessions': [
        ...SESSIONS,
        { ...session(SR2, 'RATTRAPAGE', 'PV_PROVISOIRE', ['SAISIR_DECISIONS', 'DELIBERER']), semestre: 2 },
      ],
      [`GET /sessions/${SR2}/resultats`]: resultats(null),
      [`GET /sessions/${SR2}/resultats/ue`]: semestre,
      [`GET /sessions/${SR2}/resultats/credits`]: credits,
      [`GET /sessions/${SR2}/decisions`]: [],
    });
    await screen.findByText('ATANGANA');
    await choisirPortee('Crédits annuels');
    expect(await screen.findByText('Statistiques annuelles des crédits - Licence 2 · SEG')).toBeInTheDocument();
    await waitFor(() =>
      expect(
        calls.mock.calls.some(([url]) => {
          const u = new URL(String(url), 'http://localhost');
          return u.pathname.endsWith('/resultats/credits') && u.searchParams.get('formation') === F;
        }),
      ).toBe(true),
    );
    expect(screen.getByText(/Taux de réussite actuel : 50/)).toBeInTheDocument();
    // [60 - 60] : borne supérieure exclue, donc [60 ; 61[.
    fireEvent.click(await screen.findByRole('button', { name: 'Remplir les bornes avec la tranche [60 ; 60]' }));
    expect(screen.getByLabelText(/Crédits maximum/)).toHaveValue('61');
    fireEvent.click(screen.getByRole('button', { name: 'Remplir les bornes avec la tranche [45 ; 50[' }));
    expect(screen.getByLabelText(/Crédits minimum/)).toHaveValue('45');
    expect(screen.getByLabelText(/Crédits maximum/)).toHaveValue('50');
    fireEvent.change(screen.getByLabelText(/Crédits attribués/), { target: { value: '60' } });
    fireEvent.change(screen.getByLabelText(/Motif/), { target: { value: '[45 - 50[ ramener à 60' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la décision' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Enregistrer et recalculer' }),
    );
    await waitFor(() => expect(appels(calls, 'POST', '/decisions')).toHaveLength(1));
    expect(appels(calls, 'POST', '/decisions')[0]).toMatchObject({
      portee: 'CREDITS_ANNUELS',
      referenceId: F,
      creditsInferieur: 45,
      creditsSuperieur: 50,
      creditsAttribues: 60,
    });
  }, 60_000);
});
