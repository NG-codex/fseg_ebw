import type { LotImportVue } from '@fseg/contrats';
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageHistoriqueImports } from './PageHistoriqueImports';
import { PageImport } from './PageImport';
import { typeDepuisUrl } from './typesImport';

const LOT = '00000000-0000-4000-8000-0000000000c1';

const lot = (n: number, extra: Partial<LotImportVue> = {}): LotImportVue => ({
  id: `00000000-0000-4000-8000-0000000000d${n}`,
  type: 'ETUDIANTS',
  matiereId: null,
  nomFichier: `fichier_${n}.xlsx`,
  statut: 'VALIDE',
  auteur: 'AGENT Test',
  creeLe: '2026-12-11T09:00:00.000Z',
  valideLe: '2026-12-11T09:05:00.000Z',
  lignes: 10,
  acceptees: 9,
  rejetees: 1,
  entetes: [],
  correspondance: {},
  champsAttendus: [],
  manquants: [],
  tacheId: null,
  parametrage: null,
  details: [],
  ...extra,
});

describe('É-05 Imports', { timeout: 30_000 }, () => {
  it('reads the type from the URL, aliases included (reprise SYGETU)', () => {
    expect(typeDepuisUrl('reprise-sygetu')).toBe('ETUDIANTS');
    expect(typeDepuisUrl('notes_td')).toBe('NOTES_TD');
    expect(typeDepuisUrl('MAQUETTE')).toBeNull();
    expect(typeDepuisUrl(null)).toBeNull();
  });

  it('offers only the types the account may write, preselects ?type= (F-07 E, F-17 E)', async () => {
    mockApi({ 'GET /moi': testMoi({ 'F-07': ['E', 'L'], 'F-17': ['E', 'L'] }) });
    renderWithProviders(<PageImport />, { url: '/imports/nouveau?type=reprise' });
    expect(await screen.findByRole('radio', { name: "Étudiants de l'ancienne application" })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Notes de TD' })).not.toBeChecked();
    expect(screen.getByRole('heading', { name: 'Importer un fichier' })).toBeInTheDocument();
  });

  it('reopens a batch from ?lot= (resumed analysis)', async () => {
    mockApi({
      'GET /moi': testMoi({ 'F-07': ['E', 'L'] }),
      [`GET /imports/${LOT}`]: lot(1, { id: LOT, nomFichier: 'reprise_test.xlsx', statut: 'ANALYSE', valideLe: null }),
    });
    renderWithProviders(<PageImport />, { url: `/imports/nouveau?type=ETUDIANTS&lot=${LOT}` });
    expect(await screen.findByText('reprise_test.xlsx')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: "Étudiants de l'ancienne application" })).toBeChecked();
  });

  it('history: lists the batches with their status and filters by type from the URL', async () => {
    const spy = mockApi({
      'GET /moi': testMoi({ 'F-07': ['E', 'L'] }),
      'GET /imports': [lot(1, { nomFichier: 'reprise_test.xlsx' }), lot(2, { statut: 'ABANDONNE', valideLe: null })],
    });
    renderWithProviders(<PageHistoriqueImports />, { url: '/imports?type=sygetu' });
    expect(await screen.findByText('reprise_test.xlsx')).toBeInTheDocument();
    expect(within(screen.getByText('reprise_test.xlsx').closest('tr')!).getByText('Importé')).toBeInTheDocument();
    expect(within(screen.getByText('fichier_2.xlsx').closest('tr')!).getByText('Abandonné')).toBeInTheDocument();
    expect(screen.getByText(/^2 imports déposés\./)).toBeInTheDocument();
    await waitFor(() =>
      expect(
        spy.mock.calls.some(([u]) => String(u).includes('/imports?') && String(u).includes('type=ETUDIANTS')),
      ).toBe(true),
    );
    expect(screen.getByRole('link', { name: /Nouvel import/ })).toHaveAttribute('href', '/imports/nouveau');
  });

  it('history: "Nouvel import" hidden without any import right in writing', async () => {
    mockApi({ 'GET /moi': testMoi({ 'F-07': ['L'] }), 'GET /imports': [lot(1, { nomFichier: 'reprise_test.xlsx' })] });
    renderWithProviders(<PageHistoriqueImports />, { url: '/imports' });
    expect(await screen.findByText('reprise_test.xlsx')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Nouvel import/ })).not.toBeInTheDocument();
  });
});
