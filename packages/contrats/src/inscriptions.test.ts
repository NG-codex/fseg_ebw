import { describe, expect, it } from 'vitest';
import {
  AutorisationsRequeteSchema,
  DecisionMotiveeSchema,
  MoratoireCreationSchema,
  MoratoiresRequeteSchema,
  ValidationSchema,
} from './inscriptions.js';

const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? [] : r.error!.issues.map((i) => i.message);

describe('contrats des autorisations (É-08)', () => {
  it('AutorisationsRequeteSchema : semestre 1 ou 2, converti depuis la chaîne de la requête', () => {
    expect(AutorisationsRequeteSchema.parse({ semestre: '2', niveau: 'L1' })).toMatchObject({
      semestre: 2,
      niveau: 'L1',
    });
    expect(AutorisationsRequeteSchema.safeParse({ semestre: '3' }).success).toBe(false);
    expect(AutorisationsRequeteSchema.safeParse({ semestre: '1', annee: 'pas-un-uuid' }).success).toBe(false);
  });
});

describe('contrats des moratoires (É-25, RG-29)', () => {
  const valide = {
    referenceDecision: 'DEC-FSEG-2026-091',
    dateDecision: '2026-10-15',
    echeance: '2026-12-31',
    semestres: [1],
    montantDiffere: 25000,
    motif: 'Décision du Doyen',
  };

  it('MoratoireCreationSchema : décision complète acceptée, dates converties', () => {
    const m = MoratoireCreationSchema.parse(valide);
    expect(m.dateDecision).toBeInstanceOf(Date);
    expect(m.semestres).toEqual([1]);
  });

  it('MoratoireCreationSchema : référence, semestres, montant, échéance et date future contrôlés', () => {
    expect(messages(MoratoireCreationSchema.safeParse({ ...valide, referenceDecision: 'AB' }))).toContain(
      'erreurs.moratoire.reference',
    );
    expect(messages(MoratoireCreationSchema.safeParse({ ...valide, semestres: [] }))).toContain(
      'erreurs.moratoire.semestres',
    );
    expect(messages(MoratoireCreationSchema.safeParse({ ...valide, montantDiffere: 0 }))).toContain(
      'erreurs.moratoire.montant',
    );
    expect(messages(MoratoireCreationSchema.safeParse({ ...valide, echeance: '2026-10-01' }))).toContain(
      'erreurs.moratoire.echeance',
    );
    expect(
      messages(MoratoireCreationSchema.safeParse({ ...valide, dateDecision: '2099-01-01', echeance: '2099-02-01' })),
    ).toContain('erreurs.moratoire.dateFuture');
  });

  it('DecisionMotiveeSchema et ValidationSchema : motif obligatoire, version facultative', () => {
    expect(DecisionMotiveeSchema.safeParse({ motif: 'Pièces justificatives absentes', version: 2 }).success).toBe(true);
    expect(DecisionMotiveeSchema.safeParse({ motif: 'court' }).success).toBe(false);
    expect(ValidationSchema.parse(undefined)).toEqual({});
    expect(ValidationSchema.safeParse({ version: 'x' }).success).toBe(false);
  });

  it('MoratoiresRequeteSchema : statut parmi ceux de l’écran, dont « en attente »', () => {
    expect(MoratoiresRequeteSchema.safeParse({ statut: 'EN_ATTENTE' }).success).toBe(true);
    expect(MoratoiresRequeteSchema.safeParse({ statut: 'INCONNU' }).success).toBe(false);
  });
});
