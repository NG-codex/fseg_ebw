import { Decimal } from 'decimal.js';
import { describe, expect, it } from 'vitest';
import { arrondir, calculerNoteFinale, calculerNoteTd, noteTdReprise, statutMatiere, verifierNote } from './notes.js';
import type { ReglesCalcul } from './types.js';

const D = (v: Decimal.Value) => new Decimal(v);
const r = {
  td: { presenceMax: 8, controleContinuMax: 12, ccSeulMax: 20 },
  arrondi: { decimales: 2, mode: 'HALF_UP' as const },
  seuilValidation: { matiere: '10', ue: '10' },
};
const reprise = (tdMatiereReprise: ReglesCalcul['redoublement']['tdMatiereReprise']) => ({
  redoublement: { conserveAcquis: 'UE_ET_MATIERE' as const, tdMatiereReprise },
});
const valeur = (v: ReturnType<typeof calculerNoteTd>) => (v.ok ? v.valeur.toFixed(2) : v.code);

describe('RG-01 note de TD', () => {
  it('RG-01 PRESENCE_ET_CC : présence + contrôle continu, sans arrondi', () => {
    expect(valeur(calculerNoteTd({ presence: D('5.25'), cc: D('7.40') }, 'PRESENCE_ET_CC', r))).toBe('12.65');
  });

  it('RG-01 CC_SEUL : contrôle continu sur 20, présence ignorée', () => {
    expect(valeur(calculerNoteTd({ presence: null, cc: D('13.5') }, 'CC_SEUL', r))).toBe('13.50');
    expect(valeur(calculerNoteTd({ presence: null, cc: D('20.5') }, 'CC_SEUL', r))).toBe('HORS_BAREME');
  });

  it('RG-01 bornes : présence > 8, contrôle continu > 12 ou négatif → HORS_BAREME', () => {
    expect(valeur(calculerNoteTd({ presence: D('8.5'), cc: D(5) }, 'PRESENCE_ET_CC', r))).toBe('HORS_BAREME');
    expect(valeur(calculerNoteTd({ presence: D(8), cc: D('12.25') }, 'PRESENCE_ET_CC', r))).toBe('HORS_BAREME');
    expect(valeur(calculerNoteTd({ presence: D(-1), cc: D(5) }, 'PRESENCE_ET_CC', r))).toBe('HORS_BAREME');
    expect(valeur(calculerNoteTd({ presence: D(8), cc: D(12) }, 'PRESENCE_ET_CC', r))).toBe('20.00');
  });

  it('RG-06 TD absent ou incomplet → NOTE_MANQUANTE', () => {
    expect(valeur(calculerNoteTd(undefined, 'PRESENCE_ET_CC', r))).toBe('NOTE_MANQUANTE');
    expect(valeur(calculerNoteTd({ presence: null, cc: D(5) }, 'PRESENCE_ET_CC', r))).toBe('NOTE_MANQUANTE');
    expect(valeur(calculerNoteTd({ presence: D(5), cc: null }, 'PRESENCE_ET_CC', r))).toBe('NOTE_MANQUANTE');
  });

  it('RG-01 verifierNote donne le motif du rejet', () => {
    expect(verifierNote(D(21), 20, "note d'examen")).toEqual({
      ok: false,
      code: 'HORS_BAREME',
      detail: "note d'examen 21 hors de [0 ; 20]",
    });
  });
});

describe('RG-21 TD d’une matière reprise', () => {
  const nouvelle = calculerNoteTd({ presence: D(4), cc: D(6) }, 'PRESENCE_ET_CC', r); // 10
  const sans = calculerNoteTd(undefined, 'PRESENCE_ET_CC', r);
  const horsBareme = calculerNoteTd({ presence: D(9), cc: D(6) }, 'PRESENCE_ET_CC', r);

  it('RG-21 REFAIT : la nouvelle note, obligatoire', () => {
    expect(valeur(noteTdReprise(nouvelle, D(14), reprise('REFAIT')))).toBe('10.00');
    expect(valeur(noteTdReprise(sans, D(14), reprise('REFAIT')))).toBe('NOTE_MANQUANTE');
  });

  it('RG-21 CONSERVE : la note reportée, même si une nouvelle note existe', () => {
    expect(valeur(noteTdReprise(nouvelle, D(14), reprise('CONSERVE')))).toBe('14.00');
    expect(valeur(noteTdReprise(nouvelle, null, reprise('CONSERVE')))).toBe('NOTE_MANQUANTE');
  });

  it('RG-21 MEILLEURE : la meilleure des deux ; sans nouvelle note, la reportée', () => {
    expect(valeur(noteTdReprise(nouvelle, D(14), reprise('MEILLEURE')))).toBe('14.00');
    expect(valeur(noteTdReprise(nouvelle, D(8), reprise('MEILLEURE')))).toBe('10.00');
    expect(valeur(noteTdReprise(sans, D(14), reprise('MEILLEURE')))).toBe('14.00');
    expect(valeur(noteTdReprise(nouvelle, null, reprise('MEILLEURE')))).toBe('10.00');
    expect(valeur(noteTdReprise(sans, null, reprise('MEILLEURE')))).toBe('NOTE_MANQUANTE');
    expect(valeur(noteTdReprise(horsBareme, D(14), reprise('MEILLEURE')))).toBe('HORS_BAREME');
  });
});

