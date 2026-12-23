import type {
  CoherenceEpreuve,
  CopieDetaillee,
  EnTeteSaisi,
  Epreuve,
  EtudiantSansEnTete,
  InscritEpreuve,
  Session,
} from '@fseg/contrats';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders, testMoi, type MockResponses } from '../../test/render';
import { anomaliesEpreuve, effectifPlage, horsPlages } from './controlesEnTete';
import { aTrancher, bilanEffectifs } from './effectifs';
import { PageEnTetes } from './PageEnTetes';

const SESSION = '00000000-0000-4000-8000-0000000000a1';
const EPREUVE = '00000000-0000-4000-8000-0000000000b1';
const COPIE = '00000000-0000-4000-8000-0000000000d1';

const session: Session = {
  id: SESSION,
  anneeId: SESSION,
  annee: '2026-2027',
  semestre: 2,
  type: 'NORMALE',
  etat: 'SAISIE',
  version: 2,
  frise: [],
  historique: [],
  modeCalcul: 'PONDERE',
  actionsPermises: [],
};

const epreuve: Epreuve = {
  id: EPREUVE,
  sessionId: SESSION,
  codeMatiere: 'POE1401',
  intitule: 'Analyse économique I',
  intituleEn: null,
  ue: 'APE1402',
  semestre: 2,
  formations: ['L1 SEG'],
  inscrits: 302,
  compteurs: {
    copies: 189,
    notees: 0,
    absentes: 0,
    sansNote: 189,
    annulees: 0,
    nonRattachees: 2,
    sansAutorisation: 4,
    horsIntervalle: 0,
    presents: 189,
    ecart: 0,
  },
  // RG-59: the number of signatures comes before any header.
  presents: { nombre: 189, reference: 'PV 12', saisiPar: 'OPERATEUR', saisiLe: '2027-01-15T10:00:00.000Z' },
  intervalles: [{ debut: '0401', fin: '0702', formationId: null, effectif: 302 }],
  enTetesTermines: null,
  notesTerminees: null,
  controlee: null,
  associationsPointees: null,
  notesPointees: null,
  anonymatLeve: false,
  listesControle: { enTetes: null, notes: null },
  version: 5,
};

const inscrit = (extra: Partial<InscritEpreuve> = {}): InscritEpreuve => ({
  matricule: '26EM0137A',
  noms: 'NGONO',
  prenoms: 'Marie',
  formation: 'L1 SEG',
  autorise: true,
  aDejaUneCopie: false,
  ...extra,
});

const enTete = (extra: Partial<EnTeteSaisi> = {}): EnTeteSaisi => ({
  id: COPIE,
  numeroAnonymat: '0589',
  matriculeSaisi: '26EM0137A',
  rattachement: 'RATTACHEE',
  etudiant: { noms: 'NGONO', prenoms: 'Marie', formation: 'L1 SEG' },
  composeSansAutorisation: false,
  horsIntervalle: false,
  ...extra,
});

const OSE = { 'F-20': ['E'], 'F-22': ['E'], 'F-25': ['E'] } as const;
type DroitsTest = Record<string, readonly ('E' | 'V' | 'L')[]>;

function setup(
  overrides: MockResponses = {},
  droits: DroitsTest = OSE,
  url = `/sessions/${SESSION}/epreuves/${EPREUVE}/anonymats`,
) {
  const posts: unknown[] = [];
  const fetchSpy = mockApi({
    'GET /moi': testMoi(Object.fromEntries(Object.entries(droits).map(([f, n]) => [f, [...n]]))),
    [`GET /sessions/${SESSION}`]: session,
    [`GET /sessions/${SESSION}/epreuves`]: [epreuve],
    [`GET /epreuves/${EPREUVE}/copies`]: [{ numeroAnonymat: '0588', aNote: false }],
    [`GET /epreuves/${EPREUVE}/inscrits`]: [inscrit()],
    [`POST /epreuves/${EPREUVE}/copies`]: (body: unknown) => {
      posts.push(body);
      return enTete();
    },
    ...overrides,
  });
  renderWithProviders(<PageEnTetes />, { url, pattern: '/sessions/:sessionId/epreuves/:epreuveId/anonymats' });
  return { posts, fetchSpy };
}

const entree = (el: HTMLElement) => fireEvent.keyDown(el, { key: 'Enter' });

