import { describe, expect, it } from 'vitest';
import {
  ApercuModeleParametrageSchema,
  ModeleParametrageRequeteSchema,
  RapportParametrageSchema,
} from './parametrage-fichier.js';

describe('paramétrage par modèle Excel (É-27)', () => {
  it('requête du modèle : contenu par défaut, feuilles reconnues sans casse, feuille inconnue refusée', () => {
    expect(ModeleParametrageRequeteSchema.parse({})).toEqual({ contenu: 'ACTUEL', feuilles: undefined });
    expect(ModeleParametrageRequeteSchema.parse({ feuilles: 'ue, regles', langue: 'en' }).feuilles).toEqual([
      'UE',
      'REGLES',
    ]);
    const r = ModeleParametrageRequeteSchema.safeParse({ feuilles: 'UE,XYZ' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('erreurs.parametrage.feuilleInconnue');
    // Feuilles ajoutées le 23/12/2026 : identité, signataires, année, référentiel et salles.
    expect(
      ModeleParametrageRequeteSchema.parse({
        feuilles: 'etablissement,signataires,annee,cycles,niveaux,filieres,specialites,salles',
      }).feuilles,
    ).toEqual(['ETABLISSEMENT', 'SIGNATAIRES', 'ANNEE', 'CYCLES', 'NIVEAUX', 'FILIERES', 'SPECIALITES', 'SALLES']);
    expect(ModeleParametrageRequeteSchema.safeParse({ feuilles: 'campagne' }).success).toBe(false);
  });

  it('rapport par feuille', () => {
    const compteurs = { creations: 1, modifications: 0, desactivations: 0, inchangees: 0, erreurs: 0 };
    const rapport = {
      versionModele: 'FSEG-PARAM-1',
      annee: { id: 'a', libelle: '2026-2027' },
      totaux: { ...compteurs, feuilles: 1, lignes: 1 },
      validationsDemandees: ['JEU_REGLES'],
      applicable: true,
      feuilles: [
        {
          feuille: 'UE',
          nom: 'UE',
          fonction: 'F-03',
          statut: 'TRAITEE',
          compteurs,
          lignes: [{ ligne: 2, cle: 'L1 SEG|UE1', statut: 'CREATION', differences: [], erreurs: [] }],
        },
      ],
    };
    expect(RapportParametrageSchema.parse(rapport)).toEqual(rapport);
    const identite = { ...rapport, validationsDemandees: ['ETABLISSEMENT', 'ANNEE'] };
    expect(RapportParametrageSchema.parse(identite).validationsDemandees).toEqual(['ETABLISSEMENT', 'ANNEE']);
    expect(RapportParametrageSchema.safeParse({ ...rapport, validationsDemandees: ['CAMPAGNE'] }).success).toBe(false);
  });

  it('aperçu du modèle : colonnes avec leur nature, nombre de lignes et premières lignes de chaque feuille', () => {
    const apercu = {
      annee: '2026-2027',
      feuilles: [
        {
          feuille: 'UE',
          nom: 'UE',
          colonnes: [{ libelle: 'Formation', nature: 'liste', obligatoire: true }],
          total: 12,
          lignes: [['L1 SEG']],
        },
      ],
    };
    expect(ApercuModeleParametrageSchema.parse(apercu)).toEqual(apercu);
    expect(
      ApercuModeleParametrageSchema.safeParse({
        ...apercu,
        feuilles: [{ ...apercu.feuilles[0], colonnes: [{ libelle: 'X', nature: 'couleur', obligatoire: false }] }],
      }).success,
    ).toBe(false);
  });
});
