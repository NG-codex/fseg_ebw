import { Decimal } from 'decimal.js';
import { describe, expect, it } from 'vitest';
import { empreinte, serialiserCanonique } from './empreinte.js';

describe('A1 empreinte des entrées', () => {
  it('A1 sérialisation canonique : clés triées, undefined omis, Decimal normalisé, listes ordonnées', () => {
    const v = { b: [new Decimal('12.50'), undefined, null, true], a: 'x', c: undefined, d: { z: 1, y: 2 } };
    expect(serialiserCanonique(v)).toBe('{"a":"x","b":["12.5",null,null,true],"d":{"y":2,"z":1}}');
    expect(serialiserCanonique(undefined)).toBe('null');
    expect(serialiserCanonique(new Decimal('1e-7'))).toBe('"0.0000001"');
  });

  it('A1 SHA-256 : mêmes entrées (ordre des clés, écriture des décimaux) → même empreinte', () => {
    const e1 = empreinte({ note: new Decimal('10.50'), id: 'i1' });
    expect(e1).toMatch(/^[0-9a-f]{64}$/);
    expect(empreinte({ id: 'i1', note: new Decimal('10.5') })).toBe(e1);
    expect(empreinte({ id: 'i1', note: new Decimal('10.51') })).not.toBe(e1);
  });
});
