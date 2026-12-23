import { describe, expect, it } from 'vitest';
import { MOTIFS_MANQUE_PV, ParametresPvNotesTdSchema, ParametresResultatsMatiereSchema } from './editions.js';
import {
  AnomalieCalculSchema,
  CalculSessionSchema,
  ResultatsRequeteSchema,
  ResultatsUeRequeteSchema,
  StatistiquesCreditsRequeteSchema,
  StatistiquesCreditsSchema,
  SuiviSessionSchema,
} from './resultats.js';

const id = '00000000-0000-4000-8000-000000000000';

describe('contrats du calcul et des résultats (É-13, É-14)', () => {
  it('CalculSessionSchema : version facultative, entière et positive', () => {
    expect(CalculSessionSchema.parse({})).toEqual({});
    expect(CalculSessionSchema.safeParse({ version: 0 }).success).toBe(false);
  });

  it('ResultatsRequeteSchema et ResultatsUeRequeteSchema : filtres en identifiants, formation obligatoire par UE', () => {
    expect(ResultatsRequeteSchema.parse({ matiere: id })).toEqual({ matiere: id });
    expect(ResultatsRequeteSchema.safeParse({ ue: 'x' }).success).toBe(false);
    expect(ResultatsUeRequeteSchema.safeParse({}).success).toBe(false);
    expect(ResultatsUeRequeteSchema.parse({ formation: id })).toEqual({ formation: id });
  });

  it('StatistiquesCredits (RG-28) : formation obligatoire ; fiche absente tant que la session n’en a pas', () => {
    expect(StatistiquesCreditsRequeteSchema.safeParse({}).success).toBe(false);
    expect(StatistiquesCreditsRequeteSchema.parse({ formation: id })).toEqual({ formation: id });
    const vide = { execution: null, formation: { id, intitule: 'L1 ECO' }, statistique: null };
    expect(StatistiquesCreditsSchema.parse(vide)).toEqual(vide);
    const tranche = {
      min: '45',
      max: '50',
      maxInclus: false,
      effectif: 1,
      pourcentage: '100.00',
      effectifCumule: 1,
      pourcentageCumule: '100.00',
    };
    const fiche = { referenceId: id, inscrits: 1, presents: 1, valides: 0, tauxReussite: '0.00', tranches: [tranche] };
    expect(StatistiquesCreditsSchema.parse({ ...vide, statistique: fiche }).statistique?.tranches).toHaveLength(1);
  });

  it('AnomalieCalculSchema et SuiviSessionSchema : formes servies au suivi', () => {
    const anomalie = {
      code: 'SANS_COPIE',
      bloquante: false,
      inscriptionId: null,
      matricule: null,
      nomsPrenoms: null,
      matiereId: null,
      codeMatiere: 'M1',
      nombre: 2,
      detail: 'inscrits sans copie comptés absents',
    };
    expect(AnomalieCalculSchema.parse(anomalie)).toEqual(anomalie);
    expect(AnomalieCalculSchema.safeParse({ ...anomalie, code: 'AUTRE' }).success).toBe(false);
    const suivi = {
      sessionId: id,
      etat: 'ANONYMAT_LEVE',
      type: 'NORMALE',
      version: 1,
      completude: { epreuves: [], anomalies: 0 },
      calcul: null,
      executions: [],
      synthese: [],
      rattrapage: null,
    };
    expect(SuiviSessionSchema.parse(suivi)).toEqual(suivi);
  });

  it('ParametresPvNotesTdSchema (RG-64) : une matière, une UE, ou une formation avec son semestre', () => {
    expect(ParametresPvNotesTdSchema.parse({ matiere: id })).toEqual({ matiere: id });
    expect(ParametresPvNotesTdSchema.parse({ ue: id, annee: id })).toEqual({ ue: id, annee: id });
    expect(ParametresPvNotesTdSchema.parse({ formation: id, semestre: '2' })).toEqual({ formation: id, semestre: 2 });
    const messages = (v: object) => {
      const r = ParametresPvNotesTdSchema.safeParse(v);
      return r.success ? [] : r.error.issues.map((i) => i.message);
    };
    expect(messages({ matiere: id, ue: id })).toEqual(['erreurs.editions.matiereUeOuFormation']);
    expect(messages({})).toEqual(['erreurs.editions.matiereUeOuFormation']);
    expect(messages({ formation: id })).toEqual(['erreurs.editions.semestreFormation']);
    expect(MOTIFS_MANQUE_PV).toContain('ANONYMAT_NON_LEVE');
  });

  it('ParametresResultatsMatiereSchema : une matière ou une UE, pas les deux ni aucune', () => {
    expect(ParametresResultatsMatiereSchema.parse({ session: id, matiere: id })).toEqual({ session: id, matiere: id });
    expect(ParametresResultatsMatiereSchema.parse({ session: id, ue: id })).toEqual({ session: id, ue: id });
    const deux = ParametresResultatsMatiereSchema.safeParse({ session: id, matiere: id, ue: id });
    expect(deux.success ? [] : deux.error.issues.map((i) => i.message)).toEqual(['erreurs.editions.matiereOuUe']);
    expect(ParametresResultatsMatiereSchema.safeParse({ session: id }).success).toBe(false);
  });
});
