import { describe, expect, it } from 'vitest';
import {
  AffectationClotureSchema,
  AffectationCreationSchema,
  AffectationsDecisionSchema,
  AffectationsRequeteSchema,
  EnseignantCreationSchema,
  EnseignantModificationSchema,
  EnseignantsRequeteSchema,
  RepriseAffectationsSchema,
} from './enseignants.js';

const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? [] : r.error!.issues.map((i) => i.message);

const UUID = '6f1c2d4e-8a9b-4c3d-9e8f-0a1b2c3d4e5f';

describe('contrats des enseignants (É-19, F-49)', () => {
  it('EnseignantCreationSchema : identifiant ENS-NNNN, nom en majuscules, téléphone et courriel normalisés', () => {
    expect(
      EnseignantCreationSchema.parse({
        code: 'ens-0142',
        nom: 'Ngono',
        prenoms: 'Paul',
        telephone: '6 77 42 18 09',
        courriel: 'P.Ngono@Exemple.cm',
      }),
    ).toMatchObject({
      code: 'ENS-0142',
      nom: 'NGONO',
      telephone: '+237677421809',
      courriel: 'p.ngono@exemple.cm',
      actif: true,
    });
    expect(messages(EnseignantCreationSchema.safeParse({ code: 'E-1', nom: 'A', prenoms: 'B' }))).toEqual([
      'erreurs.enseignant.code',
    ]);
    expect(
      messages(EnseignantCreationSchema.safeParse({ code: 'ENS-0001', nom: ' ', prenoms: '', courriel: 'x' })),
    ).toEqual(['erreurs.enseignant.nom', 'erreurs.enseignant.prenoms', 'erreurs.enseignant.courriel']);
  });

  it('EnseignantModificationSchema : désactivation, version obligatoire', () => {
    expect(EnseignantModificationSchema.parse({ actif: false, version: 3 })).toEqual({ actif: false, version: 3 });
    expect(EnseignantModificationSchema.safeParse({ actif: false }).success).toBe(false);
  });

  it('EnseignantsRequeteSchema : filtres facultatifs', () => {
    expect(EnseignantsRequeteSchema.parse({ q: 'ngono', actif: 'true' })).toEqual({ q: 'ngono', actif: 'true' });
    expect(EnseignantsRequeteSchema.safeParse({ actif: 'oui' }).success).toBe(false);
  });
});

describe('contrats des affectations (É-19, F-67, RG-40)', () => {
  it('AffectationCreationSchema : rôle, date de début, volume horaire de 0 à 400, extension facultative', () => {
    const a = { matiereId: UUID, enseignantId: UUID, role: 'RESPONSABLE', dateDebut: '2026-10-01' };
    expect(AffectationCreationSchema.parse(a)).toMatchObject({ etendreAuxSpecialites: false });
    expect(messages(AffectationCreationSchema.safeParse({ ...a, volumeHoraire: 500 }))).toEqual([
      'erreurs.affectation.volume',
    ]);
    expect(AffectationCreationSchema.safeParse({ ...a, role: 'TITULAIRE' }).success).toBe(false);
  });

  it('AffectationsDecisionSchema : un refus en lot est motivé', () => {
    expect(AffectationsDecisionSchema.safeParse({ ids: [UUID], decision: 'VALIDER' }).success).toBe(true);
    expect(messages(AffectationsDecisionSchema.safeParse({ ids: [UUID], decision: 'REFUSER' }))).toEqual([
      'erreurs.motif.tropCourt',
    ]);
    expect(
      AffectationsDecisionSchema.safeParse({ ids: [UUID], decision: 'REFUSER', motif: 'Enseignant indisponible' })
        .success,
    ).toBe(true);
    expect(AffectationsDecisionSchema.safeParse({ ids: [], decision: 'VALIDER' }).success).toBe(false);
  });

  it('clôture, reprise et filtres', () => {
    expect(
      AffectationClotureSchema.parse({ dateFin: '2027-01-15', motif: 'Remplacement en cours d’année' }).dateFin,
    ).toBeInstanceOf(Date);
    expect(AffectationClotureSchema.safeParse({ dateFin: '2027-01-15', motif: 'court' }).success).toBe(false);
    expect(RepriseAffectationsSchema.safeParse({ anneeSource: UUID, anneeCible: UUID }).success).toBe(true);
    expect(AffectationsRequeteSchema.safeParse({ statut: 'VALIDEE', annee: UUID }).success).toBe(true);
    expect(AffectationsRequeteSchema.safeParse({ statut: 'SUPPRIMEE' }).success).toBe(false);
  });
});
