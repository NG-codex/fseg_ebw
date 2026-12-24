import type { LotImportVue, TypeImportDisponible } from '@fseg/contrats';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi, type MockResponses } from '../test/render';
import { AssistantImport } from './AssistantImport';

const LOT = '00000000-0000-4000-8000-0000000000c1';
const ANNEE = '00000000-0000-4000-8000-000000000001';

const apercu = (matricule: string, noms: string) => ({
  matricule,
  noms,
  prenoms: 'Test',
  dateNaissance: '2005-06-12',
  niveau: 'L1',
  specialite: null,
  statutInscription: 'REDOUBLANT' as const,
});

const lotAnalyse = (extra: Partial<LotImportVue> = {}): LotImportVue => ({
  id: LOT,
  type: 'ETUDIANTS',
  matiereId: null,
  nomFichier: 'reprise.xlsx',
  statut: 'ANALYSE',
  auteur: 'AGENT Test',
  creeLe: '2026-12-11T09:00:00.000Z',
  valideLe: null,
  lignes: 3,
  acceptees: 2,
  rejetees: 1,
  entetes: ['MATRICULE', 'NOM', 'DATE_NAISS'],
  correspondance: { '0': 'matricule', '1': 'noms', '2': 'dateNaissance' },
  champsAttendus: [
    { champ: 'matricule', obligatoire: true, libelle: 'Matricule' },
    { champ: 'noms', obligatoire: true, libelle: 'Noms' },
    { champ: 'dateNaissance', obligatoire: true, libelle: 'Date de naissance' },
  ],
  manquants: [],
  tacheId: null,
  parametrage: null,
  details: [
    {
      ligne: 2,
      statut: 'ACCEPTEE',
      apercu: apercu('T1EM0001A', 'UN'),
      motifs: [],
      avertissements: [],
      differences: [],
    },
    {
      ligne: 3,
      statut: 'REJETEE',
      apercu: apercu('T1EM0002A', 'DEUX'),
      motifs: ['Matricule déjà utilisé'],
      avertissements: [],
      differences: [],
    },
    {
      ligne: 4,
      statut: 'ACCEPTEE',
      apercu: apercu('T1EM0003A', 'TROIS'),
      motifs: [],
      avertissements: [],
      differences: [],
    },
  ],
  ...extra,
});

function Harness({ types }: { types: TypeImportDisponible[] }) {
  const [type, setType] = useState<TypeImportDisponible>('ETUDIANTS');
  const [lotId, setLotId] = useState<string | null>(null);
  return (
    <AssistantImport
      types={types}
      type={type}
      onTypeChange={setType}
      lotId={lotId}
      onLotChange={setLotId}
      anneeId={ANNEE}
    />
  );
}

function setup(responses: MockResponses = {}, types: TypeImportDisponible[] = ['ETUDIANTS']) {
  const calls: { key: string; body: unknown }[] = [];
  const track = (key: string, value: unknown) => (body: unknown) => {
    calls.push({ key, body });
    return value;
  };
  mockApi({
    'GET /moi': testMoi({ 'F-07': ['E', 'L'] }),
    'POST /imports': track('POST /imports', lotAnalyse()),
    [`GET /imports/${LOT}`]: lotAnalyse(),
    [`POST /imports/${LOT}/correspondance`]: track('correspondance', lotAnalyse()),
    [`POST /imports/${LOT}/executer`]: track(
      'executer',
      lotAnalyse({ statut: 'VALIDE', valideLe: '2026-12-11T09:05:00.000Z' }),
    ),
    ...responses,
  });
  renderWithProviders(<Harness types={types} />);
  return { calls };
}

const deposer = (nom = 'reprise.xlsx', taille = 1000) => {
  const file = new File(['x'.repeat(taille)], nom);
  fireEvent.change(screen.getByLabelText('Choisir le fichier à importer'), { target: { files: [file] } });
};

// Generous timeout: the Mantine dropdowns are slow on a loaded workstation.
describe('AssistantImport (É-05)', { timeout: 30_000 }, () => {
  it('offers only the types the account may import', () => {
    setup();
    expect(screen.getByRole('radio', { name: "Étudiants de l'ancienne application" })).toBeChecked();
    expect(screen.queryByRole('radio', { name: 'Notes de TD' })).not.toBeInTheDocument();
  });

  it('refuses a file that is neither Excel nor CSV before sending it', () => {
    const { calls } = setup();
    deposer('photo.png');
    expect(screen.getByText(/n'est ni un classeur Excel/)).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('shows the preview with accepted and rejected lines and their motif, without writing (criterion 1)', async () => {
    const { calls } = setup();
    deposer();
    await screen.findByText('T1EM0002A');
    expect(calls.map((c) => c.key)).toEqual(['POST /imports']);
    const rejetee = screen.getByText('T1EM0002A').closest('tr')!;
    expect(within(rejetee).getByText('Rejetée')).toBeInTheDocument();
    expect(within(rejetee).getByText('Matricule déjà utilisé')).toBeInTheDocument();
    expect(within(rejetee).getByText('Redoublant')).toBeInTheDocument();
    expect(screen.getByText(/3 lignes :/)).toBeInTheDocument();
  });

  it('imports only once the preview is checked', async () => {
    const { calls } = setup();
    deposer();
    const bouton = await screen.findByRole('button', { name: 'Importer les 2 lignes' });
    expect(bouton).toBeDisabled();
    fireEvent.click(screen.getByLabelText("J'ai vérifié l'aperçu"));
    fireEvent.click(screen.getByRole('button', { name: 'Importer les 2 lignes' }));
    await waitFor(() => expect(calls.map((c) => c.key)).toContain('executer'));
  });

  it('sends the whole mapping, by column index, when a column is ignored', async () => {
    const { calls } = setup({
      [`GET /imports/${LOT}`]: lotAnalyse({ manquants: [] }),
    });
    deposer();
    await screen.findByText('T1EM0001A');
    const champ = screen.getByRole('textbox', { name: 'Champ pour la colonne DATE_NAISS' });
    fireEvent.click(champ);
    await waitFor(() => expect(document.getElementById(champ.getAttribute('aria-controls') ?? '')).not.toBeNull());
    const liste = document.getElementById(champ.getAttribute('aria-controls')!)!;
    fireEvent.click(within(liste).getByRole('option', { name: /Ignorer cette colonne/, hidden: true }));
    await waitFor(() =>
      expect(calls.find((c) => c.key === 'correspondance')?.body).toEqual({
        correspondance: { '0': 'matricule', '1': 'noms' },
      }),
    );
  });
});
