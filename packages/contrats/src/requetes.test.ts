import { describe, expect, it } from 'vitest';
import { RequeteCreationSchema, RequeteSchema, RequeteTraitementSchema, RequetesFiltreSchema } from './requetes.js';

const id = '00000000-0000-4000-8000-000000000001';
const motif = 'Note de TD absente du relevé';

describe('requêtes (É-16)', () => {
  it('enregistrement : identifiants et motif obligatoires', () => {
    expect(RequeteCreationSchema.safeParse({ inscriptionId: id, sessionId: id, matiereId: id, motif }).success).toBe(
      true,
    );
    expect(
      RequeteCreationSchema.safeParse({ inscriptionId: id, sessionId: id, matiereId: id, motif: 'x' }).success,
    ).toBe(false);
  });

  it('filtres facultatifs', () => {
    expect(RequetesFiltreSchema.parse({ statut: 'RECUE' })).toEqual({ statut: 'RECUE' });
    expect(RequetesFiltreSchema.safeParse({ statut: 'AUTRE' }).success).toBe(false);
  });

  it('traitement : décision, motif, version et note proposée', () => {
    expect(RequeteTraitementSchema.parse({ version: 1, decision: 'FONDEE', motif, nouvelleNote: '12,5' })).toEqual({
      version: 1,
      decision: 'FONDEE',
      motif,
      nouvelleNote: '12.5',
    });
    expect(RequeteTraitementSchema.safeParse({ version: 1, decision: 'FONDEE', motif, nouvelleNote: 21 }).success).toBe(
      false,
    );
  });

  it('vue', () => {
    expect(
      RequeteSchema.safeParse({
        id,
        numero: 'REQ-2026-0001',
        version: 1,
        inscriptionId: id,
        matricule: 'M1',
        nom: 'A B',
        sessionId: id,
        matiereId: id,
        matiere: 'Maths',
        motif,
        statut: 'RECUE',
        decisionMotif: null,
        nouvelleNote: null,
        recueLe: '2026-12-23T00:00:00.000Z',
        recueParId: id,
        traiteeLe: null,
        traiteeParId: null,
        dateLimite: null,
        correction: null,
      }).success,
    ).toBe(true);
    expect(
      RequeteSchema.safeParse({
        id,
        numero: 'REQ-2026-0002',
        version: 2,
        inscriptionId: id,
        matricule: 'M1',
        nom: 'A B',
        sessionId: id,
        matiereId: id,
        matiere: 'Maths',
        motif,
        statut: 'FONDEE',
        decisionMotif: motif,
        nouvelleNote: '12.50',
        recueLe: '2026-12-23T00:00:00.000Z',
        recueParId: id,
        traiteeLe: '2026-12-24T00:00:00.000Z',
        traiteeParId: id,
        dateLimite: null,
        correction: {
          ancienneNote: null,
          ancienneAbsent: true,
          nouvelleNote: '12.50',
          versionNote: 2,
          calcul: 'CALC-2026-2027-S1N-002',
          documentsAReediter: [
            { id, type: 'RESULTATS_MATIERE', reference: null, definitif: false, editeLe: '2026-12-23T00:00:00.000Z' },
          ],
        },
      }).success,
    ).toBe(true);
  });
});
