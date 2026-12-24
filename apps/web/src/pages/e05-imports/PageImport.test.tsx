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

  it('offers the historical credits import with F-59 E (?type=acquis); the preview shows year, code, mark and report', async () => {
    expect(typeDepuisUrl('acquis')).toBe('ACQUIS_HISTORIQUES');
    const acquis = {
      niveau: 'MATIERE',
      code: 'ECO101',
      anneeLibelle: '2024-2025',
      noteFinale: '12.5',
      resultat: 'V',
      creditsAcquis: null,
      referencePv: 'PV-2025-L1-07',
    };
    mockApi({
      'GET /moi': testMoi({ 'F-59': ['E', 'L'] }),
      [`GET /imports/${LOT}`]: lot(1, {
        id: LOT,
        type: 'ACQUIS_HISTORIQUES',
        nomFichier: 'acquis_2024.xlsx',
        statut: 'ANALYSE',
        valideLe: null,
        lignes: 1,
        acceptees: 1,
        rejetees: 0,
        champsAttendus: [
          { champ: 'code', obligatoire: true, libelle: 'CODE' },
          { champ: 'referencePv', obligatoire: true, libelle: 'RÉFÉRENCE DU PV' },
        ],
        details: [
          {
            ligne: 2,
            statut: 'ACCEPTEE',
            apercu: {
              matricule: '24EM0001A',
              noms: 'ABENA',
              prenoms: 'Marie',
              dateNaissance: null,
              niveau: null,
              specialite: null,
              acquis,
            },
            motifs: [],
            avertissements: [],
            differences: [],
          },
        ],
      }),
    });
    renderWithProviders(<PageImport />, { url: `/imports/nouveau?type=acquis&lot=${LOT}` });
    expect(await screen.findByText('acquis_2024.xlsx')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Acquis et dettes' })).toBeChecked();
    expect(await screen.findByText('ECO101')).toBeInTheDocument();
    expect(screen.getByText('PV-2025-L1-07')).toBeInTheDocument();
  });

  it('offers the arrears import with F-07 E (?type=arrieres); the preview shows the year, amount paid and owed', async () => {
    mockApi({
      'GET /moi': testMoi({ 'F-07': ['E', 'L'] }),
      [`GET /imports/${LOT}`]: lot(1, {
        id: LOT,
        type: 'ARRIERES',
        statut: 'ANALYSE',
        valideLe: null,
        champsAttendus: [{ champ: 'montantDu', obligatoire: true, libelle: 'RESTE DÛ' }],
        details: [
          {
            ligne: 2,
            statut: 'ACCEPTEE',
            apercu: {
              matricule: '24EM0001A',
              noms: 'ABENA',
              prenoms: 'Marie',
              dateNaissance: null,
              niveau: 'L1',
              specialite: 'SEG',
              arriere: { anneeLibelle: '2025-2026', paye: 25000, montantDu: 25000 },
            },
            motifs: [],
            avertissements: [],
            differences: [],
          },
        ],
      }),
    });
    renderWithProviders(<PageImport />, { url: `/imports/nouveau?type=arrieres&lot=${LOT}` });
    expect(await screen.findByRole('radio', { name: 'Arriérés' })).toBeChecked();
    expect(await screen.findByRole('columnheader', { name: 'RESTE DÛ' })).toBeInTheDocument();
    expect(screen.getByText('2025-2026')).toBeInTheDocument();
    expect(screen.getAllByText(/^25.000/)).toHaveLength(2);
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
