import type { Moi, Programme, Requete, Session } from '@fseg/contrats';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi, type MockResponses } from '../../test/render';
import { PageRequetes } from './PageRequetes';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const ANNEE = {
  id: id(1),
  libelle: '2026-2027',
  dateDebut: '2026-10-01T00:00:00.000Z',
  dateFin: '2027-09-30T00:00:00.000Z',
  statut: 'OUVERTE',
};

const session = (n: number, etat: Session['etat'], actionsPermises: string[] = []): Session => ({
  id: id(n),
  anneeId: id(1),
  annee: '2026-2027',
  semestre: 1,
  type: 'NORMALE',
  etat,
  version: 4,
  frise: [],
  historique: [],
  modeCalcul: 'PONDERE',
  actionsPermises,
});
const PUBLIEE = session(10, 'PUBLIEE', ['TRAITER_REQUETE']);

const requete = (extra: Partial<Requete> = {}): Requete => ({
  id: id(100),
  numero: 'REQ-2027-0041',
  version: 1,
  inscriptionId: id(200),
  matricule: '26EM0118C',
  nom: 'MBARGA Solange',
  sessionId: PUBLIEE.id,
  matiereId: id(300),
  matiere: 'MAE1406 - Macroéconomie',
  motif: 'Copie non rattachée lors de la levée d’anonymat',
  statut: 'RECUE',
  decisionMotif: null,
  nouvelleNote: null,
  recueLe: '2027-02-19T09:05:00.000Z',
  recueParId: id(900),
  traiteeLe: null,
  traiteeParId: null,
  dateLimite: '2099-03-01T00:00:00.000Z',
  correction: null,
  ...extra,
});

const programme: Programme = {
  inscriptionId: id(200),
  statutInscription: 'NOUVEAU',
  formation: 'L1 SEG',
  niveau: 'L1',
  validationRequise: false,
  utilisable: true,
  valideLe: null,
  validePar: null,
  redoublements: { nombre: 0, maximum: null, depassement: false },
  lignes: [1, 2].map((semestre) => ({
    id: id(400 + semestre),
    matiereId: id(300 + semestre - 1),
    code: semestre === 1 ? 'MAE1406' : 'ECO1201',
    intitule: semestre === 1 ? 'Macroéconomie' : 'Statistique',
    intituleEn: null,
    ue: 'UE14',
    semestre,
    credits: '4',
    niveau: 'L1',
    type: 'COURANTE',
    dispensee: false,
    acquis: null,
    noteTdReportee: null,
    annulee: false,
    motif: null,
    referencePv: null,
  })),
};

type Droits = Moi['droits'];
const LECTEUR: Droits = { 'F-01': ['L'], 'F-37': ['L'], 'F-38': ['L'], 'F-39': ['L'], 'F-76': ['L'] };
const SCOLARITE: Droits = {
  'F-01': ['E'],
  'F-09': ['L'],
  'F-37': ['E'],
  'F-39': ['L'],
  'F-58': ['E'],
  'F-76': ['L'],
};
const EXAMENS: Droits = { 'F-01': ['L'], 'F-37': ['L'], 'F-38': ['V'], 'F-39': ['L'], 'F-76': ['E'] };

function setup(droits: Droits, overrides: MockResponses = {}, query = '') {
  const spy = mockApi({
    'GET /moi': testMoi(droits),
    'GET /annees': [ANNEE],
    'GET /sessions': [PUBLIEE],
    'GET /requetes': [requete()],
    [`GET /requetes/${id(100)}`]: requete(),
    ...overrides,
  });
  renderWithProviders(<PageRequetes />, { url: `/requetes${query}` });
  return spy;
}

const posted = (spy: ReturnType<typeof mockApi>, suffix: string) =>
  spy.mock.calls
    .filter(([u, i]) => String(u).split('?')[0]!.endsWith(suffix) && i?.method === 'POST')
    .map(([, i]) => JSON.parse(String(i?.body ?? 'null')));

// The list waits for the account, the year and its sessions before asking for the requests: slow on a loaded machine.
const LENT = { timeout: 10_000 };

const confirmation = async (titre: string) =>
  (await screen.findByRole('heading', { name: titre })).closest<HTMLElement>('[role="dialog"]')!;

