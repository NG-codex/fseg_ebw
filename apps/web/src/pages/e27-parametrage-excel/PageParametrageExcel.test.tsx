import type { LotImportVue, RapportParametrage } from '@fseg/contrats';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderWithProviders, testMoi } from '../../test/render';
import { PageParametrageExcel } from './PageParametrageExcel';

// Test data only.
const compteurs = { creations: 0, modifications: 0, desactivations: 0, inchangees: 0, erreurs: 0 };
const rapport = (partiel: Partial<RapportParametrage>): RapportParametrage => ({
  versionModele: '1',
  annee: { id: 'a1', libelle: '2026-2027' },
  totaux: { ...compteurs, creations: 1, erreurs: 1, feuilles: 2, lignes: 2 },
  validationsDemandees: ['JEU_REGLES'],
  applicable: false,
  feuilles: [
    {
      feuille: 'MATIERES',
      nom: 'Matières',
      fonction: 'F-03',
      statut: 'TRAITEE',
      compteurs: { ...compteurs, creations: 1, erreurs: 1 },
      lignes: [
        { ligne: 5, cle: 'L1 / UE11 / M1', statut: 'CREATION', differences: [], erreurs: [] },
        {
          ligne: 7,
          cle: 'L1 / UE11 / M2',
          statut: 'ERREUR',
          differences: [{ champ: 'credits', ancienne: '3', nouvelle: '4' }],
          erreurs: [{ colonne: 'Crédits', message: 'Les crédits ne peuvent plus changer.' }],
        },
      ],
    },
    { feuille: 'COMPTES', nom: 'Comptes', fonction: 'F-52', statut: 'IGNOREE', compteurs, lignes: [] },
  ],
  ...partiel,
});
const lot = (partiel: Partial<LotImportVue>): LotImportVue => ({
  id: 'l1',
  type: 'PARAMETRAGE',
  matiereId: null,
  nomFichier: 'parametrage.xlsx',
  statut: 'ANALYSE',
  auteur: 'M. Agent',
  creeLe: '2026-12-04T09:42:00.000Z',
  valideLe: null,
  lignes: 2,
  acceptees: 1,
  rejetees: 1,
  entetes: [],
  correspondance: {},
  champsAttendus: [],
  manquants: [],
  tacheId: null,
  parametrage: rapport({}),
  details: [],
  ...partiel,
});
const annees = [{ id: 'a1', libelle: '2026-2027', statut: 'OUVERTE' }];

