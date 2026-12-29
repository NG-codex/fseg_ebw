import { describe, expect, it } from 'vitest';
import type { JeuRegles } from './jeu-regles.js';
import {
  AnneeCreationSchema,
  DuplicationSchema,
  FormationCreationSchema,
  JeuReglesCreationSchema,
  JeuReglesEntreeSchema,
  JeuReglesModificationSchema,
  MatiereCreationSchema,
  MatiereModificationSchema,
  PARAMETRES_PROVISOIRES,
  TestRegleSchema,
  UeCreationSchema,
  UeModificationSchema,
  ValidationMotiveeSchema,
} from './parametrage.js';

const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? [] : r.error!.issues.map((i) => i.message);

// Jeu de règles par défaut (docs/regles-de-gestion.md § 1), réduit à une grille de trois tranches.
function jeu(): JeuRegles {
  return {
    td: { presenceMax: 8, controleContinuMax: 12, ccSeulMax: 20 },
    ponderation: 'PAR_MATIERE',
    matiereSansTd: 'NOTE_EXAMEN',
    arrondi: { decimales: 2, mode: 'HALF_UP' },
    grilleNotation: [
      { min: '0', cote: 'F', points: '0', mentionFr: 'Échec', mentionEn: 'Failed', abrege: 'E / F' },
      { min: '10', cote: 'C', points: '2', mentionFr: 'Passable', mentionEn: 'Average', abrege: 'P / A' },
    ],
    seuilValidation: { matiere: '10', ue: '10' },
    ponderationUe: 'CREDITS',
    validation: 'UE_AVEC_COMPENSATION',
    statistiques: { tranchesNotes: ['0', '10', '20'], tranchesCredits: ['0', '30', '60'] },
    retenue: { seuilPublication: 'DROITS_ANNUELS', pvJuryInclutRetenus: true },
    absenceExamen: 'NON_VALIDE_SANS_NOTE',
    rattrapage: { eligibles: 'MATIERES_NON_VALIDEES', remplace: 'EXAMEN', conserveTd: true },
    droitsUniversitaires: { semestre1Min: 25000, semestre2Min: 50000, total: 50000, cumul: true },
    fraisPreinscription: { bordereau: 11000, dontPreinscription: 6000, dontFraisMedicaux: 5000 },
    fraisMedicaux: { nouveau: 5000, ancien: 3000 },
    classement: { exAequo: 'MEME_RANG_ORDRE_ALPHABETIQUE', ordre: 'DECROISSANT' },
    deliberation: { sessions: ['RATTRAPAGE'], individuelles: false },
    mentionRattrapage: '(R)',
    arrieres: { reportes: true, bloqueInscription: false },
    saisieTdParEnseignant: false,
    delaiRequetesJours: 7,
    capitalisation: null,
    redoublement: {
      conserveAcquis: 'UE_ET_MATIERE',
      tdMatiereReprise: 'REFAIT',
      pvMatiereReprise: 'ANNEE_EN_COURS',
      mentionPv: null,
      droits: 'IDENTIQUES',
      redoublementsMax: null,
    },
    dettes: { autorisees: null, maxUe: null, maxCredits: null },
  };
}

const UUID = '6f1c2d4e-8a9b-4c3d-9e8f-0a1b2c3d4e5f';

