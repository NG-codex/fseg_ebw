import type { Moi, ResultatsMatiere, ResultatsUe } from '@fseg/contrats';
import { configure, fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageResultats } from './PageResultats';

configure({ asyncUtilTimeout: 20_000 });

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const S = id(10);
const F = id(2);
const UE = id(300);
const ANNEE = {
  id: id(1),
  libelle: '2026-2027',
  dateDebut: '2026-10-01T00:00:00.000Z',
  dateFin: '2027-09-30T00:00:00.000Z',
  statut: 'OUVERTE',
};
const execution = {
  id: id(50),
  numero: 1,
  reference: 'CALC-2027-0001',
  date: '2027-01-20T14:32:00.000Z',
  auteur: 'M. Ndongo',
};
const stat = (referenceId: string, inscrits: number, presents: number, valides: number, tauxReussite: string) => ({
  referenceId,
  inscrits,
  presents,
  valides,
  tauxReussite,
  tranches: [],
});

const matiere = (n: number, code: string): ResultatsMatiere['matieres'][number] => ({
  id: id(200 + n),
  code,
  intitule: `Matière ${code}`,
  credits: '6',
  avecTd: true,
  ue: { id: UE, code: 'ECO1401', intitule: 'Économie fondamentale' },
  formation: { id: F, intitule: 'Licence 1 · SEG' },
});

const ligneMatiere = (n: number, matiereId: string, notes: Partial<ResultatsMatiere['lignes'][number]>) => ({
  inscriptionId: id(500 + n),
  matricule: `26EM00${n}A`,
  nomsPrenoms: n === 1 ? 'ABENA Jean' : 'EKANI NDONGO Paul',
  redoublant: false,
  formationId: F,
  matiereId,
  typeLigne: 'COURANTE' as const,
  dispensee: false,
  numeroAnonymat: null,
  noteTd: null,
  noteTpe: null,
  noteExamen: null,
  noteExamenDeliberee: null,
  noteCalculee: null,
  noteDeliberee: null,
  decision: null,
  statut: null,
  credits: '6',
  creditsAcquis: null,
  acquisition: null,
  cote: null,
  mention: null,
  mentionRattrapage: null,
  retenue: false,
  ...notes,
});

const parMatiere: ResultatsMatiere = {
  execution,
  matieres: [matiere(1, 'MAE1406'), matiere(2, 'MIC1402')],
  lignes: [
    ligneMatiere(1, id(201), {
      noteTd: '14',
      noteExamen: '8.71',
      noteCalculee: '9.4',
      noteDeliberee: '10',
      decision: { id: id(700), dateJury: '2027-02-20T09:00:00.000Z', motif: 'Délibération' },
      statut: 'VALIDE',
      acquisition: 'DECISION_JURY',
    }),
    ligneMatiere(1, id(202), { noteExamen: '7', noteCalculee: '8.8', statut: 'VALIDE', acquisition: 'COMPENSATION' }),
  ],
  statistiques: [stat(id(201), 302, 299, 241, '80.6'), stat(id(202), 302, 297, 230, '76.4')],
};

const resultatMatiere = (
  matiereId: string,
  noteCalculee: string,
  statut: 'VALIDE' | 'NON_VALIDE',
  compensee = false,
) => ({
  matiereId,
  noteCalculee,
  noteDeliberee: null,
  statut,
  acquisition: compensee ? ('COMPENSATION' as const) : ('NOTE' as const),
  compensee,
  mentionRattrapage: null,
});

const parUe: ResultatsUe = {
  execution,
  formation: { id: F, intitule: 'Licence 1 · SEG' },
  regleNonDefinie: false,
  ues: [
    {
      id: UE,
      code: 'ECO1401',
      intitule: 'Économie fondamentale',
      credits: '12',
      matieres: [
        { id: id(201), code: 'MAE1406', intitule: 'Macroéconomie', credits: '6' },
        { id: id(202), code: 'MIC1402', intitule: 'Microéconomie I', credits: '6' },
      ],
    },
  ],
  lignes: [
    {
      inscriptionId: id(501),
      matricule: '26EM0014A',
      nomsPrenoms: 'ABENA Jean',
      retenue: true,
      ues: [
        {
          ueId: UE,
          moyenneCalculee: '10.6',
          moyenneDeliberee: null,
          cote: 'C',
          credits: '12',
          creditsAcquis: '12',
          statut: 'VALIDE',
          parDecisionJury: false,
          matieres: [resultatMatiere(id(201), '12.4', 'VALIDE'), resultatMatiere(id(202), '8.8', 'VALIDE', true)],
        },
      ],
      semestre: null,
      annee: null,
    },
    {
      inscriptionId: id(502),
      matricule: '26EM0059A',
      nomsPrenoms: 'EKANI NDONGO Paul',
      retenue: false,
      ues: [
        {
          ueId: UE,
          moyenneCalculee: '8.63',
          moyenneDeliberee: null,
          cote: 'E',
          credits: '12',
          creditsAcquis: '6',
          statut: 'NON_VALIDE',
          parDecisionJury: false,
          matieres: [resultatMatiere(id(201), '10.5', 'VALIDE'), resultatMatiere(id(202), '6.75', 'NON_VALIDE')],
        },
      ],
      semestre: null,
      annee: null,
    },
  ],
  statistiques: [stat(UE, 302, 294, 228, '77.6')],
};