// Generous timeout: grid tests type, wait for the 800 ms autosave and re-render several times.
describe('É-10 Saisie des en-têtes de copies', { timeout: 60_000 }, () => {
  it('number → Enter → matricule → Enter shows the student, Enter again saves (keyboard mode)', async () => {
    const { posts } = setup();
    const numero = await screen.findByLabelText("N° d'anonymat");
    expect(screen.getByText('Plage : 0401 à 0702')).toBeInTheDocument();
    expect(screen.getByText('En-têtes saisis : 189 sur 302 inscrits ; reste à saisir : 115.')).toBeInTheDocument();
    fireEvent.change(numero, { target: { value: '0589' } });
    entree(numero);
    const matricule = screen.getByLabelText('Matricule');
    await waitFor(() => expect(matricule).toHaveFocus());
    fireEvent.change(matricule, { target: { value: '26em0137a' } });
    entree(matricule);
    expect(await screen.findByText('NGONO Marie – L1 SEG')).toBeInTheDocument();
    expect(screen.getByText('Autorisé(e) à composer')).toBeInTheDocument();
    expect(posts).toHaveLength(0);
    entree(matricule);
    await waitFor(() => expect(posts).toEqual([{ numeroAnonymat: '0589', matricule: '26EM0137A' }]));
    expect(await screen.findByText('En-tête 0589 enregistré.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("N° d'anonymat")).toHaveValue(''));
  });

  it('a number already used is refused before saving (criterion 2)', async () => {
    const { posts } = setup();
    const numero = await screen.findByLabelText("N° d'anonymat");
    await waitFor(() => expect(screen.getByText('Plage : 0401 à 0702')).toBeInTheDocument());
    fireEvent.change(numero, { target: { value: '0588' } });
    await waitFor(() => {
      entree(numero);
      expect(screen.getByText('Refus : Le numéro 0588 est déjà attribué dans cette épreuve.')).toBeInTheDocument();
    });
    expect(posts).toHaveLength(0);
  });

  it('a student who already has a number is refused (RG-39)', async () => {
    const { posts } = setup({ [`GET /epreuves/${EPREUVE}/inscrits`]: [inscrit({ aDejaUneCopie: true })] });
    const numero = await screen.findByLabelText("N° d'anonymat");
    fireEvent.change(numero, { target: { value: '0590' } });
    entree(numero);
    const matricule = screen.getByLabelText('Matricule');
    fireEvent.change(matricule, { target: { value: '26EM0137A' } });
    entree(matricule);
    expect(await screen.findByText('A déjà un numéro pour cette épreuve')).toBeInTheDocument();
    entree(matricule);
    expect(await screen.findByText(/a déjà un numéro d'anonymat pour cette épreuve/)).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });

  it('an unauthorised student is saved and flagged (criterion 3)', async () => {
    setup({
      [`GET /epreuves/${EPREUVE}/inscrits`]: [inscrit({ autorise: false })],
      [`POST /epreuves/${EPREUVE}/copies`]: enTete({ numeroAnonymat: '0591', composeSansAutorisation: true }),
    });
    const numero = await screen.findByLabelText("N° d'anonymat");
    fireEvent.change(numero, { target: { value: '0591' } });
    entree(numero);
    const matricule = screen.getByLabelText('Matricule');
    fireEvent.change(matricule, { target: { value: '26EM0137A' } });
    entree(matricule);
    expect(await screen.findByText('Non autorisé(e) à composer')).toBeInTheDocument();
    entree(matricule);
    expect(
      await screen.findByText(/composé sans autorisation — résultats retenus jusqu'à régularisation/),
    ).toBeInTheDocument();
    // The operator's list shows the number and the flag, never the student (criterion 9).
    const derniers = screen.getByRole('region', { name: '5 derniers en-têtes saisis' });
    expect(within(derniers).getByText('0591')).toBeInTheDocument();
    expect(within(derniers).getByText('Non autorisé')).toBeInTheDocument();
    expect(within(derniers).queryByText(/NGONO|26EM0137A/)).not.toBeInTheDocument();
  });

  it('an unknown matricule is announced, then saved among the unlinked headers (criterion 7)', async () => {
    const { posts } = setup({
      [`GET /epreuves/${EPREUVE}/inscrits`]: [],
      [`POST /epreuves/${EPREUVE}/copies`]: (body: unknown) => {
        posts.push(body);
        return enTete({ numeroAnonymat: '0592', rattachement: 'MATRICULE_INCONNU', etudiant: null });
      },
    });
    const numero = await screen.findByLabelText("N° d'anonymat");
    fireEvent.change(numero, { target: { value: '0592' } });
    entree(numero);
    const matricule = screen.getByLabelText('Matricule');
    fireEvent.change(matricule, { target: { value: '26EM0731A' } });
    entree(matricule);
    expect(await screen.findByText('Aucun étudiant ne correspond au matricule 26EM0731A')).toBeInTheDocument();
    entree(matricule);
    expect(
      await screen.findByText(/Matricule 26EM0731A inconnu : en-tête 0592 placé dans les en-têtes non rattachés/),
    ).toBeInTheDocument();
  });

  it('the operator never receives the cumulative correspondence (criterion 1)', async () => {
    setup();
    await screen.findByLabelText("N° d'anonymat");
    expect(screen.queryByRole('table', { name: 'En-têtes saisis' })).not.toBeInTheDocument();
    // Counters only: the detail of the anomaly lists is reserved to the control right.
    expect(screen.getByText('En-têtes non rattachés (2)').closest('button')).toHaveAttribute('aria-disabled', 'true');
  });

  it('a separation refusal of the server is shown under the entry card (criterion 8)', async () => {
    const { posts } = setup({
      [`POST /epreuves/${EPREUVE}/copies`]: {
        __status: 403,
        code: 'SEPARATION_ANONYMAT',
        message: 'Vous avez saisi des notes de cette épreuve.',
      },
    });
    const numero = await screen.findByLabelText("N° d'anonymat");
    fireEvent.change(numero, { target: { value: '0589' } });
    entree(numero);
    const matricule = screen.getByLabelText('Matricule');
    fireEvent.change(matricule, { target: { value: '26EM0137A' } });
    entree(matricule);
    await screen.findByText('NGONO Marie – L1 SEG');
    entree(matricule);
    expect(await screen.findByText(/Vous avez saisi des notes de cette épreuve/)).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });

  it('out-of-state session: entry closed, actions disabled with the reason', async () => {
    setup({ [`GET /sessions/${SESSION}`]: { ...session, etat: 'CONTROLEE' } });
    expect(await screen.findAllByText(/La saisie des en-têtes n'est possible que/)).not.toHaveLength(0);
    expect(screen.getByLabelText('Matricule')).toBeDisabled();
    expect(screen.getByRole('button', { name: /Plage de numéros/ })).toBeDisabled();
  });

  it('"Pointer les associations" is disabled until the entry is finished; the list is printed by the control right', async () => {
    setup();
    await screen.findByText('Liste de contrôle');
    expect(screen.getByText('CONFIDENTIEL')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pointer les associations/ })).toBeDisabled();
    // LISTE_ANONYMATS also requires F-20 V (catalogue of the editions).
    expect(screen.queryByRole('button', { name: /Imprimer la liste de contrôle/ })).not.toBeInTheDocument();
  });

  it('"Pointer les associations" posts the check once the list is printed (RG-31)', async () => {
    const { fetchSpy } = setup({
      [`GET /sessions/${SESSION}/epreuves`]: [
        { ...epreuve, enTetesTermines: { le: '2027-01-18T10:00:00.000Z', par: 'OPERATEUR Test' } },
      ],
      [`POST /epreuves/${EPREUVE}/pointage-associations`]: epreuve,
    });
    await screen.findByText('Liste de contrôle');
    fireEvent.click(screen.getByRole('button', { name: /Pointer les associations/ }));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('checkbox'));
    fireEvent.click(within(modal).getByRole('button', { name: /Pointer les associations/ }));
    await waitFor(() =>
      expect(
        fetchSpy.mock.calls.some(([u, i]) => String(u).endsWith('/pointage-associations') && i?.method === 'POST'),
      ).toBe(true),
    );
  });

  it('range modal: 0401–0542 gives 142 copies and sends the range (criterion 5)', async () => {
    const puts: unknown[] = [];
    setup(
      {
        [`PUT /epreuves/${EPREUVE}/intervalle`]: (body: unknown) => {
          puts.push(body);
          return { ...epreuve, version: 6 };
        },
      },
      OSE,
      `/sessions/${SESSION}/epreuves/${EPREUVE}/anonymats?plage=1`,
    );
    const modal = await screen.findByRole('dialog');
    fireEvent.change(within(modal).getByLabelText(/Dernier numéro/), { target: { value: '0542' } });
    expect(within(modal).getByText('142 copies')).toBeInTheDocument();
    fireEvent.click(within(modal).getByRole('button', { name: 'Enregistrer la plage' }));
    await waitFor(() => expect(puts).toEqual([{ debut: '0401', fin: '0542', formationId: null, version: 5 }]));
  });

  it('control right (F-20 V): correspondence on demand, cancellation by motif, no entry card', async () => {
    const complete: CopieDetaillee = {
      id: COPIE,
      numeroAnonymat: '0587',
      matriculeSaisi: '26EM0112B',
      rattachement: 'RATTACHEE',
      inscriptionId: SESSION,
      matricule: '26EM0112B',
      noms: 'ABENA',
      prenoms: 'Jean',
      formation: 'L1 SEG',
      composeSansAutorisation: false,
      horsIntervalle: false,
      note: null,
      absent: false,
      versionNote: 0,
      annulee: false,
      motifAnnulation: null,
      motifRattachement: null,
      saisiPar: 'OPERATEUR Test',
      saisiLe: '2027-01-18T09:00:00.000Z',
      version: 1,
    };
    const annulations: unknown[] = [];
    setup(
      {
        [`GET /epreuves/${EPREUVE}/copies`]: [complete],
        [`POST /copies/${COPIE}/annuler`]: (body: unknown) => {
          annulations.push(body);
          return undefined;
        },
      },
      { 'F-20': ['V'], 'F-22': ['E'], 'F-25': ['V'] },
    );
    // Nothing is read before the request: each consultation of the correspondence is journaled.
    fireEvent.click(await screen.findByRole('button', { name: 'Afficher les associations' }));
    expect(await screen.findByText('ABENA')).toBeInTheDocument();
    expect(screen.queryByLabelText("N° d'anonymat")).not.toBeInTheDocument();
    expect(screen.getByText('En-têtes non rattachés (2)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pointer les associations/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    const modal = await screen.findByRole('dialog');
    fireEvent.change(within(modal).getByLabelText(/Motif/), {
      target: { value: 'Matricule mal recopié par l’opérateur' },
    });
    fireEvent.click(within(modal).getByRole('button', { name: "Annuler l'association" }));
    await waitFor(() => expect(annulations).toEqual([{ motif: 'Matricule mal recopié par l’opérateur', version: 1 }]));
  });

  it('counts the copies of a range and flags a number outside it', () => {
    expect(effectifPlage('0401', '0542')).toBe(142);
    expect(effectifPlage('0542', '0401')).toBeNull();
    expect(effectifPlage('', '0401')).toBeNull();
    const plages = [{ debut: '0401', fin: '0542', formationId: null, effectif: 142 }];
    expect(horsPlages('0400', plages)).toBe(true);
    expect(horsPlages('0457', plages)).toBe(false);
    expect(horsPlages('AN-1', plages)).toBe(false);
    expect(horsPlages('0400', [])).toBe(false);
  });
});

describe('É-10 Nombre de présents et feuille de présence (RG-56)', { timeout: 60_000 }, () => {
  const EDITION = '00000000-0000-4000-8000-0000000000f1';
  const saisiAvec = (presents: number) => ({
    ...epreuve,
    compteurs: { ...epreuve.compteurs, presents, ecart: epreuve.compteurs.copies - presents },
    presents: { nombre: presents, reference: 'PV 12', saisiPar: 'OPERATEUR', saisiLe: '2027-01-15T10:00:00.000Z' },
  });

  it('RG-59: headers and "Terminer la saisie" wait for the number of signatures', async () => {
    const sansPresents = {
      ...epreuve,
      compteurs: { ...epreuve.compteurs, presents: null, ecart: null },
      presents: null,
    };
    setup({ [`GET /sessions/${SESSION}/epreuves`]: [sansPresents] });
    expect(await screen.findByText('Copies 189 / émargés : non saisi')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Terminer la saisie/ })).toBeDisabled();
    expect(screen.getAllByText(/Saisissez d'abord le nombre d'émargés/).length).toBeGreaterThan(0);
  });

  it('a gap between copies and signatures is shown in red, as a warning: the entry can be finished', async () => {
    setup({ [`GET /sessions/${SESSION}/epreuves`]: [saisiAvec(190)] });
    expect(await screen.findByText('Copies 189 / émargés 190 (écart -1)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Terminer la saisie/ })).toBeEnabled();
  });

  it('matching numbers: the chip is green and "Terminer la saisie" is enabled', async () => {
    setup({ [`GET /sessions/${SESSION}/epreuves`]: [saisiAvec(189)] });
    expect(await screen.findByText('Copies 189 / émargés 189')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Terminer la saisie/ })).toBeEnabled();
  });

  it('prints the attendance sheet of the épreuve when the catalogue offers it', async () => {
    const commandes: unknown[] = [];
    const { fetchSpy } = setup(
      {
        'GET /editions/catalogue': [{ type: 'FEUILLE_PRESENCE', parametres: [] }],
        'POST /editions': (body: unknown) => {
          commandes.push(body);
          return { editionId: EDITION, tacheId: EDITION };
        },
        [`GET /editions/${EDITION}`]: { id: EDITION, fichierDisponible: true },
        [`GET /editions/${EDITION}/fichier`]: {},
      },
      { ...OSE, 'F-44': ['L'] },
    );
    URL.createObjectURL = vi.fn(() => 'blob:feuille');
    URL.revokeObjectURL = vi.fn();
    // The button waits for the catalogue of editions, read after the épreuve.
    fireEvent.click(await screen.findByRole('button', { name: 'Imprimer la feuille de présence' }, { timeout: 8000 }));
    await waitFor(() =>
      expect(commandes).toEqual([
        {
          type: 'FEUILLE_PRESENCE',
          parametres: { session: SESSION, epreuve: EPREUVE },
          format: 'pdf',
          langue: 'fr',
          definitive: false,
        },
      ]),
    );
    await waitFor(() =>
      expect(fetchSpy.mock.calls.map(([u]) => String(u))).toContain(`/api/v1/editions/${EDITION}/fichier`),
    );
  });

  it('without the catalogue entry, no attendance-sheet button', async () => {
    setup();
    await screen.findByText('Copies 189 / émargés 189');
    expect(screen.queryByRole('button', { name: 'Imprimer la feuille de présence' })).not.toBeInTheDocument();
  });

  it('once the entry is finished, a header is corrected by a request (RG-57)', async () => {
    const depots: unknown[] = [];
    setup({
      [`GET /sessions/${SESSION}/epreuves`]: [
        { ...saisiAvec(189), enTetesTermines: { le: '2027-01-15T10:00:00.000Z', par: 'OPERATEUR' } },
      ],
      'POST /demandes-correction': (body: unknown) => {
        depots.push(body);
        return { numero: 'DC-2027-0001' };
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Demander une correction' }));
    const modal = await screen.findByRole('dialog');
    fireEvent.change(within(modal).getByLabelText(/N° d’anonymat de la copie/), { target: { value: '0589' } });
    fireEvent.change(within(modal).getByLabelText('Matricule à rattacher'), { target: { value: '26em0137a' } });
    fireEvent.change(within(modal).getByLabelText(/Motif/), {
      target: { value: 'Matricule mal recopié sur la copie' },
    });
    fireEvent.click(within(modal).getByRole('button', { name: 'Déposer la demande' }));
    await waitFor(() =>
      expect(depots).toEqual([
        {
          objet: 'EN_TETE',
          epreuveId: EPREUVE,
          numeroAnonymat: '0589',
          matricule: '26EM0137A',
          motif: 'Matricule mal recopié sur la copie',
        },
      ]),
    );
  });
});

// ─────────────────────────── Coherence of the numbers (RG-58) ───────────────────────────

const CANDIDATE = '00000000-0000-4000-8000-0000000000c1';
const AUTRE_CANDIDATE = '00000000-0000-4000-8000-0000000000c2';
const OSE_LECTEUR = { ...OSE, 'F-28': ['L'] } as const;
const RE = { 'F-20': ['V'], 'F-22': ['E'], 'F-25': ['V'], 'F-28': ['E'] } as const;

/** 30 registered, 29 allowed, 30 present, 30 copies of which one has no student: one candidate left. */
const coherence = (extra: Partial<CoherenceEpreuve> = {}): CoherenceEpreuve => ({
  epreuveId: EPREUVE,
  codeMatiere: 'POE1401',
  effectifs: { inscrits: 30, solvables: 29, presents: 30, copies: 30, enTetes: 29 },
  controles: [
    { code: 'SOLVABLES_INSCRITS', etat: 'CONFORME', ecart: 0 },
    { code: 'PRESENTS_SOLVABLES', etat: 'ALERTE', ecart: 1 },
    { code: 'COPIES_PRESENTS', etat: 'CONFORME', ecart: 0 },
    { code: 'EN_TETES_COPIES', etat: 'ALERTE', ecart: 1 },
  ],
  identification: { copiesNonRattachees: 1, enTetesRestants: 0, candidats: 1, resolution: 'PROPOSITION' },
  ...extra,
});

const sansEnTete = (extra: Partial<EtudiantSansEnTete> = {}): EtudiantSansEnTete => ({
  inscriptionId: CANDIDATE,
  matricule: '26EM0204D',
  noms: 'BIKOE',
  prenoms: 'Carine',
  formation: 'L1 SEG',
  autorise: true,
  ...extra,
});

const nonRattachee: CopieDetaillee = {
  id: COPIE,
  numeroAnonymat: '0592',
  matriculeSaisi: '26EM0731A',
  rattachement: 'MATRICULE_INCONNU',
  inscriptionId: null,
  matricule: null,
  noms: null,
  prenoms: null,
  formation: null,
  composeSansAutorisation: false,
  horsIntervalle: false,
  note: null,
  absent: false,
  versionNote: 0,
  annulee: false,
  motifAnnulation: null,
  motifRattachement: null,
  saisiPar: 'OPERATEUR Test',
  saisiLe: '2027-01-18T09:00:00.000Z',
  version: 3,
};

/** Modal whose title is the given text: the modals carry no accessible name, and two may be open at once. */
const fenetre = async (titre: string) => {
  const titreFenetre = await screen.findByRole('heading', { name: titre, hidden: true });
  return titreFenetre.closest<HTMLElement>('[role="dialog"]')!;
};

const appels = (spy: ReturnType<typeof mockApi>, fin: string, methode = 'GET') =>
  spy.mock.calls.filter(
    ([u, i]) => new URL(String(u), 'http://x').pathname.endsWith(fin) && (i?.method ?? 'GET') === methode,
  );

describe('É-10 Cohérence des effectifs (RG-58)', { timeout: 60_000 }, () => {
  it('shows the five numbers, one alert per failed check and the proposed student (operator)', async () => {
    setup(
      {
        [`GET /epreuves/${EPREUVE}/coherence`]: coherence(),
        [`GET /epreuves/${EPREUVE}/sans-en-tete`]: [sansEnTete()],
      },
      OSE_LECTEUR,
    );
    const carte = await screen.findByRole('region', { name: 'Cohérence des effectifs' });
    const lignes = await within(carte).findAllByRole('row');
    expect(lignes.map((l) => within(l).getAllByRole('cell')[0]?.textContent)).toEqual(['30', '29', '30', '30', '29']);
    expect(within(lignes[0]!).getByRole('rowheader')).toHaveTextContent('Inscrits');
    expect(within(lignes[1]!).getByText('Conforme')).toBeInTheDocument();
    expect(within(lignes[2]!).getByText('Alerte')).toBeInTheDocument();
    expect(within(lignes[4]!).getByText('Alerte')).toBeInTheDocument();
    expect(within(carte).getByText('2 alertes')).toBeInTheDocument();
    expect(within(carte).getByText(/30 émargés pour 29 solvables : un émargé de trop/)).toBeInTheDocument();
    expect(within(carte).getByText(/Une copie n'est rattachée à aucun étudiant/)).toBeInTheDocument();
    // The only expected student without a header is named; the operator cannot link the copy.
    expect(
      await within(carte).findByText(
        'BIKOE Carine (26EM0204D, L1 SEG) est le seul inscrit attendu sans en-tête : la copie non rattachée est très probablement la sienne.',
      ),
    ).toBeInTheDocument();
    expect(within(carte).getByText(/Le responsable des examens vérifie, puis rattache la copie/)).toBeInTheDocument();
    expect(within(carte).queryByRole('button', { name: 'Rattacher la copie' })).not.toBeInTheDocument();
    // Same number on the list button as in the coherence (1 candidate), not the one derived from the counters.
    expect(screen.getByText('Étudiants sans en-tête (1)')).toBeInTheDocument();
  });

  it('without the number of students present, two checks wait and the operator enters it (RG-56)', async () => {
    const puts: unknown[] = [];
    setup(
      {
        [`GET /sessions/${SESSION}/epreuves`]: [
          { ...epreuve, compteurs: { ...epreuve.compteurs, presents: null, ecart: null }, presents: null },
        ],
        [`GET /epreuves/${EPREUVE}/coherence`]: coherence({
          effectifs: { inscrits: 30, solvables: 29, presents: null, copies: 12, enTetes: 12 },
          controles: [
            { code: 'SOLVABLES_INSCRITS', etat: 'CONFORME', ecart: 0 },
            { code: 'PRESENTS_SOLVABLES', etat: 'EN_ATTENTE', ecart: null },
            { code: 'COPIES_PRESENTS', etat: 'EN_ATTENTE', ecart: null },
            { code: 'EN_TETES_COPIES', etat: 'CONFORME', ecart: 0 },
          ],
          identification: { copiesNonRattachees: 0, enTetesRestants: null, candidats: 18, resolution: 'AUCUNE' },
        }),
        [`PUT /epreuves/${EPREUVE}/presents`]: (body: unknown) => {
          puts.push(body);
          return { ...epreuve, version: 6 };
        },
      },
      OSE_LECTEUR,
    );
    const carte = await screen.findByRole('region', { name: 'Cohérence des effectifs' });
    expect(await within(carte).findByText('Émargés à saisir')).toBeInTheDocument();
    expect(within(carte).getByText('à saisir')).toBeInTheDocument();
    expect(within(carte).getAllByText('En attente')).toHaveLength(2);
    expect(within(carte).getByText(/Le nombre d'émargés n'est pas encore saisi/)).toBeInTheDocument();
    fireEvent.click(within(carte).getByRole('button', { name: "Saisir le nombre d'émargés" }));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'Enregistrer le nombre' }));
    expect(await within(modal).findByText(/Saisissez le nombre d'émargés/)).toBeInTheDocument();
    expect(puts).toHaveLength(0);
    fireEvent.change(within(modal).getByRole('textbox', { name: "Nombre d'émargés" }), { target: { value: '30' } });
    fireEvent.change(within(modal).getByRole('textbox', { name: /Référence de la feuille de présence/ }), {
      target: { value: ' PV-12 ' },
    });
    fireEvent.click(within(modal).getByRole('button', { name: 'Enregistrer le nombre' }));
    await waitFor(() => expect(puts).toEqual([{ nombre: 30, reference: 'PV-12', version: 5 }]));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 8000 });
  });

  it('the number of students present already entered is shown with its author; closed entry: action disabled', async () => {
    setup(
      {
        [`GET /sessions/${SESSION}`]: { ...session, etat: 'CONTROLEE' },
        [`GET /sessions/${SESSION}/epreuves`]: [
          {
            ...epreuve,
            presents: {
              nombre: 30,
              reference: 'PV-12',
              saisiPar: 'OPERATEUR Test',
              saisiLe: '2027-01-18T10:00:00.000Z',
            },
          },
        ],
        [`GET /epreuves/${EPREUVE}/coherence`]: coherence(),
        [`GET /epreuves/${EPREUVE}/sans-en-tete`]: [sansEnTete()],
      },
      OSE_LECTEUR,
    );
    const carte = await screen.findByRole('region', { name: 'Cohérence des effectifs' });
    expect(
      within(carte).getByText('Émargés saisis le 18/01/2027 par OPERATEUR Test (référence : PV-12).'),
    ).toBeInTheDocument();
    expect(within(carte).getByRole('button', { name: "Modifier le nombre d'émargés" })).toBeDisabled();
  });

  it('validated header entry: the number of signatures can no longer be changed, action disabled (RG-59)', async () => {
    setup(
      {
        [`GET /sessions/${SESSION}/epreuves`]: [
          {
            ...epreuve,
            enTetesTermines: { le: '2027-01-18T10:00:00.000Z', par: 'OPERATEUR Test' },
            presents: { nombre: 30, reference: null, saisiPar: 'OPERATEUR Test', saisiLe: '2027-01-18T09:00:00.000Z' },
          },
        ],
        [`GET /epreuves/${EPREUVE}/coherence`]: coherence(),
        [`GET /epreuves/${EPREUVE}/sans-en-tete`]: [sansEnTete()],
      },
      OSE_LECTEUR,
    );
    const carte = await screen.findByRole('region', { name: 'Cohérence des effectifs' });
    expect(await within(carte).findByRole('button', { name: "Modifier le nombre d'émargés" })).toBeDisabled();
  });

  it('the list of the students without a header opens without reading the correspondence (control right)', async () => {
    const spy = setup(
      {
        [`GET /epreuves/${EPREUVE}/coherence`]: coherence({
          identification: { copiesNonRattachees: 0, enTetesRestants: 2, candidats: 2, resolution: 'AUCUNE' },
        }),
        [`GET /epreuves/${EPREUVE}/sans-en-tete`]: [
          sansEnTete(),
          sansEnTete({
            inscriptionId: AUTRE_CANDIDATE,
            matricule: '26EM0311K',
            noms: 'ESSOMBA',
            prenoms: 'Paul',
            autorise: false,
          }),
        ],
        [`GET /epreuves/${EPREUVE}/copies`]: [nonRattachee],
      },
      RE,
    ).fetchSpy;
    const carte = await screen.findByRole('region', { name: 'Cohérence des effectifs' });
    expect(
      await within(carte).findByText("D'après le nombre d'émargés, il reste 2 en-têtes à saisir."),
    ).toBeInTheDocument();
    fireEvent.click(await screen.findByText('Étudiants sans en-tête (2)'));
    const modal = await screen.findByRole('dialog');
    expect(await within(modal).findByText('BIKOE')).toBeInTheDocument();
    expect(within(modal).getByText('26EM0311K')).toBeInTheDocument();
    expect(within(modal).getByText('Autorisé(e) à composer')).toBeInTheDocument();
    expect(within(modal).getByText('Non autorisé(e) à composer')).toBeInTheDocument();
    // Identity only: no anonymity number column, and the correspondence is not asked for.
    expect(within(modal).queryByText('Anonymat')).not.toBeInTheDocument();
    expect(appels(spy, `/epreuves/${EPREUVE}/copies`)).toHaveLength(0);
  });

  it('control right: the proposed student is preselected and the copy is linked to that inscription', async () => {
    const rattachements: unknown[] = [];
    const spy = setup(
      {
        [`GET /epreuves/${EPREUVE}/coherence`]: coherence(),
        [`GET /epreuves/${EPREUVE}/sans-en-tete`]: [sansEnTete()],
        [`GET /epreuves/${EPREUVE}/copies`]: [nonRattachee],
        [`POST /copies/${COPIE}/rattacher`]: (body: unknown) => {
          rattachements.push(body);
          return { ...nonRattachee, rattachement: 'RATTACHEE', inscriptionId: CANDIDATE };
        },
      },
      RE,
    ).fetchSpy;
    const carte = await screen.findByRole('region', { name: 'Cohérence des effectifs' });
    expect(
      await within(carte).findByText(/BIKOE Carine \(26EM0204D, L1 SEG\) est le seul inscrit attendu/),
    ).toBeInTheDocument();
    expect(within(carte).queryByText(/Le responsable des examens vérifie/)).not.toBeInTheDocument();
    // Nothing of the correspondence is read before the examinations officer asks for the unlinked headers.
    expect(appels(spy, `/epreuves/${EPREUVE}/copies`)).toHaveLength(0);
    fireEvent.click(within(carte).getByRole('button', { name: 'Rattacher la copie' }));
    const liste = await screen.findByRole('dialog');
    expect(await within(liste).findByText('26EM0731A')).toBeInTheDocument();
    fireEvent.click(within(liste).getByRole('button', { name: 'Rattacher' }));
    const modal = await fenetre("Rattacher l'en-tête 0592");
    expect(within(modal).getByRole('textbox', { name: 'Étudiant' })).toHaveValue('BIKOE Carine · 26EM0204D · L1 SEG');
    expect(within(modal).getByText(/Proposé : c'est le seul inscrit attendu sans en-tête/)).toBeInTheDocument();
    expect(within(modal).queryByLabelText(/Matricule de l'étudiant/)).not.toBeInTheDocument();
    // The motif stays mandatory: a proposal is confirmed by the examinations officer, never applied alone.
    fireEvent.click(within(modal).getByRole('button', { name: 'Rattacher' }));
    expect(await within(modal).findByText('Le motif doit compter au moins 10 caractères.')).toBeInTheDocument();
    expect(rattachements).toHaveLength(0);
    fireEvent.change(within(modal).getByLabelText(/Motif/), {
      target: { value: 'Seul inscrit sans en-tête, vérifié sur la feuille de présence' },
    });
    fireEvent.click(within(modal).getByRole('button', { name: 'Rattacher' }));
    await waitFor(() =>
      expect(rattachements).toEqual([
        {
          inscriptionId: CANDIDATE,
          motif: 'Seul inscrit sans en-tête, vérifié sur la feuille de présence',
          version: 3,
        },
      ]),
    );
    // The inscription comes from the proposal: the students of the semester are not searched.
    expect(appels(spy, '/autorisations')).toHaveLength(0);
  });

  it('control right: several copies or candidates, nobody is proposed and the officer chooses', async () => {
    const rattachements: unknown[] = [];
    setup(
      {
        [`GET /epreuves/${EPREUVE}/coherence`]: coherence({
          effectifs: { inscrits: 30, solvables: 29, presents: 30, copies: 30, enTetes: 28 },
          controles: [
            { code: 'SOLVABLES_INSCRITS', etat: 'CONFORME', ecart: 0 },
            { code: 'PRESENTS_SOLVABLES', etat: 'ALERTE', ecart: 1 },
            { code: 'COPIES_PRESENTS', etat: 'CONFORME', ecart: 0 },
            { code: 'EN_TETES_COPIES', etat: 'ALERTE', ecart: 2 },
          ],
          identification: { copiesNonRattachees: 2, enTetesRestants: 0, candidats: 2, resolution: 'ARBITRAGE' },
        }),
        [`GET /epreuves/${EPREUVE}/sans-en-tete`]: [
          sansEnTete(),
          sansEnTete({
            inscriptionId: AUTRE_CANDIDATE,
            matricule: '26EM0311K',
            noms: 'ESSOMBA',
            prenoms: 'Paul',
            autorise: false,
          }),
        ],
        [`GET /epreuves/${EPREUVE}/copies`]: [nonRattachee],
        [`POST /copies/${COPIE}/rattacher`]: (body: unknown) => {
          rattachements.push(body);
          return { ...nonRattachee, rattachement: 'RATTACHEE', inscriptionId: AUTRE_CANDIDATE };
        },
      },
      RE,
    );
    const carte = await screen.findByRole('region', { name: 'Cohérence des effectifs' });
    expect(await within(carte).findByText('À trancher par le responsable des examens')).toBeInTheDocument();
    expect(
      within(carte).getByText(/Copies sans étudiant : 2\. Inscrits attendus sans en-tête : 2\./),
    ).toBeInTheDocument();
    expect(within(carte).getByText(/2 copies ne sont rattachées à aucun étudiant/)).toBeInTheDocument();
    expect(within(carte).getByRole('button', { name: 'Voir les 2 étudiants sans en-tête' })).toBeInTheDocument();
    fireEvent.click(within(carte).getByRole('button', { name: 'Rattacher les 2 copies' }));
    const liste = await screen.findByRole('dialog');
    fireEvent.click(await within(liste).findByRole('button', { name: 'Rattacher' }));
    const modal = await fenetre("Rattacher l'en-tête 0592");
    const etudiant = within(modal).getByRole('textbox', { name: 'Étudiant' });
    expect(etudiant).toHaveValue('');
    expect(
      within(modal).getByText(/2 inscrits attendus n'ont pas d'en-tête : choisissez l'étudiant/),
    ).toBeInTheDocument();
    fireEvent.change(within(modal).getByLabelText(/Motif/), {
      target: { value: 'Nom lu sur la copie par le surveillant' },
    });
    // No student chosen: nothing is sent.
    fireEvent.click(within(modal).getByRole('button', { name: 'Rattacher' }));
    expect(await within(modal).findByText('Ce champ est obligatoire.')).toBeInTheDocument();
    expect(rattachements).toHaveLength(0);
    fireEvent.click(etudiant);
    fireEvent.click(
      await screen.findByRole('option', {
        name: 'ESSOMBA Paul · 26EM0311K · L1 SEG · Non autorisé(e) à composer',
        hidden: true,
      }),
    );
    fireEvent.click(within(modal).getByRole('button', { name: 'Rattacher' }));
    await waitFor(() =>
      expect(rattachements).toEqual([
        { inscriptionId: AUTRE_CANDIDATE, motif: 'Nom lu sur la copie par le surveillant', version: 3 },
      ]),
    );
  });

  it('control right: another student is still reachable by matricule (student not expected at the épreuve)', async () => {
    const rattachements: unknown[] = [];
    const HORS_LISTE = '00000000-0000-4000-8000-0000000000c9';
    const spy = setup(
      {
        [`GET /epreuves/${EPREUVE}/coherence`]: coherence(),
        [`GET /epreuves/${EPREUVE}/sans-en-tete`]: [sansEnTete()],
        [`GET /epreuves/${EPREUVE}/copies`]: [nonRattachee],
        'GET /autorisations': { elements: [{ inscriptionId: HORS_LISTE, matricule: '26EM0731B' }] },
        [`POST /copies/${COPIE}/rattacher`]: (body: unknown) => {
          rattachements.push(body);
          return { ...nonRattachee, rattachement: 'RATTACHEE', inscriptionId: HORS_LISTE };
        },
      },
      RE,
      `/sessions/${SESSION}/epreuves/${EPREUVE}/anonymats?anomalies=nonRattaches`,
    ).fetchSpy;
    const liste = await screen.findByRole('dialog');
    fireEvent.click(await within(liste).findByRole('button', { name: 'Rattacher' }));
    const modal = await fenetre("Rattacher l'en-tête 0592");
    const etudiant = within(modal).getByRole('textbox', { name: 'Étudiant' });
    await waitFor(() => expect(etudiant).toHaveValue('BIKOE Carine · 26EM0204D · L1 SEG'));
    fireEvent.click(etudiant);
    fireEvent.click(
      await screen.findByRole('option', { name: 'Un autre étudiant (saisir son matricule)', hidden: true }),
    );
    fireEvent.change(within(modal).getByLabelText(/Matricule de l'étudiant/), { target: { value: '26em0731b' } });
    fireEvent.change(within(modal).getByLabelText(/Motif/), {
      target: { value: 'Matricule mal recopié sur la copie' },
    });
    fireEvent.click(within(modal).getByRole('button', { name: 'Rattacher' }));
    await waitFor(() =>
      expect(rattachements).toEqual([
        { inscriptionId: HORS_LISTE, motif: 'Matricule mal recopié sur la copie', version: 3 },
      ]),
    );
    expect(appels(spy, '/autorisations')).toHaveLength(1);
  });

  it('the proposal names nobody when the list is refused (separation), and the card survives a failed load', async () => {
    setup(
      {
        [`GET /epreuves/${EPREUVE}/coherence`]: coherence({
          identification: { copiesNonRattachees: 0, enTetesRestants: 1, candidats: 1, resolution: 'PROPOSITION' },
        }),
        [`GET /epreuves/${EPREUVE}/sans-en-tete`]: {
          __status: 403,
          code: 'SEPARATION_ANONYMAT',
          message: 'Vous avez saisi des notes de cette épreuve.',
        },
      },
      OSE_LECTEUR,
    );
    const carte = await screen.findByRole('region', { name: 'Cohérence des effectifs' });
    expect(
      await within(carte).findByText(
        "Il reste un en-tête à saisir, et un seul inscrit attendu n'en a pas : c'est très probablement le sien.",
      ),
    ).toBeInTheDocument();
    expect(within(carte).queryByText(/BIKOE/)).not.toBeInTheDocument();
  });

  it('a failed load of the coherence is shown in the card with "Réessayer"', async () => {
    setup(
      {
        [`GET /epreuves/${EPREUVE}/coherence`]: {
          __status: 503,
          code: 'SERVICE_INDISPONIBLE',
          message: 'Service indisponible.',
        },
      },
      OSE_LECTEUR,
    );
    const carte = await screen.findByRole('region', { name: 'Cohérence des effectifs' });
    expect(await within(carte).findByText('Service indisponible.')).toBeInTheDocument();
    expect(within(carte).getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    // The entry itself is not blocked.
    expect(screen.getByLabelText("N° d'anonymat")).toBeEnabled();
  });

  it('without F-28 the card is not shown and the coherence is not asked for', async () => {
    const { fetchSpy } = setup();
    await screen.findByLabelText("N° d'anonymat");
    expect(screen.queryByRole('region', { name: 'Cohérence des effectifs' })).not.toBeInTheDocument();
    expect(appels(fetchSpy, '/coherence')).toHaveLength(0);
    expect(appels(fetchSpy, '/sans-en-tete')).toHaveLength(0);
  });

  it('derives the verdict of an épreuve and the number of students without a header', () => {
    expect(bilanEffectifs(coherence())).toEqual({ etat: 'ALERTE', alertes: 2 });
    const conforme = coherence({
      controles: coherence().controles.map((c) => ({ ...c, etat: 'CONFORME' as const, ecart: 0 })),
      identification: { copiesNonRattachees: 0, enTetesRestants: 0, candidats: 0, resolution: 'AUCUNE' },
    });
    expect(bilanEffectifs(conforme)).toEqual({ etat: 'CONFORME', alertes: 0 });
    const attente = coherence({
      controles: conforme.controles.map((c, i) => (i === 1 ? { ...c, etat: 'EN_ATTENTE' as const, ecart: null } : c)),
    });
    expect(bilanEffectifs(attente)).toEqual({ etat: 'EN_ATTENTE', alertes: 0 });
    expect(aTrancher(coherence())).toBe(false);
    const cas = (resolution: CoherenceEpreuve['identification']['resolution']) =>
      coherence({ identification: { ...coherence().identification, resolution } });
    expect(aTrancher(cas('ARBITRAGE'))).toBe(true);
    expect(aTrancher(cas('SANS_CANDIDAT'))).toBe(true);
    expect(aTrancher(cas('AUCUNE'))).toBe(false);
    // Without the coherence: registered minus linked headers; with it: the candidates counted by the server.
    expect(anomaliesEpreuve(epreuve)).toEqual({ sansEnTete: 115, sansAutorisation: 4, nonRattaches: 2 });
    expect(anomaliesEpreuve(epreuve, coherence()).sansEnTete).toBe(1);
  });
});
