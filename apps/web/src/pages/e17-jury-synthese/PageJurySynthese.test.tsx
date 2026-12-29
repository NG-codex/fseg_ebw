import type { JuryVue, ListeJuryVue, Moi } from '@fseg/contrats';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageJurySynthese } from './PageJurySynthese';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ANNEE = {
  id: id(1),
  libelle: '2026-2027',
  dateDebut: '2026-10-01T00:00:00.000Z',
  dateFin: '2027-09-30T00:00:00.000Z',
  statut: 'OUVERTE',
};

const liste = (extra: Partial<ListeJuryVue> = {}): ListeJuryVue => ({
  id: id(20),
  juryId: id(10),
  numero: 1,
  nature: 'INITIALE',
  statut: 'BROUILLON',
  dateListe: '2027-09-17T00:00:00.000Z',
  motif: null,
  listePrecedenteId: null,
  lignes: [
    {
      rang: 1,
      etudiantId: id(30),
      matricule: '26EM0118C',
      nomsPrenoms: 'MBARGA Solange',
      pourcentage: '100.00',
      moyenne: '14.25',
      mention: 'Bien',
      mentionEn: 'Good',
    },
  ],
  retraits: [],
  resultatsRetenus: 2,
  acquisEnAttente: ['24EM0002A'],
  aValider: false,
  validee: null,
  signee: null,
  creePar: 'AGENT Test',
  creeLe: '2027-09-17T08:00:00.000Z',
  ...extra,
});

const jury = (listes: ListeJuryVue[]): JuryVue => ({
  id: id(10),
  anneeId: id(1),
  portee: 'NIVEAU',
  intitule: 'Licence académique L1',
  sessionId: id(5),
  formations: [{ id: id(6), libelle: 'L1 SEG' }],
  dateJury: '2027-09-17T00:00:00.000Z',
  dateSessionExamen: '2027-07-31T00:00:00.000Z',
  presidentNom: null,
  creePar: 'AGENT Test',
  creeLe: '2027-09-17T08:00:00.000Z',
  listes,
});

const LENT = { timeout: 10_000 };

function setup(droits: Moi['droits'], listes: ListeJuryVue[]) {
  mockApi({ 'GET /moi': testMoi(droits), 'GET /annees': [ANNEE], 'GET /jurys': [jury(listes)] });
  renderWithProviders(<PageJurySynthese />, { url: '/jurys' });
}

describe('É-17 Jury de synthèse (RG-44, F-41, F-43)', { timeout: 60_000 }, () => {
  it('shows the board, its draft list with the preview, and the actions of F-43 E', async () => {
    setup({ 'F-01': ['L'], 'F-41': ['E'], 'F-43': ['E'] }, [liste()]);
    fireEvent.click(await screen.findByText('Licence académique L1', {}, LENT));
    expect(await screen.findByRole('button', { name: 'Créer un jury' })).toBeInTheDocument();
    expect(screen.getByText('Brouillon')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Déposer le signé' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Éditer le PDF' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Aperçu' }));
    const apercu = (await screen.findByText('MBARGA Solange')).closest('table')!;
    expect(within(apercu).getByText('26EM0118C')).toBeInTheDocument();
    expect(within(apercu).getByText('14,25')).toBeInTheDocument();
    expect(screen.getByText('2 étudiant(s) écarté(s) : résultats retenus')).toBeInTheDocument();
    expect(screen.getByText(/en attente de validation par le responsable des examens.*24EM0002A/)).toBeInTheDocument();
  });

  it('read only with F-43 L; a signed list offers its signed PDF; validation of a corrective list with F-43 V', async () => {
    setup({ 'F-01': ['L'], 'F-43': ['V'] }, [
      liste({
        statut: 'SIGNEE',
        signee: { par: 'AGENT Test', le: '2027-09-18T08:00:00.000Z', empreinte: 'a'.repeat(64) },
      }),
      liste({ id: id(21), numero: 2, nature: 'RECTIFICATIVE', aValider: true, motif: 'Erreur de report' }),
    ]);
    fireEvent.click(await screen.findByText('Licence académique L1', {}, LENT));
    expect(await screen.findByRole('button', { name: 'PDF signé' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Valider' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Créer un jury' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Déposer le signé' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Éditer le PDF' })).not.toBeInTheDocument();
  });
});
