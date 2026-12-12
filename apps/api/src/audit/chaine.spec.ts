import { calculerEmpreinte, canonique, EMPREINTE_INITIALE, type LigneChainee, verifierLignes } from './chaine.js';

function chaine(n: number): LigneChainee[] {
  const lignes: LigneChainee[] = [];
  let precedente = EMPREINTE_INITIALE;
  for (let i = 1; i <= n; i++) {
    const base = {
      id: BigInt(i),
      date: new Date(Date.UTC(2026, 11, 11, 10, 0, i)),
      utilisateurId: 'u1',
      action: 'NOTE_EXAMEN_CORRIGEE',
      objet: 'NoteExamen',
      objetId: `n${i}`,
      ancienneValeur: { note: '9.5', version: i },
      nouvelleValeur: { version: i + 1, note: '10' },
      motif: 'Erreur de report sur la fiche',
      empreintePrecedente: precedente,
    };
    const empreinte = calculerEmpreinte(base);
    lignes.push({ ...base, empreinte });
    precedente = empreinte;
  }
  return lignes;
}

describe('C17, DA-20 : journal d’audit chaîné', () => {
  it('une chaîne intacte est valide', () => {
    expect(verifierLignes(chaine(5))).toBeNull();
  });

  it('l’ordre des clés d’une valeur JSON ne change pas l’empreinte (relecture de la base)', () => {
    expect(canonique({ b: 1, a: { d: 2, c: 3 } })).toEqual(canonique({ a: { c: 3, d: 2 }, b: 1 }));
    expect(JSON.stringify(canonique({ b: 1, a: 2 }))).toBe('{"a":2,"b":1}');
  });

  it('une valeur modifiée directement en base est détectée (EMPREINTE)', () => {
    const l = chaine(5);
    l[2] = { ...l[2]!, nouvelleValeur: { version: 4, note: '18' } };
    expect(verifierLignes(l)).toEqual({ id: '3', raison: 'EMPREINTE' });
  });

  it('une ligne supprimée est détectée (CHAINAGE)', () => {
    const l = chaine(5);
    l.splice(1, 1);
    expect(verifierLignes(l)).toEqual({ id: '3', raison: 'CHAINAGE' });
  });

  it('une ligne réécrite avec une empreinte recalculée casse la ligne suivante', () => {
    const l = chaine(5);
    const modifiee = { ...l[1]!, motif: 'autre motif' };
    l[1] = { ...modifiee, empreinte: calculerEmpreinte(modifiee) };
    expect(verifierLignes(l)).toEqual({ id: '3', raison: 'CHAINAGE' });
  });
});
