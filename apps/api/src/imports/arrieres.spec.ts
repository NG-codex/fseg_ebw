import { analyserLigneArriere, CHAMPS_ARRIERES, type ContexteArrieres } from './arrieres.js';
import { champsManquants, proposerCorrespondance } from './correspondance.js';
import type { Cellule } from './lecture-fichier.js';

const ENTETES = [
  'MATRICULE',
  'ANNÉE DUE',
  'NIVEAU',
  'SPÉCIALITÉ',
  'RESTE DÛ',
  'BANQUE',
  'MONTANT PAYÉ',
  'N° DU REÇU',
  'DATE',
];
const correspondance = proposerCorrespondance(ENTETES, CHAMPS_ARRIERES);
const droits = { semestre1Min: 25000, total: 50000 } as never;

const ctx = (): ContexteArrieres => ({
  annee: { libelle: '2026-2027' },
  annees: new Map([
    ['2025-2026', { droits, formations: new Map([['L1|SEG', { id: 'f1', libelle: 'L1 SEG' }]]) }],
    ['2024-2025', { droits, formations: new Map([['L1|SEG', { id: 'f0', libelle: 'L1 SEG' }]]) }],
    ['2026-2027', null],
  ]),
  etudiants: new Map([
    ['24EM0001A', { id: 'e1', noms: 'ABENA', prenoms: 'Marie', annees: new Set(['2024-2025']) }],
    ['26EM0001A', { id: 'e2', noms: 'BELLA', prenoms: 'Paul', annees: new Set<string>() }],
  ]),
  recus: new Set(['CCA BANK|R-UTILISE']),
});
const vus = () => ({ annees: new Map<string, number>(), recus: new Map<string, number>() });
const lire = (cellules: Cellule[], v = vus(), n = 2) => analyserLigneArriere(n, cellules, correspondance, ctx(), v);
const cles = (l: ReturnType<typeof lire>) => l.motifs.map((m) => m.cle.replace('erreurs.imports.ligne.', ''));

describe('import ARRIERES (É-05, RG-42, DA-83)', () => {
  it('reconnaît les colonnes du modèle ; une colonne DATE se rattache au reçu', () => {
    expect(correspondance[8]).toBe('dateDu1');
    expect(champsManquants(correspondance, CHAMPS_ARRIERES)).toEqual([]);
  });

  it('première tranche payée : inscription passée et reçu ; rien de payé : aucun reçu', () => {
    const l = lire(['24em0001a', '2025/2026', 'Licence 1', 'SEG', '25 000', null, 25000, 'R-1', '10/10/2025']);
    expect(l.motifs).toEqual([]);
    expect(l).toMatchObject({ statut: 'ACCEPTEE', etudiantId: 'e1', formationId: 'f1', anneeLibelle: '2025-2026' });
    expect(l.paiement).toMatchObject({ tranche: 1, montant: 25000, numeroRecu: 'R-1', banque: 'CCA Bank' });
    expect(l.apercu.arriere).toEqual({ anneeLibelle: '2025-2026', paye: 25000, montantDu: 25000 });
    const rien = lire(['24EM0001A', '2025-2026', 'L1', 'SEG', 50000, null, null, null, null]);
    expect([rien.statut, rien.paiement]).toEqual(['ACCEPTEE', null]);
  });

  it.each<[string, Cellule[], string[]]>([
    [
      'cellules vides',
      [null, null, null, null, null, null, null, null, null],
      ['matriculeVide', 'champObligatoire', 'champObligatoire', 'champObligatoire', 'champObligatoire'],
    ],
    ['étudiant inconnu', ['99EM0001A', '2025-2026', 'L1', 'SEG', 50000, null, null, null, null], ['matriculeInconnu']],
    [
      'année absente de l’application',
      ['24EM0001A', '2020-2021', 'L1', 'SEG', 50000, null, null, null, null],
      ['anneeInconnue'],
    ],
    ['année en cours', ['24EM0001A', '2026-2027', 'L1', 'SEG', 50000, null, null, null, null], ['anneeNonAnterieure']],
    [
      'étudiant entré cette année',
      ['26EM0001A', '2025-2026', 'L1', 'SEG', 50000, null, null, null, null],
      ['arriereNouvelEtudiant'],
    ],
    [
      'déjà inscrit cette année-là',
      ['24EM0001A', '2024-2025', 'L1', 'SEG', 50000, null, null, null, null],
      ['arriereDejaInscrit'],
    ],
    [
      'formation inconnue',
      ['24EM0001A', '2025-2026', 'L1', 'XYZ', 50000, null, null, null, null],
      ['formationInconnue'],
    ],
    [
      'reste dû différent du solde',
      ['24EM0001A', '2025-2026', 'L1', 'SEG', 20000, null, null, null, null],
      ['arriereIncoherent'],
    ],
    [
      'reste dû illisible',
      ['24EM0001A', '2025-2026', 'L1', 'SEG', 'beaucoup', null, null, null, null],
      ['montantIllisible'],
    ],
    ['droits soldés', ['24EM0001A', '2025-2026', 'L1', 'SEG', 0, null, 50000, 'R-2', '10/10/2025'], ['arriereSolde']],
    [
      'payé sans numéro ni date',
      ['24EM0001A', '2025-2026', 'L1', 'SEG', 25000, null, 25000, null, null],
      ['recuManquant', 'datePaiementManquante'],
    ],
    [
      'date illisible',
      ['24EM0001A', '2025-2026', 'L1', 'SEG', 25000, null, 25000, 'R-3', '31/02/2025'],
      ['dateIllisible'],
    ],
    [
      'montant payé illisible',
      ['24EM0001A', '2025-2026', 'L1', 'SEG', 25000, null, 'x', 'R-3', '10/10/2025'],
      ['montantIllisible'],
    ],
    [
      'reçu d’un autre montant',
      ['24EM0001A', '2025-2026', 'L1', 'SEG', 40000, null, 10000, 'R-4', '10/10/2025'],
      ['montantDroits'],
    ],
    [
      'reçu déjà en base',
      ['24EM0001A', '2025-2026', 'L1', 'SEG', 25000, null, 25000, 'R-utilise', '10/10/2025'],
      ['recuDejaUtilise'],
    ],
  ])('rejette : %s', (_cas, cellules, attendus) => {
    const l = lire(cellules);
    expect(cles(l)).toEqual(attendus);
    expect([l.statut, l.signature, l.etudiantId]).toEqual(['REJETEE', 'REJETEE', undefined]);
  });

  it('même étudiant et même année deux fois, même reçu deux fois', () => {
    const v = vus();
    const ligne: Cellule[] = ['24EM0001A', '2025-2026', 'L1', 'SEG', 25000, null, 25000, 'R-9', '10/10/2025'];
    expect(lire(ligne, v).statut).toBe('ACCEPTEE');
    expect(cles(lire(ligne, v, 3))).toEqual(['arriereDouble', 'recuDouble']);
  });
});
