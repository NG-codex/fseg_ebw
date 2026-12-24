import { describe, expect, it } from 'vitest';
import {
  AcquisCreationSchema,
  AjoutDetteSchema,
  GenerationProgrammesSchema,
  ListeParcoursRequeteSchema,
  ListeParcoursSchema,
  PvAcquisSchema,
  PvAValiderSchema,
  RetraitLigneSchema,
} from './programme.js';

describe('programme et acquis (É-22)', () => {
  it('génération : une formation, une année ou un niveau de l’année', () => {
    expect(GenerationProgrammesSchema.safeParse({}).success).toBe(false);
    const id = '00000000-0000-4000-8000-000000000000';
    expect(GenerationProgrammesSchema.safeParse({ niveau: id }).success).toBe(false);
    expect(GenerationProgrammesSchema.safeParse({ annee: id, niveau: id }).success).toBe(true);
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

  it('validation groupée des acquis : année et référence du PV exigées', () => {
    expect(PvAcquisSchema.safeParse({ anneeLibelle: '2024-2025', referencePv: ' PV-1 ' }).data).toEqual({
      anneeLibelle: '2024-2025',
      referencePv: 'PV-1',
    });
    expect(PvAcquisSchema.safeParse({ anneeLibelle: '2024-2025', referencePv: ' ' }).success).toBe(false);
    expect(
      PvAValiderSchema.safeParse({ anneeLibelle: '2024-2025', referencePv: 'PV-1', acquis: 3, etudiants: 1 }).success,
    ).toBe(true);
  });

  it('liste par niveau : niveau par code ou identifiant, année facultative ; aucune note dans la réponse', () => {
    expect(ListeParcoursRequeteSchema.parse({ niveau: ' L1 ' })).toEqual({ niveau: 'L1' });
    expect(ListeParcoursRequeteSchema.safeParse({ annee: 'x' }).success).toBe(false);
    expect(ListeParcoursRequeteSchema.safeParse({ langue: 'de' }).success).toBe(false);
    const vide = {
      annee: { id: 'a', libelle: '2026-2027' },
      niveaux: [],
      niveau: null,
      compteurs: { redoublants: 0, dettes: 0, passages: 0, aValider: 0 },
      limitesDettes: { maxUe: null, maxCredits: null },
      redoublants: [],
      dettes: [],
      passages: [],
    };
    expect(ListeParcoursSchema.safeParse(vide).success).toBe(true);
    expect(Object.keys(ListeParcoursSchema.shape.redoublants.element.shape)).not.toContain('noteFinale');
  });
});
