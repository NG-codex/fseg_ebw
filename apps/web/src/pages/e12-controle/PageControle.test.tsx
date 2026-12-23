import type { CoherenceEpreuve, CopieDetaillee, Epreuve, Session } from '@fseg/contrats';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi, type MockResponses } from '../../test/render';
import { blocageLeveeEpreuve, blocagesLevee, resumeSession, statutEpreuve } from './etatsEpreuve';
import { PageControle } from './PageControle';

const SESSION = '00000000-0000-4000-8000-0000000000a1';
const id = (n: number) => `00000000-0000-4000-8000-0000000000e${n}`;
const trace = (nom: string) => ({ le: '2027-01-18T10:00:00.000Z', par: nom });

const session: Session = {
  id: SESSION,
  anneeId: SESSION,
  annee: '2026-2027',
  semestre: 1,
  type: 'NORMALE',
  etat: 'SAISIE',
  version: 4,
  frise: [],
  historique: [],
  modeCalcul: 'PONDERE',
  actionsPermises: [],
};

const epreuve = (n: number, code: string, extra: Partial<Epreuve> = {}): Epreuve => ({
  id: id(n),
  sessionId: SESSION,
  codeMatiere: code,
  intitule: `Matière ${code}`,
  intituleEn: null,
  ue: 'UE1',
  semestre: 1,
  formations: ['L1 SEG'],
  inscrits: 302,
  compteurs: {
    copies: 302,
    notees: 294,
    absentes: 8,
    sansNote: 0,
    annulees: 0,
    nonRattachees: 0,
    sansAutorisation: 0,
    horsIntervalle: 0,
  },
  intervalles: [],
  enTetesTermines: trace('OPERATEUR'),
  notesTerminees: trace('OPERATEUR'),
  controlee: null,
  associationsPointees: { ...trace('M. Ndongo'), reference: null },
  notesPointees: { ...trace('M. Ndongo'), referenceFicheReport: 'FR-2027-014' },
  anonymatLeve: false,
  listesControle: { enTetes: null, notes: null },
  version: 3,
  ...extra,
});

const prete = epreuve(1, 'MAE1406');
const sansPointage = epreuve(2, 'CPT1404', { notesPointees: null });
const enSaisie = epreuve(3, 'MAT2405', {
  associationsPointees: null,
  notesPointees: null,
  compteurs: { ...prete.compteurs, sansNote: 5, notees: 289 },
});

const copie: CopieDetaillee = {
  id: id(9),
  numeroAnonymat: '0412',
  matriculeSaisi: '26EM0001A',
  rattachement: 'RATTACHEE',
  inscriptionId: id(8),
  matricule: '26EM0001A',
  noms: 'ABENA',
  prenoms: 'Jean',
  formation: 'L1 SEG',
  composeSansAutorisation: false,
  horsIntervalle: false,
  note: '12.5',
  absent: false,
  versionNote: 2,
  annulee: false,
  motifAnnulation: null,
  motifRattachement: null,
  saisiPar: 'OPERATEUR',
  saisiLe: '2027-01-15T10:00:00.000Z',
  version: 1,
};

/** Coherence of an épreuve (RG-58): by default every check passes and nothing is left to identify. */
const coherence = (e: Epreuve, extra: Partial<CoherenceEpreuve> = {}): CoherenceEpreuve => ({
  epreuveId: e.id,
  codeMatiere: e.codeMatiere,
  effectifs: { inscrits: 302, solvables: 302, presents: 302, copies: 302, enTetes: 302 },
  controles: [
    { code: 'SOLVABLES_INSCRITS', etat: 'CONFORME', ecart: 0 },
    { code: 'PRESENTS_SOLVABLES', etat: 'CONFORME', ecart: 0 },
    { code: 'COPIES_PRESENTS', etat: 'CONFORME', ecart: 0 },
    { code: 'EN_TETES_COPIES', etat: 'CONFORME', ecart: 0 },
  ],
  identification: { copiesNonRattachees: 0, enTetesRestants: 0, candidats: 0, resolution: 'AUCUNE' },
  ...extra,
});

type DroitsTest = Record<string, readonly ('E' | 'V' | 'L')[]>;
const RE: DroitsTest = { 'F-20': ['V'], 'F-24': ['L'], 'F-25': ['V'], 'F-26': ['E'], 'F-28': ['E'] };

