import { describe, expect, it } from 'vitest';
import { JeuReglesSchema, type JeuRegles } from './jeu-regles.js';
import fr from './i18n/fr.json' with { type: 'json' };
import en from './i18n/en.json' with { type: 'json' };

// Jeu de règles valide, conforme à docs/regles-de-gestion.md § 1 (valeurs d'exemple pour les tests).
function jeuValide(): JeuRegles {
  return {
    td: { presenceMax: 8, controleContinuMax: 12, ccSeulMax: 20 },
    ponderation: 'PAR_MATIERE',
    matiereSansTd: 'NOTE_EXAMEN',
    arrondi: { decimales: 2, mode: 'HALF_UP' },
    grilleNotation: [
      { min: '0', cote: 'F', points: '0', mentionFr: 'Échec', mentionEn: 'Failed', abrege: 'E / F' },
      { min: '10', cote: 'C', points: '2', mentionFr: 'Passable', mentionEn: 'Average', abrege: 'P / A' },
      { min: '18', cote: 'A+', points: '4', mentionFr: 'Excellent', mentionEn: 'Excellent', abrege: 'Ex' },
    ],
    seuilValidation: { matiere: '10', ue: '10' },
    ponderationUe: 'CREDITS',
    validation: 'UE_AVEC_COMPENSATION',
    statistiques: {
      tranchesNotes: ['0', '2', '4', '6', '8', '10', '12', '14', '16', '18', '20'],
      tranchesCredits: ['0', '15', '20', '25', '30', '35', '40', '43', '45', '50', '55', '60'],
    },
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

// Codes des erreurs renvoyées, qui sont des clés des catalogues de textes (invariant 15).
function messages(valeur: unknown): string[] {
  const r = JeuReglesSchema.safeParse(valeur);
  return r.success ? [] : r.error.issues.map((i) => i.message);
}

function cle(catalogue: object, chemin: string): unknown {
  return chemin.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], catalogue);
}

describe('JeuReglesSchema (docs/regles-de-gestion.md § 1)', () => {
  it('accepte un jeu de règles complet', () => {
    expect(JeuReglesSchema.safeParse(jeuValide()).success).toBe(true);
  });

  it('refuse une clé inconnue (faute de frappe dans un paramètre)', () => {
    expect(JeuReglesSchema.safeParse({ ...jeuValide(), seuilValidaton: { matiere: '10', ue: '10' } }).success).toBe(
      false,
    );
  });

  it('refuse un seuil hors de [0 ; 20] ou avec plus de deux décimales', () => {
    expect(messages({ ...jeuValide(), seuilValidation: { matiere: '21', ue: '10' } })).toContain(
      'erreurs.jeuRegles.seuilHorsBornes',
    );
    expect(
      JeuReglesSchema.safeParse({ ...jeuValide(), seuilValidation: { matiere: '10.555', ue: '10' } }).success,
    ).toBe(false);
  });

  it('refuse une note transmise en nombre plutôt qu’en chaîne (pas de flottant)', () => {
    expect(JeuReglesSchema.safeParse({ ...jeuValide(), seuilValidation: { matiere: 10, ue: '10' } }).success).toBe(
      false,
    );
  });

  describe('RG-27 grille de notation', () => {
    it('refuse une grille qui ne commence pas à 0 (trou en bas de l’échelle)', () => {
      const j = jeuValide();
      j.grilleNotation = j.grilleNotation.slice(1);
      expect(messages(j)).toContain('erreurs.jeuRegles.grilleDebut');
    });

    it('refuse des minimums non strictement croissants (chevauchement)', () => {
      const j = jeuValide();
      j.grilleNotation[2] = { ...j.grilleNotation[2]!, min: '10' };
      expect(messages(j)).toContain('erreurs.jeuRegles.grilleOrdre');
    });

    it('refuse des points hors de [0 ; 4]', () => {
      const j = jeuValide();
      j.grilleNotation[2] = { ...j.grilleNotation[2]!, points: '4.5' };
      expect(messages(j)).toContain('erreurs.jeuRegles.pointsHorsBareme');
    });
  });

  it('refuse des tranches statistiques non croissantes', () => {
    const j = jeuValide();
    j.statistiques.tranchesNotes = ['0', '4', '2', '20'];
    expect(messages(j)).toContain('erreurs.jeuRegles.tranchesOrdre');
  });

  it('refuse des seuils de droits incohérents (semestre 1 > semestre 2)', () => {
    const j = jeuValide();
    j.droitsUniversitaires.semestre1Min = 60000;
    expect(messages(j)).toContain('erreurs.jeuRegles.droitsIncoherents');
  });

  it('refuse un bordereau de préinscription différent de la somme de ses parts (RG-37)', () => {
    const j = jeuValide();
    j.fraisPreinscription.bordereau = 12000;
    expect(messages(j)).toContain('erreurs.jeuRegles.bordereauIncoherent');
  });

  it('RG-12 bloquée (Q7) : la capitalisation reste null', () => {
    expect(JeuReglesSchema.safeParse({ ...jeuValide(), capitalisation: { regle: 'X' } }).success).toBe(false);
  });

  it('chaque code d’erreur existe dans les catalogues français et anglais', () => {
    const codes = [
      'noteHorsBareme',
      'grilleDebut',
      'grilleOrdre',
      'pointsHorsBareme',
      'tranchesOrdre',
      'droitsIncoherents',
      'bordereauIncoherent',
      'decimalInvalide',
    ];
    for (const c of codes) {
      expect(typeof cle(fr, `erreurs.jeuRegles.${c}`)).toBe('string');
      expect(typeof cle(en, `erreurs.jeuRegles.${c}`)).toBe('string');
    }
  });
});
