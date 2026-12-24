import { analyserLigneAcquis, CHAMPS_ACQUIS, type ContexteAcquis } from './acquis.js';
import { champsManquants, proposerCorrespondance } from './correspondance.js';
import type { InscriptionDette, MatiereDette } from './dettes.js';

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
  dettes: { inscriptions: new Map(), matieres: new Map(), limites: null },
  seuils: { matiere: '10', ue: '10' },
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

describe('colonne RÉSULTAT : matière non validée d’un PV recopié (DA-83, RG-19, RG-22)', () => {
  const avecResultat = proposerCorrespondance(
    ['MATRICULE', 'ANNÉE', 'NIVEAU', 'CODE', 'NOTE', 'RÉSULTAT', 'PV'],
    CHAMPS_ACQUIS,
  );
  const m = (id: string, code: string, extra: Partial<MatiereDette> = {}): MatiereDette => ({
    id,
    code,
    ueId: `ue-${id}`,
    ueCode: `UE-${id}`.toUpperCase(),
    credits: '3',
    formationId: 'f-l1',
    cycleId: 'lic',
    ordre: 1,
    filiereId: 'seg',
    specialiteId: null,
    ...extra,
  });
  const contexte = (i: Partial<InscriptionDette> | null, matieres: MatiereDette[], limites = {}): ContexteAcquis => {
    const parCode = new Map<string, MatiereDette[]>();
    for (const x of matieres) parCode.set(x.code, [...(parCode.get(x.code) ?? []), x]);
    const inscription: InscriptionDette = {
      id: 'i1',
      statut: 'PASSAGE_CONDITIONNEL',
      programmeValide: false,
      formationId: 'f-l2',
      cycleId: 'lic',
      ordre: 2,
      filiereId: 'seg',
      specialiteId: null,
      matieres: new Set(),
      dettes: [],
      ...i,
    };
    return {
      ...ctx(),
      dettes: {
        inscriptions: new Map(i ? [['e1', inscription]] : []),
        matieres: parCode,
        limites: { maxUe: null, maxCredits: null, ...limites },
      },
    };
  };
  const lire = (
    c: ContexteAcquis,
    code: string,
    resultat: string | null,
    note: string | null = null,
    niveau = 'MATIERE',
  ) =>
    analyserLigneAcquis(
      2,
      ['24EM0001A', '2025-2026', niveau, code, note, resultat, 'PV-1'],
      avecResultat,
      c,
      new Map(),
    );

  it('NV pour un passage conditionnel : dette, note facultative, aucun acquis', () => {
    const l = lire(contexte({}, [m('m1', 'ECO101')]), 'eco101', 'nv');
    expect(l.motifs).toEqual([]);
    expect(l.dette).toEqual({ inscriptionId: 'i1', matiereId: 'm1', referencePv: 'PV-1' });
    expect(l.acquis).toBeUndefined();
    expect(l.apercu.acquis.resultat).toBe('NV');
    expect(l.signature).toBe('DETTE|i1|m1');
  });

  it('NV pour un redoublant : reprise d’office de son niveau, rien à écrire ; autre niveau refusé', () => {
    const c = contexte({ statut: 'REDOUBLANT', formationId: 'f-l1', ordre: 1 }, [
      m('m1', 'ECO101'),
      m('m2', 'ECO201', { formationId: 'f-l2', ordre: 2 }),
    ]);
    const l = lire(c, 'ECO101', 'NV', '7');
    expect([l.statut, l.dette, l.acquis]).toEqual(['ACCEPTEE', undefined, undefined]);
    expect(l.avertissements.map((x) => x.cle)).toEqual(['erreurs.imports.ligne.repriseDOffice']);
    expect(lire(c, 'ECO201', 'NV').motifs.map((x) => x.cle)).toEqual(['erreurs.imports.ligne.detteStatut']);
  });

  it.each([
    ['non inscrit cette année', contexte(null, [m('m1', 'ECO101')]), 'erreurs.imports.ligne.matriculeNonInscrit'],
    ['nouveau', contexte({ statut: 'NOUVEAU' }, [m('m1', 'ECO101')]), 'erreurs.imports.ligne.detteStatut'],
    ['programme validé', contexte({ programmeValide: true }, [m('m1', 'ECO101')]), 'erreurs.programme.dejaValide'],
    ['même niveau', contexte({}, [m('m1', 'ECO101', { ordre: 2 })]), 'erreurs.programme.detteNiveau'],
    ['autre cycle', contexte({}, [m('m1', 'ECO101', { cycleId: 'mas' })]), 'erreurs.programme.detteNiveau'],
    [
      'déjà au programme',
      contexte({ matieres: new Set(['m1']) }, [m('m1', 'ECO101')]),
      'erreurs.programme.ligneExistante',
    ],
    ['UE déjà acquise', contexte({}, [m('m1', 'ECO101', { ueCode: 'UE102' })]), 'erreurs.imports.ligne.matiereAcquise'],
    [
      'plafond de crédits',
      contexte({}, [m('m1', 'ECO101')], { maxCredits: 2 }),
      'erreurs.programme.detteLimiteCredits',
    ],
  ])('dette refusée : %s', (_cas, c, cle) => {
    expect(lire(c, 'ECO101', 'NV').motifs.map((x) => x.cle)).toEqual([cle]);
  });

  it('plafond d’UE compté sur tout le fichier', () => {
    const c = contexte({}, [m('m1', 'ECO101'), m('m2', 'ECO102')], { maxUe: 1 });
    expect(lire(c, 'ECO101', 'NV').statut).toBe('ACCEPTEE');
    expect(lire(c, 'ECO102', 'NV').motifs.map((x) => x.cle)).toEqual(['erreurs.programme.detteLimiteUe']);
  });

  it('même code dans plusieurs formations : la spécialité de l’étudiant, sinon refus', () => {
    const deux = [
      m('m1', 'ECO101', { filiereId: 'ges', specialiteId: 'cca' }),
      m('m2', 'ECO101', { filiereId: 'ges', specialiteId: 'mkt' }),
    ];
    const l = lire(contexte({ filiereId: 'ges', specialiteId: 'mkt' }, deux), 'ECO101', 'NV');
    expect(l.dette?.matiereId).toBe('m2');
    expect(lire(contexte({}, deux), 'ECO101', 'NV').motifs.map((x) => x.cle)).toEqual([
      'erreurs.imports.ligne.detteAmbigue',
    ]);
  });

  it('résultat illisible, UE non validée, note sous le seuil sans résultat', () => {
    const c = contexte({}, [m('m1', 'ECO101')]);
    expect(lire(c, 'ECO101', 'peut-être', '12').motifs.map((x) => x.cle)).toEqual([
      'erreurs.imports.ligne.resultatInconnu',
    ]);
    expect(lire(c, 'UE101', 'NV', null, 'UE').motifs.map((x) => x.cle)).toEqual(['erreurs.imports.ligne.detteUe']);
    const vide = lire(c, 'ECO101', null, '8');
    expect([vide.statut, vide.avertissements.map((x) => x.cle)]).toEqual([
      'ACCEPTEE',
      ['erreurs.imports.ligne.noteSousSeuil'],
    ]);
    expect(lire(c, 'ECO101', 'V', '8').avertissements).toEqual([]);
  });
});
