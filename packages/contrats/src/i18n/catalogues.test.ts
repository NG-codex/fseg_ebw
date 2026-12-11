import { describe, expect, it } from 'vitest';
import fr from './fr.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };

// Liste les clés feuilles d'un catalogue, sous la forme « e11.compteur.sansNote ».
function cles(catalogue: object, prefixe = ''): string[] {
  return Object.entries(catalogue).flatMap(([cle, valeur]) =>
    typeof valeur === 'object' && valeur !== null ? cles(valeur, `${prefixe}${cle}.`) : [`${prefixe}${cle}`],
  );
}

describe('catalogues de textes', () => {
  it('le français et l’anglais ont exactement les mêmes clés', () => {
    expect(cles(en).sort()).toEqual(cles(fr).sort());
  });
});
