import type { Moi } from '@fseg/contrats';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageMoratoires } from '.';

configure({ asyncUtilTimeout: 10_000 });

/** The shared modal frame titles its dialog with a heading: find the dialog through it. */
const dialogue = async (name: string | RegExp) =>
  (await screen.findByRole('heading', { name })).closest<HTMLElement>('[role="dialog"]')!;

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ANNEE = {
  id: id(1),
  libelle: '2026-2027',
  dateDebut: '2026-10-01T00:00:00.000Z',
  dateFin: '2027-09-30T00:00:00.000Z',
  statut: 'OUVERTE',
};
const etudiant = (matricule: string, noms: string, prenoms: string) => ({ matricule, noms, prenoms });

const moratoire = (n: number, statut: string, valide: boolean, extra: Record<string, unknown> = {}) => ({
  id: id(400 + n),
  inscriptionId: id(200 + n),
  ...etudiant(`26EM01${n}7A`, 'ATANGANA', 'Marie'),
  formation: 'L1 SEG',
  reference: `DEC-2026-0${80 + n}`,
  session: { id: id(600), semestre: 1, type: 'NORMALE' },
  pieces: [{ id: id(700), libelle: 'Lettre de demande adressée au Doyen', libelleEn: null }],
  montantAAtteindre: 50000,
  referenceDecision: null,
  dateDecision: null,
  echeance: '2027-01-31',
  semestres: [1],
  montantDiffere: null,
  motif: 'Difficultés financières de la famille',
  statut,
  saisiLe: '2026-11-15T09:00:00.000Z',
  validePar: valide ? 'Pr. MVONDO' : null,
  valideLe: valide ? '2026-11-16T10:00:00.000Z' : null,
  motifValidation: valide ? 'Pièces vérifiées' : null,
  motifStatut: null,
  piecesJointes: [],
  version: 1,
  ...extra,
});
const LISTE = [
  moratoire(1, 'EN_ATTENTE', false),
  moratoire(2, 'REGULARISE', true, etudiant('25EM0412B', 'ESSOMBA', 'Laure')),
];

function render(
  droits: Record<string, 'E' | 'V' | 'L'>,
  extra: Record<string, unknown> = {},
  url = '/inscriptions/moratoires',
) {
  const calls = mockApi({
    'GET /moi': testMoi(
      Object.fromEntries(
        Object.entries({ 'F-01': 'L', ...droits }).map(([f, n]) => [f, n === 'L' ? ['L'] : [n, 'L']]),
      ) as Moi['droits'],
    ),
    'GET /annees': [ANNEE],
    'GET /moratoires': LISTE,
    ...extra,
  });
  renderWithProviders(<PageMoratoires />, { url, pattern: '/inscriptions/moratoires' });
  return calls;
}

const posts = (calls: ReturnType<typeof mockApi>, path: string) =>
  calls.mock.calls
    .filter(
      ([u, init]) => new URL(String(u), 'http://localhost').pathname === `/api/v1${path}` && init?.method === 'POST',
    )
    .map(([, init]) => (typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body));