describe('années académiques (É-03, F-01, F-04)', () => {
  it('AnneeCreationSchema : libellé AAAA-AAAA consécutif, fin après le début', () => {
    expect(
      AnneeCreationSchema.parse({ libelle: '2027-2028', dateDebut: '2027-10-01', dateFin: '2028-09-30' }).dateFin,
    ).toBeInstanceOf(Date);
    const dates = { dateDebut: '2027-10-01', dateFin: '2028-09-30' };
    expect(messages(AnneeCreationSchema.safeParse({ libelle: '2027/2028', ...dates }))).toEqual([
      'erreurs.annee.libelle',
    ]);
    expect(messages(AnneeCreationSchema.safeParse({ libelle: '2027-2029', ...dates }))).toEqual([
      'erreurs.annee.libelle',
    ]);
    expect(
      messages(AnneeCreationSchema.safeParse({ libelle: '2027-2028', dateDebut: '2027-12-01', dateFin: '2027-11-30' })),
    ).toEqual(['erreurs.annee.dates', 'erreurs.annee.finHorsLibelle']);
  });

  it('AnneeCreationSchema : l’année AAAA-BBBB commence en AAAA et finit en BBBB (point 8.6-a)', () => {
    expect(
      messages(AnneeCreationSchema.safeParse({ libelle: '2028-2029', dateDebut: '2020-10-01', dateFin: '2021-09-30' })),
    ).toEqual(['erreurs.annee.debutHorsLibelle', 'erreurs.annee.finHorsLibelle']);
    expect(
      messages(AnneeCreationSchema.safeParse({ libelle: '2027-2028', dateDebut: '2028-10-01', dateFin: '2029-09-30' })),
    ).toEqual(['erreurs.annee.debutHorsLibelle', 'erreurs.annee.finHorsLibelle']);
    expect(
      AnneeCreationSchema.safeParse({ libelle: '2028-2029', dateDebut: '2028-09-01', dateFin: '2029-08-31' }).success,
    ).toBe(true);
  });

  it('ValidationMotiveeSchema et DuplicationSchema : valeurs par défaut', () => {
    expect(ValidationMotiveeSchema.parse(undefined)).toEqual({});
    expect(ValidationMotiveeSchema.safeParse({ motif: 'court' }).success).toBe(false);
    expect(DuplicationSchema.parse({ source: UUID })).toEqual({ source: UUID, affectations: false, apercu: false });
    expect(DuplicationSchema.safeParse({ source: 'x' }).success).toBe(false);
  });
});

describe('maquette (É-03, RG-02, RG-05, RG-32)', () => {
  it('FormationCreationSchema : codes du référentiel, spécialité facultative', () => {
    expect(FormationCreationSchema.parse({ anneeId: UUID, niveau: 'L1', filiere: 'SEG' })).toMatchObject({
      niveau: 'L1',
    });
    expect(FormationCreationSchema.safeParse({ anneeId: UUID, niveau: '', filiere: 'SEG' }).success).toBe(false);
  });

  it('UeCreationSchema : code en majuscules, crédits décimaux positifs (en chaîne ou en nombre)', () => {
    expect(
      UeCreationSchema.parse({ code: 'eco110', intitule: 'Microéconomie', semestre: 1, credits: 6 }),
    ).toMatchObject({ code: 'ECO110', credits: '6' });
    const ue = { code: 'ECO110', intitule: 'Microéconomie', semestre: 1 };
    expect(messages(UeCreationSchema.safeParse({ ...ue, credits: '0' }))).toEqual(['erreurs.maquette.credits']);
    expect(messages(UeCreationSchema.safeParse({ ...ue, credits: '4.555' }))).toContain('erreurs.maquette.credits');
    expect(messages(UeCreationSchema.safeParse({ ...ue, code: 'E', credits: '6' }))).toEqual(['erreurs.maquette.code']);
    expect(messages(UeCreationSchema.safeParse({ ...ue, intitule: ' ', credits: '6' }))).toEqual([
      'erreurs.maquette.intitule',
    ]);
    expect(UeCreationSchema.safeParse({ ...ue, semestre: 3, credits: '6' }).success).toBe(false);
  });

  it('UeModificationSchema : champs facultatifs, version obligatoire', () => {
    expect(UeModificationSchema.parse({ credits: '5.5', version: 2 })).toEqual({ credits: '5.5', version: 2 });
    expect(UeModificationSchema.safeParse({ credits: '5' }).success).toBe(false);
  });

  it('MatiereCreationSchema : %EE + %TD + %TPE = 100, message avec le code et le total (critère 10)', () => {
    const m = { code: 'MAT1402', intitule: 'Mathématiques', credits: '4', poidsEe: 70, poidsTd: 30 };
    expect(MatiereCreationSchema.parse(m)).toMatchObject({ poidsTpe: 0, modeTd: 'PRESENCE_ET_CC' });
    const r = MatiereCreationSchema.safeParse({ ...m, poidsTd: 20 });
    expect(r.success).toBe(false);
    expect(r.error!.issues[0]).toMatchObject({
      message: 'erreurs.maquette.ponderation',
      path: ['poidsEe'],
      params: { code: 'MAT1402', total: 90 },
    });
    expect(messages(MatiereCreationSchema.safeParse({ ...m, poidsEe: 170, poidsTd: -70 }))).toContain(
      'erreurs.maquette.poids',
    );
  });

  it('MatiereModificationSchema : modification partielle avec version', () => {
    expect(MatiereModificationSchema.parse({ intituleEn: null, version: 1 })).toEqual({ intituleEn: null, version: 1 });
    expect(MatiereModificationSchema.safeParse({ poidsEe: 101, version: 1 }).success).toBe(false);
  });
});

