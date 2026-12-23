import { describe, expect, it } from 'vitest';
import {
  CorrespondanceSchema,
  DepotImportSchema,
  ListeImportsRequeteSchema,
  LotImportVueSchema,
  ModeleImportRequeteSchema,
  TypeImportDisponibleSchema,
} from './imports.js';

describe('contrats de l’assistant d’import (É-05)', () => {
  it('TypeImportDisponibleSchema : ETUDIANTS, NOTES_TD et ACQUIS_HISTORIQUES disponibles', () => {
    expect(TypeImportDisponibleSchema.safeParse('ETUDIANTS').success).toBe(true);
    expect(TypeImportDisponibleSchema.safeParse('NOTES_TD').success).toBe(true);
    expect(TypeImportDisponibleSchema.safeParse('ACQUIS_HISTORIQUES').success).toBe(true);
    expect(TypeImportDisponibleSchema.safeParse('MAQUETTE').success).toBe(false);
  });

  it('ModeleImportRequeteSchema : matière facultative au format UUID', () => {
    expect(ModeleImportRequeteSchema.safeParse({}).success).toBe(true);
    expect(ModeleImportRequeteSchema.safeParse({ matiere: 'x' }).success).toBe(false);
  });

  it('DepotImportSchema : type requis, année facultative au format UUID', () => {
    expect(DepotImportSchema.safeParse({ type: 'ETUDIANTS' }).success).toBe(true);
    expect(DepotImportSchema.safeParse({ type: 'ETUDIANTS', annee: 'x' }).success).toBe(false);
    expect(DepotImportSchema.safeParse({ type: 'NOTES_TD', matiere: 'x' }).success).toBe(false);
  });

  it('CorrespondanceSchema : indices de colonnes numériques vers un champ', () => {
    expect(CorrespondanceSchema.safeParse({ correspondance: { 0: 'matricule', 3: 'noms' } }).success).toBe(true);
    expect(CorrespondanceSchema.safeParse({ correspondance: { colonne: 'matricule' } }).success).toBe(false);
  });

  it('ListeImportsRequeteSchema : statut du lot parmi ANALYSE, VALIDE, ABANDONNE', () => {
    expect(ListeImportsRequeteSchema.safeParse({ statut: 'VALIDE' }).success).toBe(true);
    expect(ListeImportsRequeteSchema.safeParse({ statut: 'EN_COURS' }).success).toBe(false);
  });

  it('LotImportVueSchema : forme renvoyée à l’interface', () => {
    const lot = {
      id: 'l1',
      type: 'ETUDIANTS',
      matiereId: null,
      nomFichier: 'inscrits.xlsx',
      statut: 'ANALYSE',
      auteur: 'Test',
      creeLe: '2026-12-11T10:00:00.000Z',
      valideLe: null,
      lignes: 1,
      acceptees: 1,
      rejetees: 0,
      entetes: ['MATRICULE'],
      correspondance: { 0: 'matricule' },
      champsAttendus: [{ champ: 'matricule', obligatoire: true, libelle: 'MATRICULE' }],
      manquants: [],
      tacheId: null,
      parametrage: null,
      details: [
        {
          ligne: 2,
          statut: 'ACCEPTEE',
          apercu: {
            matricule: '26EM0001A',
            noms: 'A',
            prenoms: 'B',
            dateNaissance: '2006-04-12',
            niveau: 'L1',
            specialite: 'SEG',
          },
          motifs: [],
          avertissements: [],
          differences: [{ champ: 'telephone', ancienne: null, nouvelle: '+237691224815', appliquee: true }],
        },
      ],
    };
    expect(LotImportVueSchema.safeParse(lot).success).toBe(true);
    expect(LotImportVueSchema.safeParse({ ...lot, statut: 'INCONNU' }).success).toBe(false);
    const td = { presenceParticipation: '6.5', controleContinu: '10', total: '16.5' };
    const ligne = { ...lot.details[0]!, apercu: { ...lot.details[0]!.apercu, notesTd: td } };
    expect(LotImportVueSchema.safeParse({ ...lot, type: 'NOTES_TD', matiereId: 'm1', details: [ligne] }).success).toBe(
      true,
    );
    const acquis = {
      niveau: 'MATIERE',
      code: 'ECO101',
      anneeLibelle: '2024-2025',
      noteFinale: '12.5',
      creditsAcquis: null,
      referencePv: 'PV-2025-L1-07',
    };
    const ligneAcquis = { ...lot.details[0]!, apercu: { ...lot.details[0]!.apercu, acquis } };
    expect(LotImportVueSchema.safeParse({ ...lot, type: 'ACQUIS_HISTORIQUES', details: [ligneAcquis] }).success).toBe(
      true,
    );
  });
});
