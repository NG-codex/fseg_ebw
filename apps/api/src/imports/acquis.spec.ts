import { analyserLigneAcquis, CHAMPS_ACQUIS, type ContexteAcquis } from './acquis.js';
import { champsManquants, proposerCorrespondance } from './correspondance.js';

const ENTETES = [
  'MATRICULE',
  'NOMS ET PRÉNOMS',
  "ANNÉE D'ACQUISITION",
  'NIVEAU',
  'CODE',
  'NOTE RETENUE',
  'CRÉDITS',
  'RÉFÉRENCE DU PV',
];
const correspondance = proposerCorrespondance(ENTETES, CHAMPS_ACQUIS);

const ctx = (): ContexteAcquis => ({
  etudiants: new Map([['24EM0001A', { id: 'e1', noms: 'ABENA', prenoms: 'Marie' }]]),
  existants: new Map([['e1|UE|UE102', '2023-2024']]),
});

describe('import ACQUIS_HISTORIQUES (É-05, É-22, F-59, RG-26)', () => {
  it('reconnaît les colonnes du modèle et n’en exige aucune autre', () => {
    expect(correspondance).toEqual({
      0: 'matricule',
      1: 'nomsPrenoms',
      2: 'anneeLibelle',
      3: 'niveau',
      4: 'code',
      5: 'noteFinale',
      6: 'creditsAcquis',
      7: 'referencePv',
    });
    expect(champsManquants(correspondance, CHAMPS_ACQUIS)).toEqual([]);
    expect(champsManquants({ 0: 'matricule' }, CHAMPS_ACQUIS)).toEqual([
      'anneeLibelle',
      'niveau',
      'code',
      'noteFinale',
      'referencePv',
    ]);
  });

  it('accepte une ligne complète : acquis en attente de validation, valeurs normalisées', () => {
    const l = analyserLigneAcquis(
      2,
      ['24em0001a', 'ABENA Marie', '2024-2025', 'Matière', 'eco101', '12,5', 4, 'PV-2025-L1-07'],
      correspondance,
      ctx(),
      new Map(),
    );
    expect(l.motifs).toEqual([]);
    expect(l.statut).toBe('ACCEPTEE');
    expect(l.etudiantId).toBe('e1');
    expect(l.acquis).toMatchObject({
      niveau: 'MATIERE',
      code: 'ECO101',
      anneeLibelle: '2024-2025',
      noteFinale: '12.5',
      creditsAcquis: '4',
      referencePv: 'PV-2025-L1-07',
    });
    expect(l.apercu.noms).toBe('ABENA');
    expect(l.signature).toBe('e1|MATIERE|ECO101');
  });

  it('rejette un matricule inconnu, un niveau non reconnu et les champs obligatoires vides', () => {
    const l = analyserLigneAcquis(
      3,
      ['99EM9999Z', null, null, 'SEMESTRE', null, null, null, null],
      correspondance,
      ctx(),
      new Map(),
    );
    expect(l.statut).toBe('REJETEE');
    expect(l.signature).toBe('REJETEE');
    expect(l.motifs.map((m) => m.cle)).toEqual([
      'erreurs.imports.ligne.matriculeInconnu',
      'erreurs.imports.ligne.niveauAcquis',
      'erreurs.imports.ligne.champObligatoire',
      'erreurs.imports.ligne.champObligatoire',
      'erreurs.imports.ligne.champObligatoire',
      'erreurs.imports.ligne.champObligatoire',
    ]);
  });

  it('applique les règles de la saisie à l’écran : note hors barème, année mal écrite, note illisible', () => {
    const horsBareme = analyserLigneAcquis(
      4,
      ['24EM0001A', null, '2024/2025', 'UE', 'UE101', '21', null, 'PV-1'],
      correspondance,
      ctx(),
      new Map(),
    );
    expect(horsBareme.motifs.map((m) => m.cle)).toEqual(['erreurs.annee.libelle', 'erreurs.jeuRegles.noteHorsBareme']);
    const illisible = analyserLigneAcquis(
      5,
      ['24EM0001A', null, '2024-2025', 'UE', 'UE101', 'abc', null, 'PV-1'],
      correspondance,
      ctx(),
      new Map(),
    );
    expect(illisible.motifs.map((m) => m.cle)).toEqual(['erreurs.imports.ligne.noteIllisible']);
    const vide = analyserLigneAcquis(
      6,
      ['24EM0001A', null, '2024-2025', '', 'UE101', '', null, 'PV-1'],
      correspondance,
      ctx(),
      new Map(),
    );
    expect(vide.motifs).toEqual([
      { cle: 'erreurs.imports.ligne.champObligatoire', params: { champ: 'niveau' } },
      { cle: 'erreurs.imports.ligne.champObligatoire', params: { champ: 'noteFinale' } },
    ]);
  });

  it('refuse un acquis déjà présent et un doublon dans le fichier', () => {
    const existant = analyserLigneAcquis(
      6,
      ['24EM0001A', null, '2024-2025', 'UE', 'UE102', '11', null, 'PV-1'],
      correspondance,
      ctx(),
      new Map(),
    );
    expect(existant.motifs).toEqual([
      { cle: 'erreurs.acquis.existant', params: { code: 'UE102', annee: '2023-2024' } },
    ]);
    const vus = new Map<string, number>();
    const ligne = ['24EM0001A', null, '2024-2025', 'UE', 'UE103', '11', '6', 'PV-1'];
    expect(analyserLigneAcquis(7, ligne, correspondance, ctx(), vus).statut).toBe('ACCEPTEE');
    const double = analyserLigneAcquis(8, ligne, correspondance, ctx(), vus);
    expect(double.motifs).toEqual([
      { cle: 'erreurs.imports.ligne.acquisDouble', params: { code: 'UE103', matricule: '24EM0001A', premiere: 7 } },
    ]);
  });

  it('signale une valeur de forme invalide (code trop long)', () => {
    const l = analyserLigneAcquis(
      9,
      ['24EM0001A', null, '2024-2025', 'MATIERE', 'CODE-BEAUCOUP-TROP-LONG', '10', 'x', 'PV-1'],
      correspondance,
      ctx(),
      new Map(),
    );
    expect(l.motifs.map((m) => m.cle)).toEqual(['erreurs.maquette.code', 'erreurs.maquette.credits']);
  });
});
