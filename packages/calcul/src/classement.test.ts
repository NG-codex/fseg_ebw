import { Decimal } from 'decimal.js';
import { describe, expect, it } from 'vitest';
import { classer } from './classement.js';

const D = (v: Decimal.Value) => new Decimal(v);
const ligne = (inscriptionId: string, nom: string, moyenne: string | null) => ({
  inscriptionId,
  nom,
  moyenne: moyenne === null ? null : D(moyenne),
});
const vue = (l: ReturnType<typeof classer>) => l.map((x) => `${x.rang} ${x.nom} ${x.moyenne.toFixed(2)}`);

describe('RG-17 classement', () => {
  it('RG-17 E12 : moyennes 14 ; 12 ; 12 ; 11 → rangs 1 ; 2 ; 2 ; 4', () => {
    const l = classer(
      [ligne('a', 'A', '14'), ligne('b', 'B', '12'), ligne('c', 'C', '12'), ligne('d', 'D', '11')],
      'DECROISSANT',
    );
    expect(l.map((x) => x.rang)).toEqual([1, 2, 2, 4]);
  });

  it('RG-17 E30 : ex aequo par ordre alphabétique ; en ordre croissant, 12,10 en tête, rangs de mérite gardés', () => {
    const lignes = [
      ligne('1', 'ZOA', '13.00'),
      ligne('2', 'MBALLA', '14.20'),
      ligne('3', 'NGONO', '12.10'),
      ligne('4', 'ABENA', '13.00'),
    ];
    expect(vue(classer(lignes, 'DECROISSANT'))).toEqual([
      '1 MBALLA 14.20',
      '2 ABENA 13.00',
      '2 ZOA 13.00',
      '4 NGONO 12.10',
    ]);
    expect(vue(classer(lignes, 'CROISSANT'))).toEqual([
      '4 NGONO 12.10',
      '2 ABENA 13.00',
      '2 ZOA 13.00',
      '1 MBALLA 14.20',
    ]);
  });

  it('RG-17 sans moyenne : non classé ; homonymes départagés par identifiant ; accents et casse ignorés', () => {
    const l = classer(
      [ligne('b', 'ÉTOA', '12'), ligne('a', 'etoa', '12'), ligne('c', 'ABA', null), ligne('d', 'EBO', '12')],
      'DECROISSANT',
    );
    expect(l.map((x) => x.inscriptionId)).toEqual(['d', 'a', 'b']);
    expect(l.map((x) => x.rang)).toEqual([1, 1, 1]);
  });
});
