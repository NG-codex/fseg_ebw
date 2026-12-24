import { describe, expect, it } from 'vitest';
import {
  autorisationComposer,
  montantsRecuDroits,
  type EntreeAutorisation,
  type ReglesAutorisation,
} from './autorisation.js';

const regles: ReglesAutorisation = {
  droitsUniversitaires: { semestre1Min: 25000, semestre2Min: 50000, total: 50000, cumul: true },
  redoublement: { droits: 'IDENTIQUES' },
};

const AUJOURDHUI = new Date('2026-11-15');

function entree(e: Partial<EntreeAutorisation>): EntreeAutorisation {
  return {
    semestre: 1,
    statutInscription: 'NOUVEAU',
    nouvelEtudiant: true,
    fraisMedicaux: 'PAYES_PREINSCRIPTION',
    paiements: [],
    moratoires: [],
    dateReference: AUJOURDHUI,
    ...e,
  };
}

const du = (montant: number, statut: 'VALIDE' | 'ANNULE' = 'VALIDE') => ({
  nature: 'DROITS_UNIVERSITAIRES' as const,
  montant,
  statut,
});

describe('RG-08 autorisation à composer au semestre 1', () => {
  it('RG-08 E10 : 15 000 + 10 000 valides cumulés → autorisé S1, pas S2', () => {
    const e = entree({ paiements: [du(15000), du(10000)] });
    expect(autorisationComposer(e, regles)).toMatchObject({
      autorise: true,
      totalDroits: 25000,
      seuil: 25000,
      resteAPayer: 0,
      motifs: [],
    });
    expect(autorisationComposer({ ...e, semestre: 2 }, regles)).toMatchObject({
      autorise: false,
      resteAPayer: 25000,
      motifs: ['DROITS'],
    });
  });

  it('RG-08 E11 : 25 000 + 25 000 dont un ANNULE → 25 000 seulement, non autorisé S2', () => {
    const r = autorisationComposer(entree({ semestre: 2, paiements: [du(25000), du(25000, 'ANNULE')] }), regles);
    expect(r).toMatchObject({ autorise: false, totalDroits: 25000, motifs: ['DROITS'] });
  });

  it('RG-08 seuil : 25 000 autorisé, 24 999 non autorisé (É-08 critère 1)', () => {
    expect(autorisationComposer(entree({ paiements: [du(25000)] }), regles).autorise).toBe(true);
    expect(autorisationComposer(entree({ paiements: [du(24999)] }), regles)).toMatchObject({
      autorise: false,
      resteAPayer: 1,
    });
  });

  it('RG-08 les frais médicaux ne comptent pas dans les droits universitaires', () => {
    const r = autorisationComposer(
      entree({
        nouvelEtudiant: false,
        fraisMedicaux: 'PAYES',
        paiements: [du(22000), { nature: 'FRAIS_MEDICAUX', montant: 3000, statut: 'VALIDE' }],
      }),
      regles,
    );
    expect(r).toMatchObject({ autorise: false, totalDroits: 22000, motifs: ['DROITS'] });
  });
});

describe('RG-52 frais de l’année exigés pour composer (condition b de RG-08 et RG-09)', () => {
  it('RG-52 nouvel étudiant sans bordereau de préinscription : non autorisé, motif PREINSCRIPTION', () => {
    const r = autorisationComposer(entree({ fraisMedicaux: 'NON_PAYES', paiements: [du(50000)] }), regles);
    expect(r).toMatchObject({ autorise: false, motifs: ['PREINSCRIPTION'] });
  });

  it('RG-52 ancien étudiant sans frais médicaux : non autorisé, motif FRAIS_MEDICAUX ; les deux motifs se cumulent', () => {
    const r = autorisationComposer(
      entree({ nouvelEtudiant: false, fraisMedicaux: 'NON_PAYES', paiements: [du(10000)] }),
      regles,
    );
    expect(r).toMatchObject({ autorise: false, motifs: ['DROITS', 'FRAIS_MEDICAUX'] });
  });

  it('RG-09 la condition des frais vaut aussi au semestre 2', () => {
    const r = autorisationComposer(entree({ semestre: 2, fraisMedicaux: 'NON_PAYES', paiements: [du(50000)] }), regles);
    expect(r.autorise).toBe(false);
  });
});

