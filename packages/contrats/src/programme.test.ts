import { describe, expect, it } from 'vitest';
import { AcquisCreationSchema, AjoutDetteSchema, GenerationProgrammesSchema, RetraitLigneSchema } from './programme.js';

describe('programme et acquis (É-22)', () => {
  it('génération : une formation ou une année', () => {
    expect(GenerationProgrammesSchema.safeParse({}).success).toBe(false);
    expect(GenerationProgrammesSchema.safeParse({ annee: '00000000-0000-4000-8000-000000000000' }).success).toBe(true);
  });

  it('dette : motif et référence du PV ; retrait : mode', () => {
    const d = {
      matiereId: '00000000-0000-4000-8000-000000000000',
      motif: 'Dette fixée par le jury',
      referencePv: 'PV',
    };
    expect(AjoutDetteSchema.safeParse(d).success).toBe(true);
    expect(AjoutDetteSchema.safeParse({ ...d, referencePv: '' }).success).toBe(false);
    expect(RetraitLigneSchema.safeParse({ motif: 'Matière suivie ailleurs', mode: 'SUPPRIMER' }).success).toBe(false);
  });

  it('acquis historique : code en majuscules, notes sur 20, année « AAAA-AAAA »', () => {
    const a = { niveau: 'MATIERE', code: 'eco101', anneeLibelle: '2024-2025', noteFinale: '12.5', referencePv: 'PV-1' };
    expect(AcquisCreationSchema.parse(a)).toMatchObject({ code: 'ECO101', noteFinale: '12.5' });
    expect(AcquisCreationSchema.safeParse({ ...a, noteFinale: '21' }).success).toBe(false);
    expect(AcquisCreationSchema.safeParse({ ...a, anneeLibelle: '2024' }).success).toBe(false);
  });
});
