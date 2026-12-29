import type { Moi } from '@fseg/contrats';
import { cleanup, configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageInscriptions } from '.';

configure({ asyncUtilTimeout: 10_000 });

/** The shared modal frame titles its dialog with a heading: find the dialog through it. */
const dialogue = async (name: string | RegExp) =>
  (await screen.findByRole('heading', { name })).closest<HTMLElement>('[role="dialog"]')!;

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const jour = (decalage: number) => new Date(Date.now() + decalage * 86_400_000).toISOString().slice(0, 10);
// Year started 30 days ago: today is a valid payment date (not before the start minus 60 days, not in the future).
const ANNEE = {
  id: id(1),
  libelle: '2026-2027',
  dateDebut: `${jour(-30)}T00:00:00.000Z`,
  dateFin: `${jour(330)}T00:00:00.000Z`,
  statut: 'OUVERTE',
};
const formation = (n: number, intitule: string) => ({ id: id(n), anneeId: id(1), intitule });
const L1 = formation(71, 'L1 SEG');
const L2 = formation(72, 'L2 SEG');
const I1 = id(10);
const I0 = id(11);
const etudiant = { etudiantId: id(20), matricule: '25EM0098A', noms: 'ABENA', prenoms: 'Jean' };

const paiement = (n: number, extra: Record<string, unknown> = {}) => ({
  id: id(500 + n),
  inscriptionId: I1,
  annee: '2026-2027',
  nature: 'DROITS_UNIVERSITAIRES',
  tranche: n,
  montant: 15000,
  numeroRecu: `REC-2026-0148${n}`,
  banque: 'Banque Test',
  datePaiement: '2026-10-08',
  codeQr: null,
  statut: 'VALIDE',
  annulationEnAttente: false,
  motifAnnulation: null,
  motifRefusAnnulation: null,
  motifDepassement: null,
  certifieLe: null,
  certifieParNom: null,
  creeLe: '2026-10-08T09:12:00.000Z',
  version: 1,
  ...extra,
});

const semestre = (seuil: number, resteAPayer: number) => ({
  autorise: resteAPayer === 0,
  seuil,
  resteAPayer,
  motifs: resteAPayer === 0 ? [] : ['DROITS'],
  parMoratoire: null,
});

/** First instalment paid by two old receipts, 15 000 + 10 000 (S1 reached, not S2), one receipt cancelled (E11). */
const situation = (extra: Record<string, unknown> = {}) => {
  const paiements = [
    paiement(1),
    paiement(2, { montant: 10000 }),
    paiement(3, {
      montant: 25000,
      numeroRecu: 'REC-2026-01319',
      banque: 'Autre Banque',
      statut: 'ANNULE',
      motifAnnulation: 'Reçu saisi en double',
      creeLe: '2026-10-01T09:00:00.000Z',
    }),
  ];
  return {
    inscriptionId: I1,
    ...etudiant,
    anneeId: id(1),
    annee: '2026-2027',
    formationId: L2.id,
    formation: 'L2 SEG',
    statut: 'PASSAGE_CONDITIONNEL',
    date: '2026-09-02T08:00:00.000Z',
    droits: { total: 50000, paye: 25000, solde: 25000, montantsRecu: [25000] },
    fraisAnnee: { statut: 'PAYES_PREINSCRIPTION', recu: null, montantRecu: null },
    autorisations: { semestre1: semestre(25000, 0), semestre2: semestre(50000, 25000) },
    historique: [
      {
        inscriptionId: I1,
        annee: '2026-2027',
        formation: 'L2 SEG',
        droitsDus: 50000,
        paye: 25000,
        solde: 25000,
        montantsRecu: [25000],
      },
    ],
    arrieres: 0,
    paiements,
    moratoires: [],
    retenues: [],
    ...extra,
  };
};

const SOLDES = { total: 50000, paye: 50000, solde: 0, montantsRecu: [] };