describe('É-27 Settings by Excel file', () => {
  it('offers the template, the upload and the history to an account with F-71 E', async () => {
    mockApi({
      'GET /moi': testMoi({ 'F-71': ['E', 'L'], 'F-03': ['E', 'L'] }),
      'GET /annees': annees,
      'GET /imports': [
        lot({
          id: 'l0',
          statut: 'VALIDE',
          parametrage: rapport({ totaux: { ...compteurs, creations: 3, modifications: 2, feuilles: 1, lignes: 5 } }),
        }),
      ],
    });
    renderWithProviders(<PageParametrageExcel />, { url: '/parametrage/fichier' });

    expect(
      await screen.findByRole('button', { name: 'Télécharger le modèle (.xlsx)' }, { timeout: 10_000 }),
    ).toBeEnabled();
    expect(screen.getByText('Recharger le fichier rempli')).toBeInTheDocument();
    expect(await screen.findByText('Appliqué : 5 éléments')).toBeInTheDocument();
    // Without F-49 E, the teachers sheet will be ignored: the card says so before the download.
    const enseignants = screen.getByLabelText('Enseignants').closest('span')!;
    expect(
      within(enseignants).getByText('Vous ne pouvez pas la modifier : elle sera ignorée au rechargement'),
    ).toBeInTheDocument();
  }, 40_000); // the whole page (template card, upload, history) renders slowly on a loaded machine

  it('previews the workbook: coloured columns, first real rows, empty sheets, then the rest of the rows', async () => {
    const apercu = {
      annee: '2026-2027',
      feuilles: [
        {
          feuille: 'UE',
          nom: 'UE',
          colonnes: [
            { libelle: 'Formation', nature: 'liste', obligatoire: true },
            { libelle: 'Code', nature: 'obligatoire', obligatoire: true },
            { libelle: 'Intitulé (anglais)', nature: 'facultative', obligatoire: false },
            { libelle: 'Contrôle', nature: 'calculee', obligatoire: false },
          ],
          total: 7,
          lignes: [['L1 SEG', 'UE11', '', '']],
        },
        {
          feuille: 'REGLES',
          nom: 'Règles',
          colonnes: [{ libelle: 'Paramètre', nature: 'obligatoire', obligatoire: true }],
          total: 0,
          lignes: [],
        },
      ],
    };
    const calls = mockApi({
      'GET /moi': testMoi({ 'F-71': ['L'] }),
      'GET /annees': annees,
      'GET /imports': [],
      'GET /parametrage/modele/apercu': apercu,
    });
    renderWithProviders(<PageParametrageExcel />, { url: '/parametrage/fichier' });
    const table = await screen.findByRole('table', { name: 'Aperçu de la feuille UE' }, { timeout: 10_000 });
    expect(within(table).getByRole('columnheader', { name: 'Formation' })).toHaveAttribute('data-type', 'liste');
    expect(within(table).getByRole('columnheader', { name: 'Code' })).toHaveAttribute('data-type', 'obligatoire');
    expect(within(table).getByText('UE11')).toBeInTheDocument();
    expect(screen.getByText('… et 6 autres lignes dans le fichier.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Règles (0)' }));
    expect(await screen.findByText('Feuille vide : vous la remplirez dans Excel.')).toBeInTheDocument();
    const url = calls.mock.calls
      .map(([u]) => new URL(String(u), 'http://localhost'))
      .find((u) => u.pathname === '/api/v1/parametrage/modele/apercu')!;
    expect(url.searchParams.get('contenu')).toBe('ACTUEL');
    expect(url.searchParams.get('feuilles')).toBeNull(); // every sheet: server default
  });

  it('hides the upload from a read-only account', async () => {
    mockApi({ 'GET /moi': testMoi({ 'F-71': ['L'] }), 'GET /annees': annees, 'GET /imports': [] });
    renderWithProviders(<PageParametrageExcel />, { url: '/parametrage/fichier' });
    expect(await screen.findByText("Aucun classeur n'a encore été chargé.")).toBeInTheDocument();
    expect(screen.queryByText('Charger un modèle rempli')).not.toBeInTheDocument();
  }, 40_000);

  it('shows the analysis by sheet and refuses to apply a workbook with errors', async () => {
    mockApi({ 'GET /moi': testMoi({ 'F-71': ['E', 'L'] }), 'GET /annees': annees, 'GET /imports/l1': lot({}) });
    renderWithProviders(<PageParametrageExcel />, { url: '/parametrage/fichier?lot=l1' });

    const erreur = (await screen.findByText('L1 / UE11 / M2')).closest('tr')!;
    expect(within(erreur).getByText('Crédits : Les crédits ne peuvent plus changer.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Comptes : ignorée – droit manquant' })).toBeDisabled();
    expect(screen.getByText('Jeu de règles')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Appliquer le paramétrage' })).toBeDisabled();
    expect(screen.getByText("Corrigez l'erreur dans le fichier, puis rechargez-le.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Erreurs (1)' }));
    expect(screen.queryByText('L1 / UE11 / M1')).not.toBeInTheDocument();
  });

  it('applies a workbook without error once the analysis is checked', async () => {
    const sansErreur = rapport({ applicable: true, totaux: { ...compteurs, creations: 1, feuilles: 1, lignes: 1 } });
    let courant = lot({ parametrage: sansErreur });
    const api = mockApi({
      'GET /moi': testMoi({ 'F-71': ['E', 'L'] }),
      'GET /annees': annees,
      'GET /imports/l1': () => courant,
      'POST /imports/l1/executer': () => (courant = { ...courant, statut: 'VALIDE' }),
    });
    renderWithProviders(<PageParametrageExcel />, { url: '/parametrage/fichier?lot=l1' });

    const appliquer = await screen.findByRole('button', { name: 'Appliquer le paramétrage' });
    expect(appliquer).toBeDisabled();
    fireEvent.click(screen.getByLabelText("J'ai vérifié l'analyse"));
    fireEvent.click(appliquer);
    expect(await screen.findByText('Paramétrage appliqué')).toBeInTheDocument();
    expect(api.mock.calls.some(([u, i]) => String(u).endsWith('/imports/l1/executer') && i?.method === 'POST')).toBe(
      true,
    );
  });
});