describe('É-25 Moratoires', { timeout: 60_000 }, () => {
  it('lists the decisions of the year; recording (E) hidden for a reader, validating (V) hidden for GS', async () => {
    render({ 'F-61': 'L' });
    const actif = (await screen.findByText('26EM0117A')).closest('tr')!;
    expect(
      screen.getByText('2 dossiers de moratoire en 2026-2027, dont 1 à valider par le responsable de la faculté.'),
    ).toBeInTheDocument();
    expect(
      within(actif).getByText(
        (_, el) => el?.firstElementChild?.tagName === 'STRONG' && el.textContent === 'ATANGANA M.',
      ),
    ).toBeInTheDocument();
    expect(within(actif).getByText('L1 SEG')).toBeInTheDocument();
    expect(within(actif).getByText('Session normale, S1')).toBeInTheDocument();
    expect(within(actif).getByText('En attente de validation')).toBeInTheDocument();
    // A moratorium awaiting validation shows no validator under its status.
    expect(within(actif).queryByText('Pr. MVONDO')).not.toBeInTheDocument();
    expect(within(screen.getByText('25EM0412B').closest('tr')!).getByText('Pr. MVONDO')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nouvelle demande/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Valider' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Exporter en Excel/ })).not.toBeInTheDocument();
  });

  it('records a request for an inscription chosen from É-07: session, documents, amount (POST /inscriptions/{id}/moratoires)', async () => {
    const calls = render(
      { 'F-61': 'E', 'F-76': 'L' },
      {
        [`GET /inscriptions/${id(201)}`]: {
          inscriptionId: id(201),
          ...etudiant('26EM0137A', 'ATANGANA', 'Marie'),
          annee: '2026-2027',
          formation: 'L1 SEG',
          droits: { total: 50000, paye: 25000, solde: 25000 },
        },
        'GET /sessions': [{ id: id(600), semestre: 1, type: 'NORMALE', etat: 'SAISIE' }],
        'GET /moratoires/pieces': [
          {
            id: id(700),
            libelle: 'Lettre de demande adressée au Doyen',
            libelleEn: null,
            ordre: 0,
            active: true,
            version: 1,
          },
        ],
        [`POST /inscriptions/${id(201)}/moratoires`]: moratoire(3, 'EN_ATTENTE', false),
      },
      `/inscriptions/moratoires?nouveau=${id(201)}`,
    );
    const dialog = await dialogue(/Nouvelle demande de moratoire/);
    await waitFor(() =>
      expect(within(dialog).getByRole('textbox', { name: /Étudiant/ })).toHaveValue(
        '26EM0137A — ATANGANA Marie (L1 SEG)',
      ),
    );
    expect(within(dialog).getByRole('textbox', { name: /Montant à atteindre/ })).toHaveValue('50000');
    // Documents and sessions loaded before the session list is opened.
    fireEvent.click(await within(dialog).findByRole('checkbox', { name: 'Lettre de demande adressée au Doyen' }));
    await waitFor(() => expect(calls.mock.calls.some(([u]) => String(u).includes('/sessions'))).toBe(true));
    fireEvent.click(within(dialog).getByRole('textbox', { name: /Session couverte/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Session normale, S1', hidden: true }));
    fireEvent.change(within(dialog).getByLabelText(/Échéance/), { target: { value: '2099-02-28' } });
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Motif/ }), {
      target: { value: 'Difficultés familiales, dossier déposé' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() =>
      expect(posts(calls, `/inscriptions/${id(201)}/moratoires`)).toEqual([
        {
          sessionId: id(600),
          pieces: [id(700)],
          montantAAtteindre: 50000,
          echeance: '2099-02-28',
          motif: 'Difficultés familiales, dossier déposé',
        },
      ]),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps the student chosen from the search (the field reports the chosen label after the choice)', async () => {
    const calls = render(
      { 'F-61': 'E' },
      {
        'GET /etudiants': {
          elements: [
            {
              id: id(301),
              ...etudiant('26EM0001A', 'ABEGA', 'Prisca'),
              inscription: { id: id(202), formation: 'L1 SEG', statut: 'NOUVEAU' },
            },
          ],
          total: 1,
          page: 1,
          taille: 20,
        },
        'GET /sessions': [{ id: id(600), semestre: 1, type: 'NORMALE', etat: 'SAISIE' }],
        'GET /moratoires/pieces': [
          {
            id: id(700),
            libelle: 'Lettre de demande adressée au Doyen',
            libelleEn: null,
            ordre: 0,
            active: true,
            version: 1,
          },
        ],
        [`POST /inscriptions/${id(202)}/moratoires`]: moratoire(3, 'EN_ATTENTE', false),
      },
    );
    fireEvent.click(await screen.findByRole('button', { name: /Nouvelle demande/ }));
    const dialog = await dialogue(/Nouvelle demande de moratoire/);
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Étudiant/ }), { target: { value: 'ABEGA' } });
    fireEvent.click(await screen.findByRole('option', { name: /ABEGA Prisca \(L1 SEG\)/, hidden: true }));
    fireEvent.click(await within(dialog).findByRole('checkbox', { name: 'Lettre de demande adressée au Doyen' }));
    await waitFor(() => expect(calls.mock.calls.some(([u]) => String(u).includes('/sessions'))).toBe(true));
    fireEvent.click(within(dialog).getByRole('textbox', { name: /Session couverte/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Session normale, S1', hidden: true }));
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Montant à atteindre/ }), {
      target: { value: '10000' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Échéance/), { target: { value: '2099-02-28' } });
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Motif/ }), {
      target: { value: 'Difficultés familiales, dossier déposé' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(posts(calls, `/inscriptions/${id(202)}/moratoires`)).toHaveLength(1));
  });

  it('refuses a past deadline, and a form without student', async () => {
    const calls = render({ 'F-61': 'E' });
    fireEvent.click(await screen.findByRole('button', { name: /Nouvelle demande/ }));
    const dialog = await dialogue(/Nouvelle demande de moratoire/);
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Montant à atteindre/ }), {
      target: { value: '10000' },
    });
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Motif/ }), {
      target: { value: 'Difficultés familiales, dossier déposé' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Échéance/), { target: { value: '2020-01-01' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(await within(dialog).findByText("L'échéance doit être une date à venir.")).toBeInTheDocument();
    expect(calls.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  it('RF validates a moratorium awaiting validation from the list (POST /moratoires/{id}/valider)', async () => {
    const calls = render({ 'F-61': 'V' }, { [`POST /moratoires/${id(401)}/valider`]: moratoire(1, 'ACTIF', true) });
    const actif = (await screen.findByText('26EM0117A')).closest('tr')!;
    expect(screen.queryByRole('button', { name: /Nouvelle demande/ })).not.toBeInTheDocument();
    fireEvent.click(within(actif).getByRole('button', { name: 'Valider' }));
    const confirmation = await dialogue('Valider le moratoire n° DEC-2026-081');
    fireEvent.change(within(confirmation).getByRole('textbox', { name: /Motif/ }), {
      target: { value: 'Pièces vérifiées et conformes' },
    });
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Valider' }));
    await waitFor(() =>
      expect(posts(calls, `/moratoires/${id(401)}/valider`)).toEqual([
        { motif: 'Pièces vérifiées et conformes', version: 1 },
      ]),
    );
  });

  it('cancels with a motif; a settled moratorium can no longer be validated nor cancelled (reason shown)', async () => {
    const calls = render(
      { 'F-61': 'V' },
      {
        'GET /moratoires': [moratoire(1, 'ACTIF', true), LISTE[1]],
        [`POST /moratoires/${id(401)}/annuler`]: moratoire(1, 'ANNULE', true),
      },
    );
    fireEvent.click(await screen.findByText('25EM0412B'));
    let dialog = await dialogue('Moratoire n° DEC-2026-082');
    expect(within(dialog).getByRole('button', { name: 'Valider' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Annuler le moratoire' })).toBeDisabled();
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Fermer' }).at(-1)!);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    fireEvent.click(screen.getByText('26EM0117A'));
    dialog = await dialogue('Moratoire n° DEC-2026-081');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Annuler le moratoire' }));
    const confirmation = await dialogue('Annuler le moratoire n° DEC-2026-081');
    fireEvent.change(within(confirmation).getByRole('textbox', { name: /Motif/ }), {
      target: { value: 'Décision retirée par le Doyen' },
    });
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Annuler le moratoire' }));
    await waitFor(() =>
      expect(posts(calls, `/moratoires/${id(401)}/annuler`)).toEqual([
        { motif: 'Décision retirée par le Doyen', version: 1 },
      ]),
    );
  });

  it('GS attaches a PDF to a request (POST /moratoires/{id}/pieces-jointes); the file opens from the detail', async () => {
    const jointe = {
      id: id(900),
      nomFichier: 'dossier-atangana.pdf',
      typeMime: 'application/pdf',
      taille: 1200,
      deposePar: 'Agent SCOLARITE',
      deposeLe: '2026-12-23T08:00:00.000Z',
    };
    const calls = render(
      { 'F-61': 'E' },
      {
        [`POST /moratoires/${id(401)}/pieces-jointes`]: moratoire(1, 'EN_ATTENTE', false, { piecesJointes: [jointe] }),
      },
    );
    fireEvent.click(await screen.findByText('26EM0117A'));
    const dialog = await dialogue('Moratoire n° DEC-2026-081');
    expect(within(dialog).getByText('Aucune pièce jointe.')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /Joindre un fichier/ })).toBeInTheDocument();
    const champ = dialog.querySelector<HTMLInputElement>('input[type="file"]')!;
    fireEvent.change(champ, {
      target: { files: [new File(['%PDF-1.4'], 'dossier-atangana.pdf', { type: 'application/pdf' })] },
    });
    const lien = await within(dialog).findByRole('link', { name: 'dossier-atangana.pdf' });
    expect(lien).toHaveAttribute('href', `/api/v1/moratoires/${id(401)}/pieces-jointes/${id(900)}`);
    const envois = posts(calls, `/moratoires/${id(401)}/pieces-jointes`);
    expect(envois).toHaveLength(1);
    expect(envois[0]).toBeInstanceOf(FormData);
  });

  it('a reader sees the attached documents without the button to attach one', async () => {
    render({ 'F-61': 'L' });
    fireEvent.click(await screen.findByText('26EM0117A'));
    const dialog = await dialogue('Moratoire n° DEC-2026-081');
    expect(within(dialog).getByText('Aucune pièce jointe.')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Joindre un fichier/ })).not.toBeInTheDocument();
  });

  it('filters on the status read from the address (GET /moratoires?statut=EN_ATTENTE)', async () => {
    const calls = render({ 'F-61': 'L' }, {}, '/inscriptions/moratoires?statut=EN_ATTENTE');
    expect(await screen.findByText('DEC-2026-081')).toBeInTheDocument();
    const requete = calls.mock.calls
      .map(([u]) => new URL(String(u), 'http://localhost'))
      .find((u) => u.pathname === '/api/v1/moratoires');
    expect(requete?.searchParams.get('statut')).toBe('EN_ATTENTE');
    expect(screen.getByRole('textbox', { name: 'Statut' })).toHaveValue('En attente de validation');
    expect(screen.queryByText(/demandait un statut qui n'existe pas/)).not.toBeInTheDocument();
  });

  it('ignores an unknown status of the address with a note, and shows the whole year', async () => {
    const calls = render({ 'F-61': 'L' }, {}, '/inscriptions/moratoires?statut=A_VALIDER');
    expect(await screen.findByText(/demandait un statut qui n'existe pas/)).toBeInTheDocument();
    expect(await screen.findByText('DEC-2026-082')).toBeInTheDocument();
    const requetes = calls.mock.calls
      .map(([u]) => new URL(String(u), 'http://localhost'))
      .filter((u) => u.pathname === '/api/v1/moratoires');
    expect(requetes.every((u) => !u.searchParams.has('statut'))).toBe(true);
  });
});

const retenue = (n: number, statut: 'ACTIVE' | 'LEVEE', extra: Record<string, unknown> = {}) => ({
  id: id(800 + n),
  inscriptionId: id(200 + n),
  ...etudiant(`26EM02${n}7A`, 'MBARGA', 'Paul'),
  formation: 'L1 SEG',
  session: { id: id(600), semestre: 1, type: 'NORMALE' },
  motif: 'NON_PAYE',
  montantDu: 25000,
  creeLe: '2027-02-10T09:00:00.000Z',
  statut,
  leveeLe: statut === 'LEVEE' ? '2027-02-12T09:00:00.000Z' : null,
  levee: statut === 'LEVEE' ? 'AUTOMATIQUE' : null,
  leveePar: null,
  motifLevee: null,
  ...extra,
});

describe('É-25 Résultats retenus (F-62)', { timeout: 60_000 }, () => {
  it('tab hidden without F-62 L', async () => {
    render({ 'F-61': 'L' });
    await screen.findByText('26EM0117A');
    expect(screen.queryByRole('tab', { name: 'Résultats retenus' })).not.toBeInTheDocument();
  });

  it('RF lifts an active withholding with a motif (POST /retenues/{id}/lever); a reader has no button', async () => {
    const calls = render(
      { 'F-61': 'L', 'F-62': 'V' },
      {
        'GET /retenues': [retenue(1, 'ACTIVE'), retenue(2, 'LEVEE', etudiant('25EM0512B', 'NGO', 'Alice'))],
        [`POST /retenues/${id(801)}/lever`]: retenue(1, 'LEVEE', { levee: 'MANUELLE', leveePar: 'Pr. MVONDO' }),
      },
    );
    fireEvent.click(await screen.findByRole('tab', { name: 'Résultats retenus' }));
    const active = (await screen.findByText('26EM0217A')).closest('tr')!;
    expect(within(active).getByText('Retenu')).toBeInTheDocument();
    expect(within(screen.getByText('25EM0512B').closest('tr')!).getByText(/\(paiement\)/)).toBeInTheDocument();
    fireEvent.click(within(active).getByRole('button', { name: 'Lever la retenue' }));
    const confirmation = await dialogue(/Lever la retenue de/);
    fireEvent.change(within(confirmation).getByRole('textbox', { name: /Motif/ }), {
      target: { value: 'Décision du Doyen' },
    });
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Lever la retenue' }));
    await waitFor(() => expect(posts(calls, `/retenues/${id(801)}/lever`)).toEqual([{ motif: 'Décision du Doyen' }]));
  });
});
