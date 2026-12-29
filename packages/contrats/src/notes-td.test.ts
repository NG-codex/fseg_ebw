import { describe, expect, it } from 'vitest';
import {
  ActionNotesTdSchema,
  CorrectionNoteTdSchema,
  GrilleNotesTdSchema,
  ListeMatieresTdRequeteSchema,
  MatiereTdSchema,
  SaisieNoteTdSchema,
  SaisieNotesTdLotSchema,
  VersionNoteTdSchema,
} from './notes-td.js';

describe('contrats des notes de TD (É-09)', () => {
  it('SaisieNoteTdSchema : virgule ou point, deux décimales au plus, une valeur au moins', () => {
    const r = SaisieNoteTdSchema.parse({ presenceParticipation: '6,5', controleContinu: 10, version: 0 });
    expect(r).toEqual({ presenceParticipation: '6.5', controleContinu: '10', version: 0 });
    expect(SaisieNoteTdSchema.safeParse({ controleContinu: null, version: 1, motif: 'Erreur de report' }).success).toBe(
      true,
    );
    expect(SaisieNoteTdSchema.safeParse({ controleContinu: '10.555', version: 0 }).success).toBe(false);
    expect(SaisieNoteTdSchema.safeParse({ controleContinu: '21', version: 0 }).success).toBe(false);
    expect(SaisieNoteTdSchema.safeParse({ controleContinu: '10', version: 0, motif: 'court' }).success).toBe(false);
    const vide = SaisieNoteTdSchema.safeParse({ version: 0 });
    expect(vide.success).toBe(false);
    expect(vide.error?.issues[0]?.message).toBe('erreurs.notesTd.valeurRequise');
  });

  it('SaisieNotesTdLotSchema : une ligne au moins, une valeur par ligne, un étudiant une seule fois', () => {
    const a = '00000000-0000-4000-8000-00000000000a';
    const b = '00000000-0000-4000-8000-00000000000b';
    const r = SaisieNotesTdLotSchema.parse({
      lignes: [
        { inscriptionId: a, controleContinu: '10,5', version: 0 },
        { inscriptionId: b, presenceParticipation: null, version: 2, motif: 'Erreur de report' },
      ],
    });
    expect(r.lignes[0]).toEqual({ inscriptionId: a, controleContinu: '10.5', version: 0 });
    expect(SaisieNotesTdLotSchema.safeParse({ lignes: [] }).success).toBe(false);
    expect(SaisieNotesTdLotSchema.safeParse({ lignes: [{ inscriptionId: a, version: 0 }] }).success).toBe(false);
    expect(
      SaisieNotesTdLotSchema.safeParse({ lignes: [{ inscriptionId: 'x', controleContinu: '1', version: 0 }] }).success,
    ).toBe(false);
    const double = SaisieNotesTdLotSchema.safeParse({
      lignes: [
        { inscriptionId: a, controleContinu: '1', version: 0 },
        { inscriptionId: a, controleContinu: '2', version: 0 },
      ],
    });
    expect(double.error?.issues[0]).toMatchObject({
      message: 'erreurs.notesTd.ligneEnDouble',
      path: ['lignes', 1, 'inscriptionId'],
    });
  });

  it('CorrectionNoteTdSchema : motif obligatoire', () => {
    expect(CorrectionNoteTdSchema.safeParse({ controleContinu: '10', version: 2 }).success).toBe(false);
    expect(
      CorrectionNoteTdSchema.safeParse({ controleContinu: '10', version: 2, motif: 'Erreur de report' }).success,
    ).toBe(true);
  });

  it('ActionNotesTdSchema et ListeMatieresTdRequeteSchema', () => {
    expect(ActionNotesTdSchema.safeParse({}).success).toBe(true);
    expect(ActionNotesTdSchema.safeParse({ version: 0 }).success).toBe(false);
    expect(ListeMatieresTdRequeteSchema.parse({ semestre: '2' })).toEqual({ semestre: 2 });
    expect(ListeMatieresTdRequeteSchema.safeParse({ semestre: '3' }).success).toBe(false);
  });

  it('formes de réponse : matière, grille, historique', () => {
    const compteurs = { etudiants: 2, saisis: 1, manquants: 1 };
    const matiere = {
      id: 'm',
      code: 'MA1',
      intitule: 'Matière',
      intituleEn: null,
      ue: 'UE1',
      semestre: 1,
      formation: 'L1 SEG',
      formationId: 'f',
      modeTd: 'CC_SEUL',
      compteurs,
      terminee: null,
      validee: { le: '2026-12-12T10:00:00.000Z', par: 'RE' },
    };
    expect(MatiereTdSchema.safeParse(matiere).success).toBe(true);
    const grille = {
      matiere: {
        id: 'm',
        code: 'MA1',
        intitule: 'Matière',
        intituleEn: null,
        ue: { code: 'UE1', intitule: 'UE' },
        semestre: 1,
        formation: 'L1 SEG',
        annee: { id: 'a', libelle: '2026-2027' },
        modeTd: 'PRESENCE_ET_CC',
        bornes: { presenceMax: 8, controleContinuMax: 12 },
      },
      enseignants: { responsable: null, chargesTd: [] },
      session: null,
      etat: { statut: 'EN_SAISIE', terminee: null, validee: null, version: 0 },
      droits: { saisir: true, importer: true, terminer: true, valider: false, corrigerApresValidation: false },
      raisonsNonValidable: [{ code: 'NOTES_MANQUANTES', message: '1 note manquante' }],
      compteurs,
      lignes: [
        {
          inscriptionId: 'i',
          matricule: '26EM0001A',
          noms: 'A',
          prenoms: 'B',
          formation: 'L1 SEG',
          presenceParticipation: '6.00',
          controleContinu: null,
          total: null,
          version: 1,
          validee: false,
          saisiPar: 'OSE',
          saisiLe: '2026-12-12T10:00:00.000Z',
        },
      ],
    };
    expect(GrilleNotesTdSchema.safeParse(grille).success).toBe(true);
    expect(GrilleNotesTdSchema.safeParse({ ...grille, session: { id: 's', etat: 'INCONNU' } }).success).toBe(false);
    const version = {
      version: 1,
      presenceParticipation: null,
      controleContinu: '13.50',
      total: '13.50',
      motif: null,
      auteur: null,
      le: '2026-12-12T10:00:00.000Z',
      validee: false,
      importee: true,
    };
    expect(VersionNoteTdSchema.safeParse(version).success).toBe(true);
  });
});
