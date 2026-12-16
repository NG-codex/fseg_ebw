import { enNote, niveauEtudiant, noteExamenEssai, noteTdEssai, numerosAnonymat, part } from './essai-notes.js';

const MATRICULES = Array.from({ length: 300 }, (_, i) => `26EM${String(i + 1).padStart(4, '0')}A`);

describe("notes fictives du jeu d'essai", () => {
  it('enNote : quarts de point entiers vers une note sur 20, bornée de 0 à 20', () => {
    expect(enNote(0)).toBe('0.00');
    expect(enNote(51)).toBe('12.75');
    expect(enNote(80)).toBe('20.00');
    expect(enNote(95)).toBe('20.00');
    expect(enNote(-3)).toBe('0.00');
  });

  it('déterministes : même graine, même note', () => {
    expect(noteExamenEssai('26EM0001A', 'ECO1401', 'S1')).toEqual(noteExamenEssai('26EM0001A', 'ECO1401', 'S1'));
    expect(niveauEtudiant('26EM0002A')).toBe(niveauEtudiant('26EM0002A'));
    expect(part('S2|td|ECO1401')).toBe(part('S2|td|ECO1401'));
  });

  it('notes d’examen variées, au barème, avec quelques absents', () => {
    const tirages = MATRICULES.map((m) => noteExamenEssai(m, 'ECO1401', 'S1'));
    const notes = tirages.flatMap((t) => (t.absent ? [] : [Number(t.note)]));
    const absents = tirages.length - notes.length;
    expect(absents).toBeGreaterThan(0);
    expect(absents).toBeLessThan(30);
    expect(notes.every((n) => n >= 0 && n <= 20 && Number.isInteger(n * 4))).toBe(true);
    expect(notes.some((n) => n < 10)).toBe(true);
    expect(notes.some((n) => n >= 12)).toBe(true);
  });

  it('notes de TD dans les bornes du jeu de règles, présence absente en contrôle continu seul', () => {
    for (const m of MATRICULES.slice(0, 50)) {
      const avec = noteTdEssai(m, 'ECO1401', { presenceMax: 5, controleContinuMax: 15 });
      expect(Number(avec.presenceParticipation)).toBeLessThanOrEqual(5);
      expect(Number(avec.presenceParticipation)).toBeGreaterThanOrEqual(3);
      expect(Number(avec.controleContinu)).toBeLessThanOrEqual(15);
      const seul = noteTdEssai(m, 'ECO1401', { presenceMax: null, controleContinuMax: 20 });
      expect(seul.presenceParticipation).toBeUndefined();
      expect(Number(seul.controleContinu)).toBeLessThanOrEqual(20);
    }
  });

  it('numéros d’anonymat : un par étudiant, sur quatre chiffres, sans suivre l’ordre alphabétique', () => {
    const numeros = numerosAnonymat('S1|ECO1401', MATRICULES.slice(0, 80));
    expect(new Set(numeros.values()).size).toBe(80);
    expect([...numeros.values()].every((n) => /^\d{4}$/.test(n) && Number(n) >= 1 && Number(n) <= 80)).toBe(true);
    expect(numeros.get(MATRICULES[0]!)).not.toBe('0001');
    expect(numerosAnonymat('S1|ECO1401', [...MATRICULES.slice(0, 80)].reverse())).toEqual(numeros);
  });
});