describe('RG-29 moratoire', () => {
  const moratoire = (o: Partial<EntreeAutorisation['moratoires'][number]> = {}) => ({
    id: 'm1',
    semestres: [1],
    statut: 'ACTIF' as const,
    valide: true,
    echeance: new Date('2026-12-31'),
    ...o,
  });

  it('RG-29 moratoire ACTIF validé couvrant le semestre : autorisé malgré le paiement insuffisant (É-08 critère 4)', () => {
    const r = autorisationComposer(entree({ paiements: [du(15000)], moratoires: [moratoire()] }), regles);
    expect(r).toMatchObject({ autorise: true, parMoratoire: 'm1', motifs: ['DROITS'], resteAPayer: 10000 });
  });

  it('RG-29 moratoire non validé : sans effet (É-08 critère 5)', () => {
    expect(autorisationComposer(entree({ moratoires: [moratoire({ valide: false })] }), regles).autorise).toBe(false);
  });

  it('RG-29 moratoire couvrant seulement le semestre 1 : sans effet au semestre 2', () => {
    expect(autorisationComposer(entree({ semestre: 2, moratoires: [moratoire()] }), regles).autorise).toBe(false);
  });

  it('RG-29 moratoire échu, annulé, refusé ou régularisé : sans effet', () => {
    for (const m of [
      moratoire({ echeance: new Date('2026-11-01') }),
      moratoire({ statut: 'ANNULE' }),
      moratoire({ statut: 'REFUSE' }),
      moratoire({ statut: 'REGULARISE' }),
    ]) {
      expect(autorisationComposer(entree({ moratoires: [m] }), regles).autorise).toBe(false);
    }
  });

  it('RG-29 le moratoire couvre aussi les frais de l’année non payés', () => {
    const r = autorisationComposer(entree({ fraisMedicaux: 'NON_PAYES', moratoires: [moratoire()] }), regles);
    expect(r.autorise).toBe(true);
  });
});

describe('RG-24 droits des redoublants', () => {
  it('RG-24 IDENTIQUES : mêmes seuils que les autres', () => {
    expect(
      autorisationComposer(entree({ statutInscription: 'REDOUBLANT', paiements: [du(25000)] }), regles).autorise,
    ).toBe(true);
  });

  it('RG-24 seuils propres aux redoublants et passages conditionnels', () => {
    const propres: ReglesAutorisation = {
      ...regles,
      redoublement: { droits: { semestre1Min: 30000, semestre2Min: 50000 } },
    };
    expect(
      autorisationComposer(entree({ statutInscription: 'REDOUBLANT', paiements: [du(25000)] }), propres),
    ).toMatchObject({ autorise: false, seuil: 30000 });
    expect(
      autorisationComposer(entree({ statutInscription: 'NOUVEAU', paiements: [du(25000)] }), propres).autorise,
    ).toBe(true);
  });
});

describe('RG-08 montants permis pour un reçu de droits universitaires', () => {
  const droits = { semestre1Min: 25000, total: 50000 };

  it('RG-08 rien de payé : première tranche ou totalité ; première tranche payée : la seconde', () => {
    expect(montantsRecuDroits(droits, 0)).toEqual([25000, 50000]);
    expect(montantsRecuDroits(droits, 25000)).toEqual([25000]);
    expect(montantsRecuDroits({ semestre1Min: 30000, total: 50000 }, 30000)).toEqual([20000]);
  });

  it('RG-08 droits soldés ou somme qui ne correspond à aucune tranche : aucun montant', () => {
    expect(montantsRecuDroits(droits, 50000)).toEqual([]);
    expect(montantsRecuDroits(droits, 15000)).toEqual([]);
  });

  it('RG-08 droits réglables en une seule fois : la totalité seulement', () => {
    expect(montantsRecuDroits({ semestre1Min: 50000, total: 50000 }, 0)).toEqual([50000]);
    expect(montantsRecuDroits({ semestre1Min: 0, total: 50000 }, 0)).toEqual([50000]);
    expect(montantsRecuDroits({ semestre1Min: 50000, total: 50000 }, 50000)).toEqual([]);
  });
});
