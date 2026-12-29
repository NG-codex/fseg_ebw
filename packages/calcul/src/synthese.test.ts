import { describe, expect, it } from 'vitest';
import { Decimal } from 'decimal.js';
import { moyennePonderee, pourcentageCredits, syntheseAnneeReprise } from './synthese.js';

const r = { arrondi: { decimales: 2, mode: 'HALF_UP' as const } };
const d = (v: string) => new Decimal(v);

describe('synthèse de l’année et du cycle', () => {
  it('RG-16 moyenne annuelle : moyennes des deux semestres pondérées par leurs crédits, arrondie à la fin', () => {
    // (30 × 12,10 + 30 × 11,45) / 60 = 11,775 → 11,78 (maquette PV-annuel, ABANDA Christelle)
    expect(
      moyennePonderee(
        [
          { credits: d('30'), moyenne: d('12.10') },
          { credits: d('30'), moyenne: d('11.45') },
        ],
        r,
      )?.toFixed(2),
    ).toBe('11.78');
    // Crédits inégaux : (24 × 10 + 36 × 12) / 60 = 11,20
    expect(
      moyennePonderee(
        [
          { credits: d('24'), moyenne: d('10') },
          { credits: d('36'), moyenne: d('12') },
        ],
        r,
      )?.toFixed(2),
    ).toBe('11.20');
  });

  it('RG-16 moyenne annuelle non calculée : semestre sans moyenne, aucune part ou aucun crédit', () => {
    expect(
      moyennePonderee(
        [
          { credits: d('30'), moyenne: d('12') },
          { credits: d('30'), moyenne: null },
        ],
        r,
      ),
    ).toBeNull();
    expect(moyennePonderee([], r)).toBeNull();
    expect(moyennePonderee([{ credits: d('0'), moyenne: d('12') }], r)).toBeNull();
  });

  it('RG-38 moyenne du cycle : moyennes annuelles pondérées par les crédits de chaque année', () => {
    // (60 × 11,20 + 60 × 12,05 + 60 × 13,10) / 180 = 12,1166… → 12,12 (maquette PV-cycle, BELINGA Rose)
    const annees = ['11.20', '12.05', '13.10'].map((m) => ({ credits: d('60'), moyenne: d(m) }));
    expect(moyennePonderee(annees, r)?.toFixed(2)).toBe('12.12');
  });

  it('RG-38 pourcentage des crédits capitalisés, à une décimale', () => {
    expect(pourcentageCredits(d('50'), d('60'))?.toFixed(1)).toBe('83.3');
    expect(pourcentageCredits(d('170'), d('180'))?.toFixed(1)).toBe('94.4');
    expect(pourcentageCredits(d('60'), d('60'))?.toFixed(1)).toBe('100.0');
    expect(pourcentageCredits(d('10'), d('0'))).toBeNull();
  });
});

describe('RG-38 année reprise : acquis historiques validés (RG-26)', () => {
  const ue = (code: string, note: string | null, credits: string | null) => ({
    niveau: 'UE' as const,
    code,
    codeUe: null,
    noteFinale: note === null ? null : d(note),
    creditsAcquis: credits === null ? null : d(credits),
  });
  const matiere = (code: string, codeUe: string | null, note: string, credits: string) => ({
    niveau: 'MATIERE' as const,
    code,
    codeUe,
    noteFinale: d(note),
    creditsAcquis: d(credits),
  });

  it('RG-38 année reprise complète : crédits sommés, moyenne des notes pondérée par les crédits', () => {
    // (6 × 12 + 3 × 15) / 9 = 13,00 ; la matière M1 de l'UE U1 acquise n'est pas comptée deux fois.
    const a = syntheseAnneeReprise(
      [ue('U1', '12', '6'), matiere('M1', 'U1', '11', '3'), matiere('M2', null, '15', '3')],
      d('9'),
      r,
    );
    expect(a.creditsAcquis.toFixed()).toBe('9');
    expect(a.moyenne?.toFixed(2)).toBe('13.00');
  });

  it('RG-38 année reprise incomplète, sans note ou sans crédits requis : crédits seuls, sans moyenne', () => {
    const partielle = syntheseAnneeReprise([ue('U1', '12', '6')], d('9'), r);
    expect(partielle.creditsAcquis.toFixed()).toBe('6');
    expect(partielle.moyenne).toBeNull();
    expect(syntheseAnneeReprise([ue('U1', null, '9')], d('9'), r).moyenne).toBeNull();
    expect(syntheseAnneeReprise([ue('U1', '12', null)], d('0'), r).creditsAcquis.toFixed()).toBe('0');
    expect(syntheseAnneeReprise([ue('U1', '12', '9')], null, r).moyenne).toBeNull();
    const vide = syntheseAnneeReprise([], d('9'), r);
    expect(vide.creditsAcquis.toFixed()).toBe('0');
    expect(vide.moyenne).toBeNull();
  });
});