/** Critère 8: 25 000 FCFA owed on 2025-2026, nothing paid yet on 2026-2027. */
const situationArriere = () =>
  situation({
    droits: { total: 50000, paye: 0, solde: 50000, montantsRecu: [25000, 50000] },
    autorisations: { semestre1: semestre(25000, 25000), semestre2: semestre(50000, 50000) },
    historique: [
      {
        inscriptionId: I1,
        annee: '2026-2027',
        formation: 'L2 SEG',
        droitsDus: 50000,
        paye: 0,
        solde: 50000,
        montantsRecu: [25000, 50000],
      },
      {
        inscriptionId: I0,
        annee: '2025-2026',
        formation: 'L1 SEG',
        droitsDus: 50000,
        paye: 25000,
        solde: 25000,
        montantsRecu: [25000],
      },
    ],
    paiements: [paiement(1, { inscriptionId: I0, annee: '2025-2026', montant: 25000 })],
    arrieres: 25000,
  });

const liste = (droits: Record<string, 'E' | 'V' | 'L'>) =>
  Object.fromEntries(Object.entries(droits).map(([f, n]) => [f, n === 'L' ? ['L'] : [n, 'L']])) as Moi['droits'];

function render(
  droits: Record<string, 'E' | 'V' | 'L'>,
  extra: Record<string, unknown> = {},
  url = `/inscriptions/${I1}`,
) {
  const calls = mockApi({
    'GET /moi': testMoi(liste({ 'F-01': 'L', 'F-14': 'L', ...droits })),
    'GET /annees': [ANNEE],
    [`GET /inscriptions/${I1}`]: situation(),
    ...extra,
  });
  renderWithProviders(<PageInscriptions />, { url, pattern: '/inscriptions/:id?' });
  return calls;
}

const posts = (calls: ReturnType<typeof mockApi>, path: string) =>
  calls.mock.calls
    .filter(
      ([u, init]) => new URL(String(u), 'http://localhost').pathname === `/api/v1${path}` && init?.method === 'POST',
    )
    .map(([, init]) => (typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body));