describe('jeu de règles (É-04)', () => {
  it('JeuReglesEntreeSchema : jeu par défaut accepté', () => {
    expect(JeuReglesEntreeSchema.safeParse(jeu()).success).toBe(true);
  });

  it('JeuReglesEntreeSchema : présence + contrôle continu = 20, arrondi à 2 décimales au plus, délai 1 à 60 jours', () => {
    const j = jeu();
    expect(
      messages(
        JeuReglesEntreeSchema.safeParse({
          ...j,
          td: { ...j.td, controleContinuMax: 10 },
          arrondi: { decimales: 3, mode: 'HALF_UP' },
          delaiRequetesJours: 0,
        }),
      ),
    ).toEqual(['erreurs.jeuRegles.totalTd', 'erreurs.jeuRegles.decimales', 'erreurs.jeuRegles.delaiRequetes']);
    expect(messages(JeuReglesEntreeSchema.safeParse({ ...j, delaiRequetesJours: 61 }))).toEqual([
      'erreurs.jeuRegles.delaiRequetes',
    ]);
  });

  it('critère 1 : un seuil hors de [0 ; 20] est refusé avec son message', () => {
    const j = jeu();
    expect(messages(JeuReglesEntreeSchema.safeParse({ ...j, seuilValidation: { matiere: '25', ue: '10' } }))).toContain(
      'erreurs.jeuRegles.seuilHorsBornes',
    );
  });

  it('création et modification d’une version', () => {
    expect(JeuReglesCreationSchema.parse({ anneeId: UUID })).toEqual({ anneeId: UUID });
    expect(JeuReglesModificationSchema.safeParse({ parametres: jeu(), version: 1 }).success).toBe(true);
    expect(JeuReglesModificationSchema.safeParse({ parametres: jeu() }).success).toBe(false);
  });

  it('TestRegleSchema : matière ou pondération obligatoire ; examen null = absent ; notes sur 20', () => {
    expect(TestRegleSchema.parse({ matiereId: UUID, presence: '6', controleContinu: 9, examen: '10' })).toMatchObject({
      controleContinu: '9',
    });
    expect(TestRegleSchema.safeParse({ poidsEe: 70, poidsTd: 30, noteTd: '12', examen: null }).success).toBe(true);
    expect(messages(TestRegleSchema.safeParse({ poidsEe: 70, examen: '10' }))).toEqual([
      'erreurs.jeuRegles.testPonderation',
    ]);
    expect(messages(TestRegleSchema.safeParse({ matiereId: UUID, examen: '21' }))).toEqual([
      'erreurs.jeuRegles.noteHorsBareme',
    ]);
    expect(messages(TestRegleSchema.safeParse({ matiereId: UUID, examen: 'dix' }))).toContain(
      'erreurs.jeuRegles.decimalInvalide',
    );
  });

  it('paramètres provisoires : chacun renvoie à une question de la FSEG', () => {
    expect(PARAMETRES_PROVISOIRES.every((p) => /^Q\d+/.test(p.question))).toBe(true);
  });
});
