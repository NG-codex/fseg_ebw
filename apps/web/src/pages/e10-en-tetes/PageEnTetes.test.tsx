import type { CopieDetaillee, EnTeteSaisi, Epreuve, InscritEpreuve, Session } from '@fseg/contrats';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders, testMoi, type MockResponses } from '../../test/render';
import { effectifPlage, horsPlages } from './controlesEnTete';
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
  },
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

  it('"Terminer la saisie" waits for the number present, entered by PUT …/presents', async () => {
    const puts: unknown[] = [];
    setup({
      [`PUT /epreuves/${EPREUVE}/presents`]: (body: unknown) => {
        puts.push(body);
        return saisiAvec(189);
      },
    });
    expect(await screen.findByText('Copies 189 / présents : non saisi')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Terminer la saisie/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Saisir le nombre de présents' }));
    const modal = await screen.findByRole('dialog');
    fireEvent.change(within(modal).getByLabelText(/Nombre de présents/), { target: { value: '189' } });
    fireEvent.change(within(modal).getByLabelText('Référence de la feuille de présence'), {
      target: { value: 'PV 12' },
    });
    fireEvent.click(within(modal).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(puts).toEqual([{ nombre: 189, reference: 'PV 12', version: 5 }]));
  });

  it('a gap between copies and students present is shown in red and blocks the end of the entry', async () => {
    setup({ [`GET /sessions/${SESSION}/epreuves`]: [saisiAvec(190)] });
    expect(await screen.findByText('Copies 189 / présents 190 (écart -1)')).toBeInTheDocument();
    expect(screen.getByText('Écart -1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Terminer la saisie/ })).toBeDisabled();
  });

  it('matching numbers: the chip is green and "Terminer la saisie" is enabled', async () => {
    setup({ [`GET /sessions/${SESSION}/epreuves`]: [saisiAvec(189)] });
    expect(await screen.findByText('Copies 189 / présents 189')).toBeInTheDocument();
    expect(screen.getByText('Conforme')).toBeInTheDocument();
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
    fireEvent.click(await screen.findByRole('button', { name: 'Imprimer la feuille de présence' }));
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
    await screen.findByText('Copies 189 / présents : non saisi');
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
