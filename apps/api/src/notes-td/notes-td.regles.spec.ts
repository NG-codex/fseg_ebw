import { conditionRemplie, lireNote } from './notes-td.regles.js';

describe('règles des notes de TD', () => {
  it('lireNote : virgule ou point, deux décimales au plus ; null si vide, undefined si illisible', () => {
    expect(lireNote(6.5)).toBe('6.5');
    expect(lireNote(13.499999999)).toBe('13.5');
    expect(lireNote(' 13,5 ')).toBe('13.5');
    expect(lireNote('12')).toBe('12');
    expect(lireNote(null)).toBeNull();
    expect(lireNote(undefined)).toBeNull();
    expect(lireNote('')).toBeNull();
    expect(lireNote('  ')).toBeNull();
    expect(lireNote('10.555')).toBeUndefined();
    expect(lireNote('-2')).toBeUndefined();
    expect(lireNote('abs')).toBeUndefined();
    expect(lireNote(new Date())).toBeUndefined();
  });

  it('conditionRemplie : jeuRegles.x = true|false, fausse sinon', () => {
    expect(conditionRemplie('jeuRegles.saisieTdParEnseignant = true', { saisieTdParEnseignant: true })).toBe(true);
    expect(conditionRemplie('jeuRegles.saisieTdParEnseignant = true', { saisieTdParEnseignant: false })).toBe(false);
    expect(conditionRemplie('jeuRegles.a = false', { a: false })).toBe(true);
    expect(conditionRemplie('jeuRegles.a = true', null)).toBe(false);
    expect(conditionRemplie('autre chose', { a: true })).toBe(false);
  });
});