describe('É-07 Inscriptions et paiements', { timeout: 60_000 }, () => {
  it('15 000 + 10 000: S1 yes, S2 no; a cancelled receipt stays visible with its motif; no delete button', async () => {
    render({ 'F-12': 'E', 'F-13': 'E' });
    expect(await screen.findByRole('heading', { name: 'ABENA Jean' })).toBeInTheDocument();
    expect(screen.getByText('Autorisé à composer (S1)').parentElement).toHaveTextContent('Oui');
    expect(screen.getByText('Autorisé à composer (S2)').parentElement).toHaveTextContent(/Non \(reste 25\s000\sFCFA\)/);
    expect(screen.getByText('Total payé').parentElement).toHaveTextContent(/25\s000\sFCFA/);
    const annule = screen.getByText('REC-2026-01319').closest('tr')!;
    expect(within(annule).getByText('Annulé')).toBeInTheDocument();
    expect(within(annule).getByText('Motif : Reçu saisi en double')).toBeInTheDocument();
    expect(screen.getByText('3 reçus enregistrés')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Supprimer/ })).not.toBeInTheDocument();

    fireEvent.click(annule);
    const dialog = await dialogue('Reçu n° REC-2026-01319');
    expect(within(dialog).queryByRole('button', { name: /Supprimer/ })).not.toBeInTheDocument();
    // Cancelling again is not possible: shown disabled, with its reason.
    expect(within(dialog).getByRole('button', { name: "Demander l'annulation" })).toBeDisabled();
    // Approving or refusing a cancellation needs F-13 V: hidden for this account.
    expect(within(dialog).queryByRole('button', { name: "Valider l'annulation" })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: "Refuser l'annulation" })).not.toBeInTheDocument();
  });

  it('hides the receipt and moratorium actions without F-12 E and F-61', async () => {
    render({});
    await screen.findByRole('heading', { name: 'ABENA Jean' });
    expect(screen.queryByRole('button', { name: /Enregistrer un reçu/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Moratoire/ })).not.toBeInTheDocument();
  });

  it('everything settled: no receipt button; medical fees still owed: the button stays, exact amount only', async () => {
    render({ 'F-12': 'E' }, { [`GET /inscriptions/${I1}`]: situation({ droits: SOLDES }) });
    await screen.findByRole('heading', { name: 'ABENA Jean' });
    expect(screen.queryByRole('button', { name: /Enregistrer un reçu/ })).not.toBeInTheDocument();
    cleanup();

    const calls = render(
      { 'F-12': 'E' },
      {
        [`GET /inscriptions/${I1}`]: situation({
          droits: SOLDES,
          fraisAnnee: { statut: 'NON_PAYES', recu: null, montantRecu: 3000 },
        }),
        [`POST /inscriptions/${I1}/paiements`]: situation({ droits: SOLDES }),
      },
    );
    fireEvent.click(await screen.findByRole('button', { name: /Enregistrer un reçu/ }));
    const dialog = await dialogue(/Enregistrer un reçu/);
    expect(within(dialog).getByRole('radio', { name: /3\s000\sFCFA/ })).toBeChecked();
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'N° de reçu' }), { target: { value: 'FM-1' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() =>
      expect(posts(calls, `/inscriptions/${I1}/paiements`)[0]).toMatchObject({
        nature: 'FRAIS_MEDICAUX',
        montant: 3000,
      }),
    );
  });

  it('nothing paid: first instalment or full amount, no free amount', async () => {
    const calls = render(
      { 'F-12': 'E' },
      {
        [`GET /inscriptions/${I1}`]: situation({
          droits: { total: 50000, paye: 0, solde: 50000, montantsRecu: [25000, 50000] },
          paiements: [],
        }),
        [`POST /inscriptions/${I1}/paiements`]: situation({ droits: SOLDES }),
      },
    );
    fireEvent.click((await screen.findAllByRole('button', { name: /Enregistrer un reçu/ }))[0]!);
    const dialog = await dialogue(/Enregistrer un reçu/);
    expect(within(dialog).getByRole('radio', { name: /1re tranche : 25\s000\sFCFA/ })).toBeChecked();
    fireEvent.click(within(dialog).getByRole('radio', { name: /Totalité : 50\s000\sFCFA/ }));
    expect(within(dialog).getByText('Droits universitaires, les deux tranches en une fois')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('textbox', { name: 'Banque' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Autre banque…', hidden: true }));
    fireEvent.change(await within(dialog).findByRole('textbox', { name: 'Nom de la banque' }), {
      target: { value: 'UBA' },
    });
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'N° de reçu' }), { target: { value: 'DU-1' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() =>
      expect(posts(calls, `/inscriptions/${I1}/paiements`)[0]).toMatchObject({ tranche: 1, montant: 50000 }),
    );
  });

  it('records a receipt; a duplicate receipt shows the full server message (DOUBLON)', async () => {
    const user = userEvent.setup();
    let essais = 0;
    const calls = render(
      { 'F-12': 'E', 'F-61': 'E' },
      {
        [`POST /inscriptions/${I1}/paiements`]: (body: { numeroRecu: string }) =>
          ++essais === 1
            ? {
                __status: 409,
                code: 'DOUBLON',
                message: 'Ce reçu a déjà été enregistré pour MBARGA Paul le 12/10/2026.',
              }
            : situation({
                paiements: [...situation().paiements, paiement(4, { montant: 25000, numeroRecu: body.numeroRecu })],
              }),
      },
    );
    await screen.findByRole('heading', { name: 'ABENA Jean' });
    expect(screen.getByRole('link', { name: /Moratoire/ })).toHaveAttribute(
      'href',
      `/inscriptions/moratoires?nouveau=${I1}`,
    );
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer un reçu/ }));
    const dialog = await dialogue(/Enregistrer un reçu/);
    await waitFor(() =>
      expect(within(dialog).getByRole('textbox', { name: 'Banque' })).toHaveValue('Banque Test (utilisée récemment)'),
    );
    expect(within(dialog).getByText('Droits universitaires, tranche 3 (3e tranche)')).toBeInTheDocument();
    expect(within(dialog).getByText('Après ce reçu : autorisé à composer au semestre 2')).toBeInTheDocument();

    // jsdom does not submit a form from Enter when its submit button sits outside it (form attribute): click instead.
    await user.type(within(dialog).getByRole('textbox', { name: 'N° de reçu' }), 'UBA-2026-04819');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(posts(calls, `/inscriptions/${I1}/paiements`)).toHaveLength(1));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Ce reçu a déjà été enregistré pour MBARGA Paul le 12/10/2026.',
    );
    expect(posts(calls, `/inscriptions/${I1}/paiements`)[0]).toEqual({
      nature: 'DROITS_UNIVERSITAIRES',
      tranche: 3,
      montant: 25000,
      datePaiement: jour(0),
      numeroRecu: 'UBA-2026-04819',
      banque: 'Banque Test',
    });

    // Correcting the number clears the message; saving again sends the corrected number.
    await user.type(within(dialog).getByRole('textbox', { name: 'N° de reçu' }), '0');
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(posts(calls, `/inscriptions/${I1}/paiements`)).toHaveLength(2));
    expect(posts(calls, `/inscriptions/${I1}/paiements`)[1]).toMatchObject({ numeroRecu: 'UBA-2026-048190' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows the arrears and credits a receipt to the earlier inscription (RG-42, critère 8)', async () => {
    const calls = render(
      { 'F-12': 'E' },
      {
        [`GET /inscriptions/${I1}`]: situationArriere(),
        [`POST /inscriptions/${I0}/paiements`]: situationArriere(),
      },
    );
    expect(await screen.findByText(/Arriéré de 25\s000\sFCFA sur les années précédentes/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Enregistrer un reçu/ })[0]!);
    const dialog = await dialogue(/Enregistrer un reçu/);
    await waitFor(() =>
      expect(within(dialog).getByRole('textbox', { name: 'Banque' })).toHaveValue('Banque Test (utilisée récemment)'),
    );
    fireEvent.click(within(dialog).getByRole('textbox', { name: "Année d'imputation" }));
    fireEvent.click(await screen.findByRole('option', { name: '2025-2026 (arriéré)', hidden: true }));
    expect(within(dialog).getByRole('radio', { name: /2e tranche : 25\s000\sFCFA/ })).toBeChecked();
    expect(within(dialog).getByText(/arriéré 2025-2026 soldé/)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'N° de reçu' }), {
      target: { value: 'UBA-2026-05000' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(posts(calls, `/inscriptions/${I0}/paiements`)).toHaveLength(1));
    expect(posts(calls, `/inscriptions/${I0}/paiements`)[0]).toMatchObject({
      tranche: 2,
      montant: 25000,
      numeroRecu: 'UBA-2026-05000',
    });
  });

  it('requests the cancellation of a receipt with a motif; never deletes it (invariant 1)', async () => {
    const calls = render(
      { 'F-13': 'E' },
      { [`POST /paiements/${id(501)}/annuler`]: paiement(1, { annulationEnAttente: true }) },
    );
    fireEvent.click((await screen.findByText('REC-2026-01481')).closest('tr')!);
    const dialog = await dialogue('Reçu n° REC-2026-01481');
    fireEvent.click(within(dialog).getByRole('button', { name: "Demander l'annulation" }));
    const confirmation = await dialogue("Demander l'annulation du reçu n° REC-2026-01481");
    fireEvent.change(within(confirmation).getByRole('textbox', { name: /Motif/ }), {
      target: { value: 'Montant mal saisi sur le reçu' },
    });
    fireEvent.click(within(confirmation).getByRole('button', { name: "Demander l'annulation" }));
    await waitFor(() =>
      expect(posts(calls, `/paiements/${id(501)}/annuler`)).toEqual([
        { motif: 'Montant mal saisi sur le reçu', version: 1 },
      ]),
    );
    expect(calls.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false);
  });

  it('approving a requested cancellation needs F-13 V; disabled with its reason when none is requested', async () => {
    const calls = render(
      { 'F-13': 'V' },
      {
        [`GET /inscriptions/${I1}`]: situation({
          paiements: [
            paiement(1),
            paiement(2, { montant: 10000, annulationEnAttente: true, motifAnnulation: 'Erreur de banque' }),
          ],
        }),
        [`POST /paiements/${id(502)}/valider-annulation`]: paiement(2, { statut: 'ANNULE' }),
      },
    );
    fireEvent.click((await screen.findByText('REC-2026-01481')).closest('tr')!);
    let dialog = await dialogue('Reçu n° REC-2026-01481');
    expect(within(dialog).getByRole('button', { name: "Valider l'annulation" })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: "Refuser l'annulation" })).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: "Demander l'annulation" })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Fermer' }).at(-1)!);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    const demande = screen.getByText('REC-2026-01482').closest('tr')!;
    expect(within(demande).getByText('Annulation demandée')).toBeInTheDocument();
    fireEvent.click(demande);
    dialog = await dialogue('Reçu n° REC-2026-01482');
    fireEvent.click(within(dialog).getByRole('button', { name: "Valider l'annulation" }));
    const confirmation = await dialogue("Valider l'annulation du reçu n° REC-2026-01482");
    fireEvent.click(within(confirmation).getByRole('checkbox'));
    fireEvent.click(within(confirmation).getByRole('button', { name: "Valider l'annulation" }));
    await waitFor(() => expect(posts(calls, `/paiements/${id(502)}/valider-annulation`)).toHaveLength(1));
  });

  it('refuses a requested cancellation with a motif (F-13 V); the refusal motif is shown on the receipt', async () => {
    const calls = render(
      { 'F-13': 'V' },
      {
        [`GET /inscriptions/${I1}`]: situation({
          paiements: [
            paiement(1, { motifAnnulation: 'Erreur de banque', motifRefusAnnulation: 'Reçu vérifié à la banque' }),
            paiement(2, { montant: 10000, annulationEnAttente: true, motifAnnulation: 'Erreur de banque' }),
          ],
        }),
        [`POST /paiements/${id(502)}/refuser-annulation`]: paiement(2, { motifRefusAnnulation: 'Reçu conforme' }),
      },
    );
    fireEvent.click((await screen.findByText('REC-2026-01481')).closest('tr')!);
    let dialog = await dialogue('Reçu n° REC-2026-01481');
    expect(within(dialog).getByText("Motif du refus de l'annulation")).toBeInTheDocument();
    expect(within(dialog).getByText('Reçu vérifié à la banque')).toBeInTheDocument();
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Fermer' }).at(-1)!);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    fireEvent.click(screen.getByText('REC-2026-01482').closest('tr')!);
    dialog = await dialogue('Reçu n° REC-2026-01482');
    fireEvent.click(within(dialog).getByRole('button', { name: "Refuser l'annulation" }));
    const confirmation = await dialogue("Refuser l'annulation du reçu n° REC-2026-01482");
    expect(within(confirmation).getByText(/Le paiement reste valide/)).toBeInTheDocument();
    const confirmer = within(confirmation).getByRole('button', { name: "Refuser l'annulation" });
    expect(confirmer).toBeDisabled();
    fireEvent.change(within(confirmation).getByRole('textbox', { name: /Motif/ }), {
      target: { value: 'Reçu conforme au relevé de la banque' },
    });
    fireEvent.click(confirmer);
    await waitFor(() =>
      expect(posts(calls, `/paiements/${id(502)}/refuser-annulation`)).toEqual([
        { motif: 'Reçu conforme au relevé de la banque', version: 1 },
      ]),
    );
  });

  it('registers a student found by the search for the year (F-11 E)', async () => {
    const nouveau = { id: id(21), matricule: '26EM0204D', noms: 'BIKOE', prenoms: 'Carine' };
    const ligne = {
      ...nouveau,
      dateNaissance: '2007-01-01',
      age: 19,
      sexe: 'F',
      inscription: null,
      secoursNonConfirme: false,
      paiement: null,
    };
    const calls = render(
      { 'F-11': 'E', 'F-09': 'L' },
      {
        'GET /etudiants': { elements: [ligne], total: 1, page: 1, taille: 20 },
        [`GET /etudiants/${nouveau.id}`]: {
          id: nouveau.id,
          matricule: nouveau.matricule,
          identite: { noms: 'BIKOE', prenoms: 'Carine' },
          inscriptions: [],
        },
        'GET /formations': [L1, L2],
        'POST /inscriptions': situation({ inscriptionId: id(12) }),
        [`GET /inscriptions/${id(12)}`]: situation({ inscriptionId: id(12) }),
      },
      '/inscriptions',
    );
    expect(await screen.findByText('Aucun étudiant sélectionné')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Rechercher un étudiant' }), { target: { value: 'BIK' } });
    fireEvent.click(await screen.findByRole('option', { name: /26EM0204D — BIKOE Carine/, hidden: true }));
    const dialog = await dialogue(/Inscrire BIKOE Carine pour 2026-2027/);
    fireEvent.click(within(dialog).getByRole('textbox', { name: 'Formation' }));
    fireEvent.click(await screen.findByRole('option', { name: 'L1 SEG', hidden: true }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Inscrire' }));
    await waitFor(() =>
      expect(posts(calls, '/inscriptions')).toEqual([
        { etudiantId: nouveau.id, formationId: L1.id, statut: 'NOUVEAU' },
      ]),
    );
    expect(await screen.findByRole('heading', { name: 'ABENA Jean' })).toBeInTheDocument();
  });

  describe('documents de l’étudiant (F-42 ; RG-54, RG-55)', () => {
    const production = {
      'POST /editions': { editionId: id(99), tacheId: id(98) },
      [`GET /taches/${id(98)}`]: { id: id(98), etat: 'TERMINEE', pourcentage: 100 },
      [`GET /editions/${id(99)}/fichier`]: '%PDF-1.7',
    };

    it('sans F-42 E ou sans F-44 E : ni carte des documents ni impression du reçu', async () => {
      render({ 'F-12': 'E', 'F-42': 'L', 'F-44': 'E' });
      expect(await screen.findByRole('heading', { name: 'ABENA Jean' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: "Documents de l'étudiant" })).not.toBeInTheDocument();
    });

    it('certificat permis (S1 autorisé) ; relevé désactivé avec le reste dû ; la demande part avec l’inscription', async () => {
      Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:apercu'), revokeObjectURL: vi.fn() });
      const calls = render({ 'F-42': 'E', 'F-44': 'E' }, production);
      expect(await screen.findByRole('heading', { name: "Documents de l'étudiant" })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Relevé de notes/ })).toBeDisabled();
      await userEvent.click(screen.getByRole('button', { name: /Certificat de scolarité/ }));
      const fenetre = await dialogue(/Certificat de scolarité · ABENA Jean/);
      await waitFor(() =>
        expect(posts(calls, '/editions')).toEqual([
          {
            type: 'CERTIFICAT_SCOLARITE',
            parametres: { inscription: I1 },
            langue: 'fr',
            definitive: false,
            format: 'pdf',
          },
        ]),
      );
      expect(await within(fenetre).findByTitle(/Aperçu : Certificat de scolarité/)).toBeInTheDocument();
      expect(within(fenetre).getByRole('button', { name: 'Imprimer' })).toBeEnabled();
    });

    it('relevé : droits soldés → permis ; reçu : imprimé depuis son détail, refusé s’il est annulé', async () => {
      Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:apercu'), revokeObjectURL: vi.fn() });
      const calls = render(
        { 'F-42': 'E', 'F-44': 'E' },
        {
          ...production,
          [`GET /inscriptions/${I1}`]: situation({ droits: SOLDES }),
        },
        `/inscriptions/${I1}?detail=${id(501)}`,
      );
      expect(await screen.findByRole('button', { name: /Relevé de notes/ })).toBeEnabled();
      const detail = await dialogue(/REC-2026-01481/);
      await userEvent.click(within(detail).getByRole('button', { name: /Imprimer le reçu/ }));
      await dialogue(/Reçu n° REC-2026-01481 · ABENA Jean/);
      await waitFor(() =>
        expect(posts(calls, '/editions')[0]).toMatchObject({
          type: 'RECU_PAIEMENT',
          parametres: { paiement: id(501) },
        }),
      );
    });

    it('reçu annulé : impression désactivée', async () => {
      render({ 'F-42': 'E', 'F-44': 'E' }, {}, `/inscriptions/${I1}?detail=${id(503)}`);
      const detail = await dialogue(/REC-2026-01319/);
      expect(within(detail).getByRole('button', { name: /Imprimer le reçu/ })).toBeDisabled();
    });
  });
});