function render(droits: Moi['droits'], url = `/sessions/${S}/resultats`) {
  const calls = mockApi({
    'GET /moi': testMoi({ 'F-01': ['L'], ...droits }),
    'GET /annees': [ANNEE],
    'GET /sessions': [
      {
        id: S,
        anneeId: id(1),
        annee: '2026-2027',
        semestre: 1,
        type: 'NORMALE',
        etat: 'CALCULEE',
        version: 3,
        frise: [],
        historique: [],
        modeCalcul: 'PONDERE',
        actionsPermises: [],
      },
    ],
    [`GET /sessions/${S}/resultats/ue`]: parUe,
    [`GET /sessions/${S}/resultats`]: parMatiere,
  });
  renderWithProviders(<PageResultats />, {
    url,
    pattern: url.startsWith('/sessions') ? '/sessions/:sessionId/resultats' : '/resultats',
  });
  return calls;
}

describe('É-14 Résultats', { timeout: 60_000 }, () => {
  it('shows the engine values of a UE without recomputing them (criterion 1) and the four head counts', async () => {
    render({ 'F-29': ['L'], 'F-30': ['L'] });
    expect(await screen.findByText('UE ECO1401 – Économie fondamentale (12 crédits)')).toBeInTheDocument();
    const table = await screen.findByRole('table');
    expect(screen.getByText('302')).toBeInTheDocument();
    expect(screen.getByText('77,6 %')).toBeInTheDocument();
    // Values as served by the engine: the screen formats them and computes nothing.
    expect(within(table).getByText('10,60')).toBeInTheDocument();
    expect(within(table).getByText('12/12')).toBeInTheDocument();
    expect(within(table).getByText('VC')).toBeInTheDocument();
    expect(within(table).getByText('NV')).toBeInTheDocument();
    expect(within(table).getByText('(C)')).toBeInTheDocument();
    expect(within(table).getByText('Résultats retenus — paiement')).toBeInTheDocument();
    // No input field: results are never typed (invariant 6).
    expect(within(table).queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('by matière: TD, exam and final mark; criterion 2: the deliberated mark keeps the calculated one readable', async () => {
    render({ 'F-29': ['L'] });
    expect(await screen.findByText('MAE1406 – Matière MAE1406 (6 crédits)')).toBeInTheDocument();
    expect(screen.getByText('8,71')).toBeInTheDocument();
    expect(screen.getByLabelText('10,00, Décision du jury du 20/02/2027 (note calculée : 9,40)')).toBeInTheDocument();
    expect(screen.getByText('80,6 %')).toBeInTheDocument();
    // UE and semester views need F-30; printing needs F-41 E.
    expect(screen.queryByRole('radio', { name: 'Par UE' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Imprimer' })).not.toBeInTheDocument();
  });

  it('criterion 3: the matières offered are those served for the account (no formation list without F-02)', async () => {
    const calls = render({ 'F-29': ['L'] });
    await screen.findByText('MAE1406 – Matière MAE1406 (6 crédits)');
    expect(
      calls.mock.calls.some(([u]) => new URL(String(u), 'http://localhost').pathname.endsWith('/formations')),
    ).toBe(false);
  });

  it('prints through the editions screen with the right (F-41 E, by matière)', async () => {
    render({ 'F-29': ['L'], 'F-41': ['E'], 'F-30': ['L'] }, `/sessions/${S}/resultats?matiere=${id(201)}`);
    const imprimer = await screen.findByRole('link', { name: 'Imprimer' });
    expect(imprimer).toHaveAttribute('href', `/editions?type=RESULTATS_MATIERE&session=${S}&matiere=${id(201)}`);
  });

  it('switches to the UE view from the matière list', async () => {
    render({ 'F-29': ['L'], 'F-30': ['L'] }, `/sessions/${S}/resultats?matiere=${id(201)}`);
    await screen.findByText('MAE1406 – Matière MAE1406 (6 crédits)');
    fireEvent.click(screen.getByRole('radio', { name: 'Par UE' }));
    expect(await screen.findByText('UE ECO1401 – Économie fondamentale (12 crédits)')).toBeInTheDocument();
  });

  it('without F-76 the list of the sessions is not asked for (`GET /sessions`, F-76 L)', async () => {
    const calls = render({ 'F-29': ['L'] }, '/resultats');
    expect(await screen.findByText('Choisissez une session.')).toBeInTheDocument();
    const chemins = calls.mock.calls.map(([u]) => new URL(String(u), 'http://localhost').pathname);
    expect(chemins).not.toContain('/api/v1/sessions');
  });

  it('without session, asks to choose one', async () => {
    render({ 'F-76': ['L'], 'F-29': ['L'] }, '/resultats');
    expect(await screen.findByText('Choisissez une session.')).toBeInTheDocument();
    expect(
      await screen.findByText("1 session pour l'année 2026-2027 : choisissez-la pour afficher ses résultats."),
    ).toBeInTheDocument();
  });
});