function setup(epreuves: Epreuve[], overrides: MockResponses = {}, droits: DroitsTest = RE, query = '') {
  const fetchSpy = mockApi({
    'GET /moi': testMoi(Object.fromEntries(Object.entries(droits).map(([f, n]) => [f, [...n]]))),
    [`GET /sessions/${SESSION}`]: session,
    [`GET /sessions/${SESSION}/epreuves`]: epreuves,
    ...overrides,
  });
  renderWithProviders(<PageControle />, {
    url: `/sessions/${SESSION}/controle${query}`,
    pattern: '/sessions/:sessionId/controle',
  });
  return fetchSpy;
}

const posted = (spy: ReturnType<typeof mockApi>, suffix: string) =>
  spy.mock.calls
    .filter(([u, i]) => String(u).endsWith(suffix) && i?.method && i.method !== 'GET')
    .map(([, i]) => JSON.parse(String(i?.body ?? 'null')));

// Generous timeout: grid tests type, wait for the 800 ms autosave and re-render several times.
describe('É-12 Contrôle et levée d’anonymat', { timeout: 60_000 }, () => {
  it('lists the épreuves with their two checks and status (mockup V30)', async () => {
    setup([prete, sansPointage, enSaisie]);
    await screen.findByText('Épreuves prêtes : 1 sur 3 ; en attente de pointage : 2.');
    await waitFor(() => expect(screen.getByText('Matière MAE1406')).toBeInTheDocument());
    expect(
      screen.getByRole('heading', { name: "Contrôle et levée d'anonymat – Session normale S1" }),
    ).toBeInTheDocument();
    expect(screen.getByText('Épreuves prêtes : 1 sur 3 ; en attente de pointage : 2.')).toBeInTheDocument();
    expect(screen.getByText('Fiche FR-2027-014')).toBeInTheDocument();
    expect(screen.getByText('Prête')).toBeInTheDocument();
    expect(screen.getByText('Incomplet')).toBeInTheDocument();
    expect(screen.getByText('En saisie')).toBeInTheDocument();
    expect(screen.getAllByText('À pointer')).toHaveLength(1);
  });

  it('"Lever l’anonymat" is disabled with the list of épreuves not checked or without both checks (criteria 1 and 4)', async () => {
    setup([prete, sansPointage, enSaisie]);
    await screen.findByText('Matière MAE1406');
    expect(screen.getByText('3 épreuves ne sont pas contrôlées : MAE1406, CPT1404, MAT2405.')).toBeInTheDocument();
    expect(screen.getByText("2 épreuves n'ont pas leurs deux pointages : CPT1404, MAT2405.")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lever toutes les épreuves prêtes/ })).toBeDisabled();
  });

  it('lifts the anonymity with the session version after the sensitive confirmation', async () => {
    const controlees = [prete, sansPointage].map((e) => ({
      ...e,
      controlee: trace('M. Ndongo'),
      notesPointees: prete.notesPointees,
    }));
    const spy = setup(controlees, {
      [`GET /sessions/${SESSION}`]: { ...session, etat: 'CONTROLEE' },
      [`POST /sessions/${SESSION}/lever-anonymat`]: { session, epreuves: [] },
    });
    await screen.findByText('Matière MAE1406');
    fireEvent.click(screen.getByRole('button', { name: /Lever toutes les épreuves prêtes/ }));
    const modal = await screen.findByRole('dialog');
    expect(within(modal).getByText(/les notes seront rattachées aux étudiants/)).toBeInTheDocument();
    fireEvent.change(within(modal).getByLabelText(/Motif/), { target: { value: 'Délibération du semestre 1' } });
    fireEvent.change(within(modal).getByLabelText(/LEVER/), { target: { value: 'LEVER' } });
    fireEvent.click(within(modal).getByRole('button', { name: /Lever toutes les épreuves prêtes/ }));
    await waitFor(() =>
      expect(posted(spy, '/lever-anonymat')).toEqual([
        { motif: 'Délibération du semestre 1', version: 4, confirmation: 'LEVER' },
      ]),
    );
  });

  it('hides the lifting without F-26 and the detail without F-25 V (operators)', async () => {
    setup([prete], {}, { 'F-25': ['E'], 'F-24': ['E'] });
    await screen.findByText('Matière MAE1406');
    expect(screen.queryByRole('button', { name: /Lever toutes les épreuves prêtes/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Marquer contrôlées/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Matière MAE1406'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('marks the ready épreuves checked (POST /controler, one épreuve at a time)', async () => {
    const spy = setup([prete, sansPointage, enSaisie], {
      [`POST /sessions/${SESSION}/controler`]: { ...session, version: 5 },
    });
    await screen.findByText('Matière MAE1406');
    fireEvent.click(screen.getByRole('button', { name: /Marquer contrôlée l'épreuve prête \(1\)/ }));
    await waitFor(() => expect(posted(spy, '/controler')).toEqual([{ epreuveId: prete.id, version: 4 }]));
  });

  it('detail: "Marquer contrôlée" disabled with its reason while copies have no mark; marks pointed with the reference', async () => {
    const spy = setup(
      [enSaisie],
      {
        [`GET /epreuves/${enSaisie.id}/copies`]: [copie],
        [`POST /epreuves/${enSaisie.id}/pointage-notes`]: enSaisie,
      },
      RE,
      `?epreuve=${enSaisie.id}`,
    );
    const modal = await screen.findByRole('dialog');
    expect(within(modal).getByRole('button', { name: /Marquer contrôlée/ })).toBeDisabled();
    expect(within(modal).getByRole('button', { name: /Pointer les notes contre la fiche de report/ })).toBeDisabled();
    expect(await within(modal).findByText('0412')).toBeInTheDocument();
    expect(within(modal).getByText('12,50')).toBeInTheDocument();
    // Without the marks entry right (F-23 E), no correction from this screen: the épreuve is sent back to entry.
    expect(within(modal).queryByRole('button', { name: 'Corriger' })).not.toBeInTheDocument();
    expect(spy).toBeDefined();
  });

  it('detail: the marks are pointed against the report sheet reference (RG-31)', async () => {
    const pret = epreuve(4, 'FIN3402', { notesPointees: null });
    const spy = setup(
      [pret],
      {
        [`GET /epreuves/${pret.id}/copies`]: [copie],
        [`POST /epreuves/${pret.id}/pointage-notes`]: pret,
      },
      RE,
      `?epreuve=${pret.id}`,
    );
    const modal = await screen.findByRole('dialog');
    fireEvent.change(within(modal).getByLabelText(/Référence de la fiche de report/), {
      target: { value: 'FR-2027-021' },
    });
    fireEvent.click(within(modal).getByRole('button', { name: /Pointer les notes contre la fiche de report/ }));
    await waitFor(() =>
      expect(posted(spy, '/pointage-notes')).toEqual([{ referenceFicheReport: 'FR-2027-021', version: 3 }]),
    );
  });

  it('a correction proposes « Écart fiche de report n° … » and sends a new version (criteria 3 and 5)', async () => {
    const spy = setup(
      [prete],
      {
        [`GET /epreuves/${prete.id}/copies`]: [copie],
        [`PUT /copies/${copie.id}/note`]: {},
      },
      { ...RE, 'F-23': ['E'] },
      `?epreuve=${prete.id}&corriger=${copie.id}`,
    );
    const motif = await screen.findByLabelText(/Motif/);
    const modal = motif.closest<HTMLElement>('[role="dialog"]')!;
    expect(motif).toHaveValue('Écart fiche de report n° FR-2027-014');
    fireEvent.change(within(modal).getByLabelText(/Nouvelle note/), { target: { value: '13,5' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Enregistrer la correction' }));
    await waitFor(() =>
      expect(posted(spy, `/copies/${copie.id}/note`)).toEqual([
        { absent: false, note: '13.5', version: 2, motif: 'Écart fiche de report n° FR-2027-014' },
      ]),
    );
  });

  it('a checked épreuve is sent back to entry with a motif', async () => {
    const controlee = { ...prete, controlee: trace('M. Ndongo') };
    const spy = setup(
      [controlee],
      {
        [`GET /epreuves/${prete.id}/copies`]: [copie],
        [`POST /sessions/${SESSION}/renvoyer-saisie`]: session,
      },
      RE,
      `?epreuve=${prete.id}&renvoyer=1`,
    );
    const modal = await screen.findByRole('dialog');
    fireEvent.change(within(modal).getByLabelText(/Motif/), { target: { value: 'Écart sur la fiche de report' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Renvoyer en saisie' }));
    await waitFor(() =>
      expect(posted(spy, '/renvoyer-saisie')).toEqual([
        { epreuveId: prete.id, motif: 'Écart sur la fiche de report', version: 4 },
      ]),
    );
  });

  it('detail: lifts the anonymity of one checked matière (POST /epreuves/{id}/lever-anonymat) and shows the result', async () => {
    const controlee = { ...prete, controlee: trace('M. Ndongo') };
    const spy = setup(
      [controlee, enSaisie],
      {
        [`GET /epreuves/${prete.id}/copies`]: [copie],
        [`POST /epreuves/${prete.id}/lever-anonymat`]: {
          session,
          epreuves: [{ epreuveId: prete.id, code: 'MAE1406', rattachees: 300, nonRattachees: 2 }],
        },
      },
      RE,
      `?epreuve=${prete.id}`,
    );
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: "Lever l'anonymat de cette matière" }));
    const confirmation = (
      await screen.findByRole('heading', { name: "Lever l'anonymat de la matière MAE1406" })
    ).closest<HTMLElement>('[role="dialog"]')!;
    expect(within(confirmation).getByText(/les autres matières de la session restent anonymes/)).toBeInTheDocument();
    fireEvent.change(within(confirmation).getByLabelText(/Motif/), {
      target: { value: 'Délibération anticipée de la matière' },
    });
    fireEvent.change(within(confirmation).getByLabelText(/LEVER/), { target: { value: 'lever' } });
    fireEvent.click(within(confirmation).getByRole('button', { name: "Lever l'anonymat de cette matière" }));
    await waitFor(() =>
      expect(posted(spy, `/epreuves/${prete.id}/lever-anonymat`)).toEqual([
        { motif: 'Délibération anticipée de la matière', confirmation: 'LEVER', version: 3 },
      ]),
    );
    expect(
      await screen.findByText('Copies rattachées aux étudiants : 300 ; copies non rattachées : 2.'),
    ).toBeInTheDocument();
  });

  it('anonymity column: lifted, missing checks, or a "Lift" button that lifts the matière alone', async () => {
    const controlee = epreuve(1, 'MAE1406', { controlee: trace('M. Ndongo') });
    const levee = epreuve(4, 'ECO1401', { controlee: trace('M. Ndongo'), anonymatLeve: true });
    const spy = setup([controlee, sansPointage, levee], {
      [`POST /epreuves/${controlee.id}/lever-anonymat`]: {
        session,
        epreuves: [{ epreuveId: controlee.id, code: 'MAE1406', rattachees: 300, nonRattachees: 2 }],
      },
    });
    await screen.findByText('Matière MAE1406');
    expect(screen.getByText('Levé')).toBeInTheDocument();
    expect(screen.getByText('Manque : contrôle, pointage des notes')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lever' }));
    const confirmation = (
      await screen.findByRole('heading', { name: "Lever l'anonymat de la matière MAE1406" })
    ).closest<HTMLElement>('[role="dialog"]')!;
    fireEvent.change(within(confirmation).getByLabelText(/Motif/), {
      target: { value: 'Délibération anticipée de la matière' },
    });
    fireEvent.change(within(confirmation).getByLabelText(/LEVER/), { target: { value: 'LEVER' } });
    fireEvent.click(within(confirmation).getByRole('button', { name: "Lever l'anonymat de cette matière" }));
    await waitFor(() =>
      expect(posted(spy, `/epreuves/${controlee.id}/lever-anonymat`)).toEqual([
        { motif: 'Délibération anticipée de la matière', confirmation: 'LEVER', version: 3 },
      ]),
    );
  });

  it('a refused control (409 SAISIE_INCOMPLETE) lists each épreuve with its reasons', async () => {
    setup([prete], {
      [`POST /sessions/${SESSION}/controler`]: {
        __status: 409,
        code: 'SAISIE_INCOMPLETE',
        message: 'Le contrôle est impossible : des épreuves ne sont pas complètes.',
        params: {
          epreuves: [
            {
              epreuveId: prete.id,
              code: 'MAE1406',
              copies: 302,
              presents: 300,
              ecart: 2,
              motifs: ['ECART_PRESENTS_COPIES'],
            },
          ],
        },
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: /Marquer contrôlée l'épreuve prête/ }));
    expect(await screen.findByText('Le contrôle est impossible pour ces épreuves')).toBeInTheDocument();
    expect(
      screen.getByText(
        /Écart entre le nombre de présents et le nombre de copies \(copies 302, présents 300, écart 2\)/,
      ),
    ).toBeInTheDocument();
  });

  it('presents column: the gap with the copies is shown on the épreuve', async () => {
    setup([epreuve(1, 'MAE1406', { compteurs: { ...prete.compteurs, presents: 300, ecart: 2 } }), sansPointage]);
    await screen.findByText('Matière MAE1406');
    expect(screen.getByText('Écart +2')).toBeInTheDocument();
    expect(screen.getByText('Non saisi')).toBeInTheDocument();
  });

  it('a lifted épreuve offers a correction request instead of "Renvoyer en saisie"', async () => {
    const levee = epreuve(4, 'ECO1401', { controlee: trace('M. Ndongo'), anonymatLeve: true });
    setup([levee], { [`GET /epreuves/${levee.id}/copies`]: [copie] }, RE, `?epreuve=${levee.id}`);
    const modal = await screen.findByRole('dialog');
    expect(within(modal).queryByRole('button', { name: 'Renvoyer en saisie' })).not.toBeInTheDocument();
    fireEvent.click(within(modal).getByRole('button', { name: 'Demander une correction' }));
    expect(await screen.findByRole('radio', { name: 'Note d’examen' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'En-tête de copie' })).toBeInTheDocument();
  });

  it('detail: the lifting of a matière is disabled until it is checked with both checks done', async () => {
    setup([sansPointage], { [`GET /epreuves/${sansPointage.id}/copies`]: [copie] }, RE, `?epreuve=${sansPointage.id}`);
    const modal = await screen.findByRole('dialog');
    expect(within(modal).getByRole('button', { name: "Lever l'anonymat de cette matière" })).toBeDisabled();
  });

  it('gives the reason why the anonymity of one matière cannot be lifted', () => {
    const controlee = trace('M. Ndongo');
    expect(blocageLeveeEpreuve({ ...prete, anonymatLeve: true }, session)).toBe('dejaLevee');
    expect(blocageLeveeEpreuve({ ...prete, controlee }, { ...session, etat: 'OUVERTE' })).toBe('etat');
    expect(blocageLeveeEpreuve(prete, session)).toBe('nonControlee');
    expect(blocageLeveeEpreuve({ ...sansPointage, controlee }, session)).toBe('sansPointages');
    expect(blocageLeveeEpreuve({ ...prete, controlee }, session)).toBeNull();
    expect(blocageLeveeEpreuve({ ...prete, controlee }, { ...session, etat: 'CONTROLEE' })).toBeNull();
  });

  it('detail: no lifting of a matière without F-26 E', async () => {
    const controlee = { ...prete, controlee: trace('M. Ndongo') };
    setup(
      [controlee],
      { [`GET /epreuves/${prete.id}/copies`]: [copie] },
      { 'F-20': ['V'], 'F-25': ['V'], 'F-28': ['L'] },
      `?epreuve=${prete.id}`,
    );
    const modal = await screen.findByRole('dialog');
    expect(within(modal).queryByRole('button', { name: "Lever l'anonymat de cette matière" })).not.toBeInTheDocument();
  });

  it('flags in the table the épreuves whose numbers do not match (RG-58)', async () => {
    const spy = setup([prete, sansPointage, enSaisie], {
      [`GET /sessions/${SESSION}/coherence`]: [
        coherence(prete),
        coherence(sansPointage, {
          effectifs: { inscrits: 302, solvables: 300, presents: 301, copies: 302, enTetes: 300 },
          controles: [
            { code: 'SOLVABLES_INSCRITS', etat: 'CONFORME', ecart: 0 },
            { code: 'PRESENTS_SOLVABLES', etat: 'ALERTE', ecart: 1 },
            { code: 'COPIES_PRESENTS', etat: 'ALERTE', ecart: 1 },
            { code: 'EN_TETES_COPIES', etat: 'ALERTE', ecart: 2 },
          ],
          identification: { copiesNonRattachees: 2, enTetesRestants: 0, candidats: 2, resolution: 'ARBITRAGE' },
        }),
        coherence(enSaisie, {
          effectifs: { inscrits: 302, solvables: 302, presents: 302, copies: 302, enTetes: 301 },
          controles: [
            { code: 'SOLVABLES_INSCRITS', etat: 'CONFORME', ecart: 0 },
            { code: 'PRESENTS_SOLVABLES', etat: 'CONFORME', ecart: 0 },
            { code: 'COPIES_PRESENTS', etat: 'CONFORME', ecart: 0 },
            { code: 'EN_TETES_COPIES', etat: 'ALERTE', ecart: 1 },
          ],
          identification: { copiesNonRattachees: 1, enTetesRestants: 0, candidats: 1, resolution: 'PROPOSITION' },
        }),
      ],
    });
    const ligne = (code: string) => screen.getByText(`Matière ${code}`).closest('tr')!;
    await screen.findByText('Matière MAE1406');
    expect(await within(ligne('CPT1404')).findByText('Effectifs : 3 alertes')).toBeInTheDocument();
    expect(within(ligne('CPT1404')).getByText('Copie à trancher')).toBeInTheDocument();
    expect(within(ligne('MAT2405')).getByText('Effectifs : 1 alerte')).toBeInTheDocument();
    expect(within(ligne('MAT2405')).getByText('Étudiant proposé')).toBeInTheDocument();
    // A coherent épreuve carries no badge of the numbers.
    expect(within(ligne('MAE1406')).queryByText(/Effectifs/)).not.toBeInTheDocument();
    expect(within(ligne('MAE1406')).queryByText('Copie à trancher')).not.toBeInTheDocument();
    expect(spy).toBeDefined();
  });

  it('detail: the numbers of the épreuve, its alerts and the way to the headers, without any student name', async () => {
    const spy = setup(
      [enSaisie],
      {
        [`GET /epreuves/${enSaisie.id}/copies`]: [copie],
        [`GET /sessions/${SESSION}/coherence`]: [
          coherence(enSaisie, {
            effectifs: { inscrits: 302, solvables: 302, presents: 302, copies: 302, enTetes: 301 },
            controles: [
              { code: 'SOLVABLES_INSCRITS', etat: 'CONFORME', ecart: 0 },
              { code: 'PRESENTS_SOLVABLES', etat: 'CONFORME', ecart: 0 },
              { code: 'COPIES_PRESENTS', etat: 'CONFORME', ecart: 0 },
              { code: 'EN_TETES_COPIES', etat: 'ALERTE', ecart: 1 },
            ],
            identification: { copiesNonRattachees: 1, enTetesRestants: 0, candidats: 1, resolution: 'PROPOSITION' },
          }),
        ],
      },
      RE,
      `?epreuve=${enSaisie.id}`,
    );
    const modal = await screen.findByRole('dialog');
    const bloc = await within(modal).findByRole('region', { name: 'Cohérence des effectifs' });
    expect(within(bloc).getByText(/Une copie n'est rattachée à aucun étudiant/)).toBeInTheDocument();
    expect(
      within(bloc).getByText(
        "Un seul inscrit attendu n'a pas d'en-tête : la copie non rattachée est très probablement la sienne.",
      ),
    ).toBeInTheDocument();
    expect(within(bloc).getByRole('link', { name: 'Traiter dans les en-têtes de copies' })).toHaveAttribute(
      'href',
      `/sessions/${SESSION}/epreuves/${enSaisie.id}/anonymats`,
    );
    // This screen shows anonymity numbers and marks: the students without a header are never asked for here.
    expect(spy.mock.calls.some(([u]) => String(u).includes('/sans-en-tete'))).toBe(false);
  });

  it('detail: a coherent épreuve shows its numbers without the link to the headers', async () => {
    setup(
      [prete],
      {
        [`GET /epreuves/${prete.id}/copies`]: [copie],
        [`GET /sessions/${SESSION}/coherence`]: [coherence(prete)],
      },
      RE,
      `?epreuve=${prete.id}`,
    );
    const modal = await screen.findByRole('dialog');
    const bloc = await within(modal).findByRole('region', { name: 'Cohérence des effectifs' });
    expect(within(bloc).getAllByText('Conforme')).toHaveLength(4);
    expect(within(bloc).queryByRole('link')).not.toBeInTheDocument();
  });

  it('derives the status, counters and blockers of the épreuves', () => {
    expect(statutEpreuve(prete)).toBe('PRETE');
    expect(statutEpreuve(sansPointage)).toBe('INCOMPLET');
    expect(statutEpreuve(enSaisie)).toBe('EN_SAISIE');
    expect(statutEpreuve({ ...prete, controlee: trace('RE') })).toBe('CONTROLEE');
    expect(statutEpreuve({ ...sansPointage, controlee: trace('RE') })).toBe('INCOMPLET');
    expect(statutEpreuve({ ...prete, anonymatLeve: true })).toBe('LEVE');
    expect(resumeSession([prete, sansPointage, enSaisie])).toEqual({ total: 3, pretes: 1, enAttente: 2 });
    const levee = blocagesLevee([{ ...prete, controlee: trace('RE') }], { ...session, etat: 'CONTROLEE' });
    expect(levee).toEqual({ nonControlees: [], sansPointages: [], etat: false, aucune: false });
  });
});