describe('RG-02 à RG-04 note finale', () => {
  const m7030 = { poidsEe: D(70), poidsTd: D(30), poidsTpe: D(0) };

  it('RG-04 arrondi HALF_UP à deux décimales : 9,995 → 10,00 ; 9,994 → 9,99', () => {
    expect(arrondir(D('9.995'), r).toFixed(2)).toBe('10.00');
    expect(arrondir(D('9.994'), r).toFixed(2)).toBe('9.99');
    expect(arrondir(D('9.995'), { arrondi: { decimales: 1, mode: 'HALF_UP' } }).toFixed(1)).toBe('10.0');
  });

  it('RG-02 pondération de la matière, TPE compris', () => {
    const m = { poidsEe: D(60), poidsTd: D(30), poidsTpe: D(10) };
    // 0,6 × 10 + 0,3 × 15 + 0,1 × 12 = 6 + 4,5 + 1,2
    expect(calculerNoteFinale(m, { examen: D(10), td: D(15), tpe: D(12) }, r).toFixed(2)).toBe('11.70');
  });

  it('RG-03 TD et TPE sans poids : non demandés (valent 0)', () => {
    const m = { poidsEe: D(100), poidsTd: D(0), poidsTpe: D(0) };
    expect(calculerNoteFinale(m, { examen: D('12.25'), td: null, tpe: null }, r).toFixed(2)).toBe('12.25');
    expect(calculerNoteFinale(m7030, { examen: D(10), td: D(15), tpe: null }, r).toFixed(2)).toBe('11.50');
  });

  it('RG-65 mode SIMPLE : (examen + TD) / 2, sans poids, arrondi une seule fois', () => {
    // 70/30 : pondéré 0,70 × 12 + 0,30 × 15 = 12,90 ; simple (12 + 15) / 2 = 13,50.
    expect(calculerNoteFinale(m7030, { examen: D(12), td: D(15), tpe: null }, r, 'PONDERE').toFixed(2)).toBe('12.90');
    expect(calculerNoteFinale(m7030, { examen: D(12), td: D(15), tpe: null }, r, 'SIMPLE').toFixed(2)).toBe('13.50');
    expect(calculerNoteFinale(m7030, { examen: D('9.33'), td: D('13.75'), tpe: null }, r, 'SIMPLE').toFixed(2)).toBe(
      '11.54',
    );
    // HALF_UP à la fin : (10 + 10,01) / 2 = 10,005 → 10,01.
    expect(calculerNoteFinale(m7030, { examen: D(10), td: D('10.01'), tpe: null }, r, 'SIMPLE').toFixed(2)).toBe(
      '10.01',
    );
  });

  it('RG-65 mode SIMPLE : matière sans TD → note d’examen seule ; TD absent compté 0 ; TPE pris s’il a un poids', () => {
    const sansTd = { poidsEe: D(100), poidsTd: D(0), poidsTpe: D(0) };
    expect(calculerNoteFinale(sansTd, { examen: D('12.25'), td: D(18), tpe: null }, r, 'SIMPLE').toFixed(2)).toBe(
      '12.25',
    );
    expect(calculerNoteFinale(m7030, { examen: D(12), td: null, tpe: null }, r, 'SIMPLE').toFixed(2)).toBe('6.00');
    const avecTpe = { poidsEe: D(60), poidsTd: D(30), poidsTpe: D(10) };
    expect(calculerNoteFinale(avecTpe, { examen: D(10), td: D(15), tpe: D(14) }, r, 'SIMPLE').toFixed(2)).toBe('13.00');
    expect(calculerNoteFinale(avecTpe, { examen: D(10), td: D(15), tpe: null }, r, 'SIMPLE').toFixed(2)).toBe('8.33');
  });

  it('RG-05 statut de la matière : seuil inclus ; sans note, ABSENT ou INCOMPLET', () => {
    expect(statutMatiere(D(10), 'INCOMPLET', r)).toBe('VALIDE');
    expect(statutMatiere(D('9.99'), 'INCOMPLET', r)).toBe('NON_VALIDE');
    expect(statutMatiere(null, 'ABSENT', r)).toBe('ABSENT');
    expect(statutMatiere(null, 'INCOMPLET', r)).toBe('INCOMPLET');
  });
});