describe('É-07 recette du 28/12/2026 (5.7-a, 8.9-a)', { timeout: 60_000 }, () => {
  it('« À faire » of the dean: the pending cancellations are listed; a line opens the receipt to decide', async () => {
    render(
      { 'F-13': 'V' },
      {
        'GET /paiements/annulations': [
          {
            paiement: paiement(2, { montant: 10000, annulationEnAttente: true, motifAnnulation: 'Erreur de banque' }),
            inscriptionId: I1,
            matricule: '25EM0098A',
            noms: 'ABENA',
            prenoms: 'Jean',
            formation: 'L2 SEG',
            demandeLe: '2026-12-20T09:00:00.000Z',
            demandeParNom: 'NGONO Alice',
          },
        ],
      },
      '/inscriptions?annulation=EN_ATTENTE',
    );
    expect(await screen.findByRole('heading', { name: "Demandes d'annulation de reçu à traiter" })).toBeInTheDocument();
    const ligne = screen.getByRole('row', { name: 'Ouvrir le reçu n° REC-2026-01482' });
    expect(within(ligne).getByText('Erreur de banque')).toBeInTheDocument();
    expect(within(ligne).getByText(/NGONO Alice/)).toBeInTheDocument();
    fireEvent.click(ligne);
    expect(await dialogue('Reçu n° REC-2026-01482')).toBeInTheDocument();
  });

  it('no pending cancellation: says so', async () => {
    render({ 'F-13': 'V' }, { 'GET /paiements/annulations': [] }, '/inscriptions?annulation=EN_ATTENTE');
    expect(await screen.findByText("Aucune demande d'annulation en attente.")).toBeInTheDocument();
  });

  it('registration dialog: reminder of last year (credits, jury list) and of the arrears, before saving', async () => {
    render(
      { 'F-11': 'E' },
      {
        [`GET /inscriptions/rappel/${id(20)}`]: {
          precedente: {
            annee: '2025-2026',
            formation: 'L2 SEG',
            statut: 'NOUVEAU',
            creditsAcquis: 0,
            creditsTotal: 60,
            decisionJury: false,
            listeAdmis: false,
          },
          arrieres: 50000,
        },
      },
      `/inscriptions?inscrire=${id(20)}`,
    );
    expect(await screen.findByText('Année 2025-2026')).toBeInTheDocument();
    expect(screen.getByText('Inscrit en L2 SEG (Nouveau).')).toBeInTheDocument();
    expect(screen.getByText('Crédits obtenus : 0 sur 60.')).toBeInTheDocument();
    expect(screen.getByText("Absent des listes d'admis signées par le jury.")).toBeInTheDocument();
    expect(screen.getByText(/Cet étudiant a un arriéré de 50\s000\sFCFA/)).toBeInTheDocument();
  });
});