const ouvrirDetail = async () => {
  fireEvent.click(await screen.findByText('REQ-2027-0041', {}, LENT));
  return screen.findByRole('dialog');
};

describe('É-16 Requêtes (F-37 à F-39)', { timeout: 60_000 }, () => {
  it('lists the requests of the year with the filters sent to the server, read only without F-37 E nor F-38 V', async () => {
    const spy = setup(
      LECTEUR,
      { 'GET /requetes': [requete(), requete({ id: id(101), numero: 'REQ-2026-0007', sessionId: id(99) })] },
      '?statut=RECUE',
    );
    expect(await screen.findByText('REQ-2027-0041', {}, LENT)).toBeInTheDocument();
    expect(screen.getByText('MBARGA Solange')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Session normale – S1' })).toBeInTheDocument();
    // A request of a session of another year is not shown on the year of the header.
    expect(screen.queryByText('REQ-2026-0007')).not.toBeInTheDocument();
    const appel = spy.mock.calls.map(([u]) => String(u)).find((u) => u.includes('/requetes?'));
    expect(appel).toContain('statut=RECUE');
    expect(screen.queryByRole('button', { name: 'Nouvelle requête' })).not.toBeInTheDocument();
    const modal = await ouvrirDetail();
    expect(within(modal).getByText('Copie non rattachée lors de la levée d’anonymat')).toBeInTheDocument();
    expect(within(modal).queryByRole('button', { name: 'Déclarer fondée' })).not.toBeInTheDocument();
    expect(within(modal).queryByRole('button', { name: 'Marquer non fondée' })).not.toBeInTheDocument();
  });

  it('filters on the student, by matricule or name, on the list served', async () => {
    setup(LECTEUR, {
      'GET /requetes': [
        requete(),
        requete({ id: id(101), numero: 'REQ-2027-0042', matricule: '26EM0200A', nom: 'ABENA Jean' }),
      ],
    });
    expect(await screen.findByText('REQ-2027-0042', {}, LENT)).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Étudiant' }), { target: { value: 'abena' } });
    await waitFor(() => expect(screen.queryByText('REQ-2027-0041')).not.toBeInTheDocument());
    expect(screen.getByText('REQ-2027-0042')).toBeInTheDocument();
  });

  it('the registry records a request: session, student, subject of the semester, motif (POST /requetes)', async () => {
    const spy = setup(SCOLARITE, {
      'GET /etudiants': {
        elements: [
          {
            id: id(500),
            matricule: '26EM0118C',
            noms: 'MBARGA',
            prenoms: 'Solange',
            dateNaissance: '2006-01-01',
            age: 20,
            sexe: 'F',
            inscription: { id: id(200), formation: 'L1 SEG', niveau: 'L1', specialite: null, statut: 'NOUVEAU' },
            secoursNonConfirme: false,
            paiement: null,
          },
        ],
        total: 1,
        page: 1,
        taille: 20,
      },
      [`GET /inscriptions/${id(200)}/programme`]: programme,
      'POST /requetes': requete({ id: id(102), numero: 'REQ-2027-0043' }),
      [`GET /requetes/${id(102)}`]: requete({ id: id(102), numero: 'REQ-2027-0043' }),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Nouvelle requête' }, LENT));
    const modal = await screen.findByRole('dialog');
    // The only published session of the year is chosen; student, subject and a motif of 10 characters are required.
    await waitFor(() =>
      expect(within(modal).getByRole('textbox', { name: /Session/ })).toHaveValue('Session normale – S1'),
    );
    fireEvent.change(within(modal).getByRole('textbox', { name: /Motif de la requête/ }), {
      target: { value: 'Court' },
    });
    fireEvent.click(within(modal).getByRole('button', { name: 'Enregistrer la requête' }));
    expect(await within(modal).findByText('Le motif doit contenir au moins 10 caractères.')).toBeInTheDocument();
    expect(within(modal).getAllByText('Ce champ est obligatoire.')).toHaveLength(2);
    expect(posted(spy, '/requetes')).toEqual([]);

    fireEvent.change(within(modal).getByRole('textbox', { name: /Étudiant/ }), { target: { value: 'mbarga' } });
    fireEvent.click(
      await screen.findByRole('option', { name: '26EM0118C - MBARGA Solange (L1 SEG)', hidden: true }, LENT),
    );
    // Only the subjects of the semester of the session (S1) are offered.
    const matiere = within(modal).getByRole('textbox', { name: /Matière/ });
    await waitFor(() => expect(matiere).not.toBeDisabled(), LENT);
    fireEvent.click(matiere);
    await waitFor(() => expect(matiere).toHaveAttribute('aria-controls'));
    const options = within(document.getElementById(matiere.getAttribute('aria-controls')!)!);
    expect(options.queryByRole('option', { name: 'ECO1201 - Statistique', hidden: true })).not.toBeInTheDocument();
    fireEvent.click(options.getByRole('option', { name: 'MAE1406 - Macroéconomie', hidden: true }));
    fireEvent.change(within(modal).getByRole('textbox', { name: /Motif de la requête/ }), {
      target: { value: '  Note d’examen absente alors que l’étudiant a composé  ' },
    });
    fireEvent.click(within(modal).getByRole('button', { name: 'Enregistrer la requête' }));
    await waitFor(() =>
      expect(posted(spy, '/requetes')).toEqual([
        {
          sessionId: PUBLIEE.id,
          inscriptionId: id(200),
          matiereId: id(300),
          motif: 'Note d’examen absente alors que l’étudiant a composé',
        },
      ]),
    );
  });

  it('the examinations officer upholds a request with a proposed mark, after the sensitive confirmation and its motif', async () => {
    const spy = setup(EXAMENS, {
      [`POST /requetes/${id(100)}/traiter`]: requete({ statut: 'FONDEE', version: 2, nouvelleNote: '13.50' }),
    });
    const modal = await ouvrirDetail();
    expect(screen.queryByRole('button', { name: 'Nouvelle requête' })).not.toBeInTheDocument();
    fireEvent.change(within(modal).getByRole('textbox', { name: /Note proposée/ }), { target: { value: '25' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Déclarer fondée' }));
    expect(await within(modal).findByText(/20/, { selector: '.mantine-TextInput-error' })).toBeInTheDocument();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);

    fireEvent.change(within(modal).getByRole('textbox', { name: /Note proposée/ }), { target: { value: '13,5' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Déclarer fondée' }));
    const fenetre = await confirmation('Déclarer la requête REQ-2027-0041 fondée ?');
    expect(within(fenetre).getByText(/13,50 \/ 20/)).toBeInTheDocument();
    const valider = within(fenetre).getByRole('button', { name: 'Déclarer fondée' });
    expect(valider).toBeDisabled();
    fireEvent.change(within(fenetre).getByRole('textbox', { name: /Motif/ }), { target: { value: 'Court' } });
    expect(valider).toBeDisabled();
    fireEvent.change(within(fenetre).getByRole('textbox', { name: /Motif/ }), {
      target: { value: 'Copie 0586 retrouvée dans les en-têtes non rattachés' },
    });
    fireEvent.click(valider);
    await waitFor(() =>
      expect(posted(spy, `/requetes/${id(100)}/traiter`)).toEqual([
        {
          version: 1,
          decision: 'FONDEE',
          motif: 'Copie 0586 retrouvée dans les en-têtes non rattachés',
          nouvelleNote: '13.5',
        },
      ]),
    );
  });

  it('rejecting a request sends no proposed mark', async () => {
    const spy = setup(EXAMENS, {
      [`POST /requetes/${id(100)}/traiter`]: requete({ statut: 'NON_FONDEE', version: 2 }),
    });
    const modal = await ouvrirDetail();
    fireEvent.change(within(modal).getByRole('textbox', { name: /Note proposée/ }), { target: { value: '14' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Marquer non fondée' }));
    const fenetre = await confirmation('Déclarer la requête REQ-2027-0041 non fondée ?');
    fireEvent.change(within(fenetre).getByRole('textbox', { name: /Motif/ }), {
      target: { value: 'Note vérifiée sur la copie : 08,00 confirmé' },
    });
    fireEvent.click(within(fenetre).getByRole('button', { name: 'Marquer non fondée' }));
    await waitFor(() =>
      expect(posted(spy, `/requetes/${id(100)}/traiter`)).toEqual([
        { version: 1, decision: 'NON_FONDEE', motif: 'Note vérifiée sur la copie : 08,00 confirmé' },
      ]),
    );
  });

  it('shows a handled request with its decision, proposed mark and history, and no handling action', async () => {
    const traitee = requete({
      statut: 'FONDEE',
      version: 2,
      decisionMotif: 'Copie retrouvée',
      nouvelleNote: '13.50',
      traiteeLe: '2027-02-20T10:00:00.000Z',
      traiteeParId: id(901),
    });
    setup(EXAMENS, { 'GET /requetes': [traitee], [`GET /requetes/${id(100)}`]: traitee });
    expect(await screen.findByText('Clos', {}, LENT)).toBeInTheDocument();
    const modal = await ouvrirDetail();
    expect(within(modal).getByText('Copie retrouvée')).toBeInTheDocument();
    expect(within(modal).getByText('13,50 / 20')).toBeInTheDocument();
    expect(within(modal).getByText(/requête reçue par la scolarité/)).toBeInTheDocument();
    expect(within(modal).getByText(/requête déclarée fondée/)).toBeInTheDocument();
    expect(within(modal).getByText(/Requête fondée sans note proposée/)).toBeInTheDocument();
    expect(within(modal).queryByRole('button', { name: 'Déclarer fondée' })).not.toBeInTheDocument();
  });

  it('shows the correction of an upheld request: previous and new mark, recalculation, documents to reprint', async () => {
    const corrigee = requete({
      statut: 'FONDEE',
      version: 2,
      decisionMotif: 'Erreur de report de la note',
      nouvelleNote: '13.50',
      traiteeLe: '2027-02-20T10:00:00.000Z',
      traiteeParId: id(901),
      correction: {
        ancienneNote: '8.00',
        ancienneAbsent: false,
        nouvelleNote: '13.50',
        versionNote: 2,
        calcul: 'CALC-2026-2027-S1N-002',
        documentsAReediter: [
          {
            id: id(700),
            type: 'RESULTATS_MATIERE',
            reference: 'FSEG-PV-2027-0007',
            definitif: true,
            editeLe: '2027-02-15T08:00:00.000Z',
          },
        ],
      },
    });
    setup(EXAMENS, { 'GET /requetes': [corrigee], [`GET /requetes/${id(100)}`]: corrigee });
    const modal = await ouvrirDetail();
    expect(within(modal).getByRole('heading', { name: 'Correction de la note' })).toBeInTheDocument();
    expect(within(modal).getByText('8,00 / 20')).toBeInTheDocument();
    expect(within(modal).getByText('13,50 / 20 (version 2)')).toBeInTheDocument();
    expect(within(modal).getByText('CALC-2026-2027-S1N-002')).toBeInTheDocument();
    expect(within(modal).getByText(/Résultats par matière du 15\/02\/2027/)).toHaveTextContent(
      'Définitif FSEG-PV-2027-0007',
    );
    expect(within(modal).getByText(/note d'examen corrigée et résultats de la session recalculés/)).toBeInTheDocument();
    expect(within(modal).queryByText(/Requête fondée sans note proposée/)).not.toBeInTheDocument();
  });

  it('an absent student corrected by a request, with no document printed yet', async () => {
    const corrigee = requete({
      statut: 'FONDEE',
      version: 2,
      decisionMotif: 'Copie retrouvée',
      nouvelleNote: '11.00',
      traiteeLe: '2027-02-20T10:00:00.000Z',
      traiteeParId: id(901),
      correction: {
        ancienneNote: null,
        ancienneAbsent: true,
        nouvelleNote: '11.00',
        versionNote: 3,
        calcul: null,
        documentsAReediter: [],
      },
    });
    setup(EXAMENS, { 'GET /requetes': [corrigee], [`GET /requetes/${id(100)}`]: corrigee });
    const modal = await ouvrirDetail();
    expect(within(modal).getByText('Absent')).toBeInTheDocument();
    expect(within(modal).getByText(/Aucun document déjà édité/)).toBeInTheDocument();
  });
});
