import { describe, expect, it } from 'vitest';
import {
  AnnulationDemandeSchema,
  DemandeCorrectionCreationSchema,
  DemandeCorrectionSchema,
  DemandesCorrectionRequeteSchema,
  RefusDemandeSchema,
  TraitementDemandeSchema,
} from './demandes-correction.js';

const ID = '00000000-0000-4000-8000-000000000001';
const motif = 'Matricule mal recopié sur la feuille';
const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.error?.issues.map((i) => i.message) ?? [];

describe('contrats des demandes de correction (RG-57, É-30)', () => {
  it('EN_TETE : copie désignée (identifiant, ou épreuve et numéro) et une valeur proposée', () => {
    expect(
      DemandeCorrectionCreationSchema.parse({ objet: 'EN_TETE', copieId: ID, matricule: ' x26a01 ', motif }),
    ).toMatchObject({ matricule: 'X26A01' });
    expect(
      DemandeCorrectionCreationSchema.safeParse({
        objet: 'EN_TETE',
        epreuveId: ID,
        numeroAnonymat: '0401',
        nouveauNumeroAnonymat: '0402',
        motif,
      }).success,
    ).toBe(true);
    const sansCopie = DemandeCorrectionCreationSchema.safeParse({
      objet: 'EN_TETE',
      epreuveId: ID,
      matricule: 'X',
      motif,
    });
    expect(messages(sansCopie)).toContain('erreurs.demandeCorrection.copieRequise');
    const sansValeur = DemandeCorrectionCreationSchema.safeParse({ objet: 'EN_TETE', copieId: ID, motif });
    expect(messages(sansValeur)).toContain('erreurs.demandeCorrection.valeurRequise');
    expect(
      DemandeCorrectionCreationSchema.safeParse({ objet: 'EN_TETE', copieId: ID, matricule: 'X', motif: 'court' })
        .success,
    ).toBe(false);
  });

  it('NOTE_EXAMEN : note ou ABSENT, jamais les deux', () => {
    expect(
      DemandeCorrectionCreationSchema.parse({ objet: 'NOTE_EXAMEN', copieId: ID, note: '12,5', motif }),
    ).toMatchObject({ note: '12.5', absent: false });
    expect(
      DemandeCorrectionCreationSchema.safeParse({ objet: 'NOTE_EXAMEN', copieId: ID, absent: true, motif }).success,
    ).toBe(true);
    expect(
      messages(
        DemandeCorrectionCreationSchema.safeParse({
          objet: 'NOTE_EXAMEN',
          copieId: ID,
          absent: true,
          note: '3',
          motif,
        }),
      ),
    ).toContain('erreurs.note.absentAvecNote');
    expect(messages(DemandeCorrectionCreationSchema.safeParse({ objet: 'NOTE_EXAMEN', copieId: ID, motif }))).toContain(
      'erreurs.note.requise',
    );
  });

  it('NOTE_TD : matière, inscription et au moins une valeur', () => {
    const base = { objet: 'NOTE_TD', matiereId: ID, inscriptionId: ID, motif };
    expect(DemandeCorrectionCreationSchema.safeParse({ ...base, controleContinu: '10' }).success).toBe(true);
    expect(DemandeCorrectionCreationSchema.safeParse({ ...base, presenceParticipation: null }).success).toBe(true);
    expect(messages(DemandeCorrectionCreationSchema.safeParse(base))).toContain('erreurs.notesTd.valeurRequise');
  });

  it('MAQUETTE et ETABLISSEMENT : cible et correction en texte libre', () => {
    for (const objet of ['MAQUETTE', 'ETABLISSEMENT'])
      expect(
        DemandeCorrectionCreationSchema.safeParse({
          objet,
          cible: 'UE ECO101 – intitulé',
          valeurProposee: 'Introduction à l’économie',
          motif,
          pieceReference: 'Arrêté 2026/014',
        }).success,
      ).toBe(true);
    expect(
      DemandeCorrectionCreationSchema.safeParse({ objet: 'MAQUETTE', cible: 'x', valeurProposee: 'y', motif }).success,
    ).toBe(false);
    expect(DemandeCorrectionCreationSchema.safeParse({ objet: 'AUTRE', motif }).success).toBe(false);
  });

  it('actions et filtres', () => {
    expect(TraitementDemandeSchema.safeParse({ version: 1 }).success).toBe(true);
    expect(TraitementDemandeSchema.safeParse({ version: 0 }).success).toBe(false);
    expect(RefusDemandeSchema.safeParse({ version: 1 }).success).toBe(false);
    expect(AnnulationDemandeSchema.safeParse({ version: 2 }).success).toBe(true);
    expect(DemandesCorrectionRequeteSchema.parse({ mien: 'true', statut: 'EN_ATTENTE' })).toEqual({
      mien: true,
      statut: 'EN_ATTENTE',
    });
    expect(DemandesCorrectionRequeteSchema.parse({ mien: 'false' })).toEqual({ mien: false });
    expect(DemandesCorrectionRequeteSchema.safeParse({ objet: 'X' }).success).toBe(false);
  });

  it('vue stricte : un champ d’identité ajouté fait échouer la réponse', () => {
    const vue = {
      id: ID,
      numero: 'DC-2026-0001',
      objet: 'NOTE_EXAMEN',
      statut: 'EN_ATTENTE',
      sessionId: ID,
      epreuveId: ID,
      copieId: ID,
      matiereId: null,
      inscriptionId: null,
      codeMatiere: 'ECO101',
      numeroAnonymat: '0401',
      cible: null,
      valeurActuelle: { note: '08.00', presence: 'PRESENT' },
      valeurProposee: { note: '12.00', presence: 'PRESENT' },
      motif,
      pieceReference: null,
      recalculRequis: false,
      demandePar: 'Test OSN',
      demandeLe: '2026-12-18T10:00:00.000Z',
      traitePar: null,
      traiteLe: null,
      motifDecision: null,
      actions: { annuler: true, appliquer: false, traiter: false, refuser: false },
      version: 1,
    };
    expect(DemandeCorrectionSchema.safeParse(vue).success).toBe(true);
    expect(DemandeCorrectionSchema.safeParse({ ...vue, matricule: 'X1' }).success).toBe(false);
  });
});
