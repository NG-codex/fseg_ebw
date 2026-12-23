import { Decimal } from 'decimal.js';
import { describe, expect, it } from 'vitest';
import { listerAdmis, rectifierListe, synthetiserParcours, type CandidatJury, type PeriodeJury } from './jury.js';

import type { TrancheGrilleCalcul } from './types.js';

const D = (v: Decimal.Value) => new Decimal(v);

// Extrait de la grille officielle (RG-27) : assez pour les mentions des exemples.
const GRILLE: TrancheGrilleCalcul[] = [
  { min: '0', cote: 'F', points: '0', mentionFr: 'Échec', mentionEn: 'Failed', abrege: 'E / F' },
  { min: '10', cote: 'C', points: '2', mentionFr: 'Passable', mentionEn: 'Average', abrege: 'P / A' },
  { min: '12', cote: 'B-', points: '2.7', mentionFr: 'Assez-bien', mentionEn: 'Fairly good', abrege: 'AB / FG' },
  { min: '14', cote: 'B+', points: '3.3', mentionFr: 'Bien', mentionEn: 'Good', abrege: 'B / G' },
];
const r = { arrondi: { decimales: 2, mode: 'HALF_UP' as const }, grilleNotation: GRILLE };
const p = (credits: string, acquis: string | null, moyenne: string | null): PeriodeJury => ({
  credits: D(credits),
  creditsAcquis: acquis === null ? null : D(acquis),
  moyenne: moyenne === null ? null : D(moyenne),
});
const an = (...semestres: PeriodeJury[]) => ({ semestres, creditsAcquisAnnee: null });
const candidat = (etudiantId: string, nom: string, periodes: PeriodeJury[]): CandidatJury => ({
  etudiantId,
  nom,
  synthese: synthetiserParcours([an(...periodes)], r),
});

describe('RG-44 synthèse du parcours', () => {
  it('RG-44 année : 30 + 30 crédits acquis, moyennes 12,50 et 11,25 → 100 %, 11,88, Passable, admis', () => {
    const s = synthetiserParcours([an(p('30', '30', '12.50'), p('30', '30', '11.25'))], r);
    expect([s.credits.toFixed(), s.creditsAcquis.toFixed(), s.pourcentage.toFixed(2)]).toEqual(['60', '60', '100.00']);
    expect([s.moyenne?.toFixed(2), s.mentionFr, s.mentionEn, s.admis]).toEqual(['11.88', 'Passable', 'Average', true]);
  });

  it('RG-44 cycle pondéré par les crédits ; 54 crédits sur 60 → 90 %, non admis (A CONFIRMER, Q7)', () => {
    const s = synthetiserParcours([an(p('30', '30', '14')), an(p('30', '24', '9.50'))], r);
    expect([s.pourcentage.toFixed(2), s.moyenne?.toFixed(2), s.mentionFr, s.admis]).toEqual([
      '90.00',
      '11.75',
      'Passable',
      false,
    ]);
  });

  it('RG-44 moyenne non calculée (absence) : pas de moyenne, pas de mention, non admis ; crédits acquis absents = 0', () => {
    const s = synthetiserParcours([an(p('30', null, null), p('30', '30', '15'))], r);
    expect([s.creditsAcquis.toFixed(), s.moyenne, s.mentionFr, s.mentionEn, s.admis]).toEqual([
      '30',
      null,
      null,
      null,
      false,
    ]);
  });

  it('RG-44 bilan de l’année du moteur (décision CREDITS_ANNUELS, RG-13) : 47 crédits portés à 60 → admis', () => {
    const s = synthetiserParcours(
      [{ semestres: [p('30', '30', '11'), p('30', '17', '10')], creditsAcquisAnnee: D(60) }],
      r,
    );
    expect([s.creditsAcquis.toFixed(), s.pourcentage.toFixed(2), s.admis]).toEqual(['60', '100.00', true]);
  });

  it('RG-44 sans période : 0 %, non admis', () => {
    const s = synthetiserParcours([], r);
    expect([s.pourcentage.toFixed(), s.moyenne, s.admis]).toEqual(['0', null, false]);
  });
});

describe('RG-44 listes du jury', () => {
  const candidats = [
    candidat('e1', 'ZOA Paul', [p('60', '60', '12')]),
    candidat('e2', 'ABENA Rose', [p('60', '60', '12')]),
    candidat('e3', 'MBALLA Jean', [p('60', '60', '14.20')]),
    candidat('e4', 'NGONO Luc', [p('60', '48', '9')]),
  ];

  it('RG-44 liste initiale : admis seulement, par ordre de mérite, ex aequo au même rang par ordre alphabétique', () => {
    expect(listerAdmis(candidats)).toEqual([
      { etudiantId: 'e3', rang: 1 },
      { etudiantId: 'e2', rang: 2 },
      { etudiantId: 'e1', rang: 2 },
    ]);
  });

  it('RG-44 liste additive : les étudiants déjà listés par le jury n’y figurent pas', () => {
    const apresRequete = [...candidats.slice(0, 3), candidat('e4', 'NGONO Luc', [p('60', '60', '10.40')])];
    expect(listerAdmis(apresRequete, new Set(['e1', 'e2', 'e3']))).toEqual([{ etudiantId: 'e4', rang: 1 }]);
    expect(listerAdmis(candidats, new Set(['e1', 'e2', 'e3']))).toEqual([]);
  });

  it('RG-44 liste rectificative : retrait d’un non admis ou d’un absent, correction d’une valeur imprimée', () => {
    const signee = [
      { etudiantId: 'e3', pourcentage: '100.00', moyenne: '14.20', mentionFr: 'Bien' },
      { etudiantId: 'e2', pourcentage: '100.00', moyenne: '12.50', mentionFr: 'Assez-bien' },
      { etudiantId: 'e1', pourcentage: '100.00', moyenne: '12.00', mentionFr: 'Passable' },
      { etudiantId: 'e9', pourcentage: '100.00', moyenne: '10.00', mentionFr: 'Passable' },
      { etudiantId: 'e4', pourcentage: '100.00', moyenne: '10.00', mentionFr: 'Passable' },
    ];
    const s = rectifierListe(signee, candidats);
    expect(s).toEqual({ retraits: ['e9', 'e4'], corrections: ['e2', 'e1'] });
    const pourcentage = rectifierListe([{ ...signee[0]!, pourcentage: '90.00' }], candidats);
    expect(pourcentage.corrections).toEqual(['e3']);
  });
});
