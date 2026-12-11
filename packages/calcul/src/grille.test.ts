import { Decimal } from 'decimal.js';
import { describe, expect, it } from 'vitest';
import { apprecier, calculerMgp } from './grille.js';
import type { TrancheGrilleCalcul } from './types.js';

const D = (v: Decimal.Value) => new Decimal(v);

// Grille officielle (règles de gestion § 1, RG-27).
const GRILLE: TrancheGrilleCalcul[] = [
  ['0', 'F', '0', 'Échec', 'Failed', 'E / F'],
  ['6', 'E', '0', 'Échec', 'Failed', 'E / F'],
  ['7', 'D', '1', 'Insuffisant', 'Poor', 'I / P'],
  ['8', 'D+', '1.3', 'Insuffisant', 'Poor', 'I / P'],
  ['9', 'C-', '1.7', 'Insuffisant', 'Poor', 'I / P'],
  ['10', 'C', '2', 'Passable', 'Average', 'P / A'],
  ['11', 'C+', '2.3', 'Passable', 'Average', 'P / A'],
  ['12', 'B-', '2.7', 'Assez-bien', 'Fairly good', 'AB / FG'],
  ['13', 'B', '3', 'Assez-bien', 'Fairly good', 'AB / FG'],
  ['14', 'B+', '3.3', 'Bien', 'Good', 'B / G'],
  ['15', 'A-', '3.7', 'Bien', 'Good', 'B / G'],
  ['16', 'A', '3.8', 'Très bien', 'Very good', 'TB / VG'],
  ['18', 'A+', '4', 'Excellent', 'Excellent', 'Ex'],
].map(([min, cote, points, mentionFr, mentionEn, abrege]) => ({
  min: min as string,
  cote: cote as string,
  points: points as string,
  mentionFr: mentionFr as string,
  mentionEn: mentionEn as string,
  abrege: abrege as string,
}));

const r = { arrondi: { decimales: 2, mode: 'HALF_UP' as const }, grilleNotation: GRILLE };
const cote = (n: Decimal.Value, g: TrancheGrilleCalcul[] = GRILLE) => apprecier(D(n), g).cote;

describe('RG-27 grille de notation', () => {
  it('RG-27 E22 : grille de test, tranche du plus grand minimum ≤ note (13,25 → C ; 10,00 → D ; 9,99 → F)', () => {
    const grille = (['0:F', '10:D', '12:C', '14:B', '16:A'] as const).map((t) => {
      const [min, c] = t.split(':') as [string, string];
      return { min, cote: c, points: '0', mentionFr: c, mentionEn: c, abrege: c };
    });
    expect(cote('13.25', grille)).toBe('C');
    expect(cote('10.00', grille)).toBe('D');
    expect(cote('9.99', grille)).toBe('F');
  });

  it('RG-27 A3 bis : cas limites de la grille officielle (10,00 → C ; 17,99 → A ; 18,00 → A+ ; 7 → D)', () => {
    expect(cote('10.00')).toBe('C');
    expect(cote('9.99')).toBe('C-');
    expect(cote('17.99')).toBe('A');
    expect(cote('18.00')).toBe('A+');
    expect(cote('20')).toBe('A+');
    expect(cote('7')).toBe('D');
    expect(cote('6.99')).toBe('E');
    expect(cote('0')).toBe('F');
    expect(apprecier(D('12.15'), GRILLE)).toEqual({
      cote: 'B-',
      points: D('2.7'),
      mentionFr: 'Assez-bien',
      mentionEn: 'Fairly good',
      abrege: 'AB / FG',
    });
  });

  it('RG-27 note hors de la grille → erreur', () => {
    expect(() => apprecier(D(-1), GRILLE)).toThrow('hors de la grille');
  });

  it('RG-27 relevé de SYGETU : UE 13,47 / 10,13 / 12,83 / 12,17 à 15 crédits → MGP 2,60', () => {
    const ues = ['13.47', '10.13', '12.83', '12.17'].map((m) => ({ credits: D(15), moyenne: D(m) }));
    expect(calculerMgp(ues, r)?.toFixed(2)).toBe('2.60');
  });

  it('RG-27 MGP non calculée si une UE est sans moyenne ou sans crédits', () => {
    expect(
      calculerMgp(
        [
          { credits: D(6), moyenne: D(12) },
          { credits: D(6), moyenne: null },
        ],
        r,
      ),
    ).toBeNull();
    expect(calculerMgp([], r)).toBeNull();
  });
});
