import { describe, expect, it } from 'vitest';
import {
  CoherenceEpreuveSchema,
  CopieAnonymeSchema,
  CopieMasqueeSchema,
  EnTeteSaisieSchema,
  EnTeteSaisiSchema,
  EtudiantSansEnTeteSchema,
  InscritEpreuveSchema,
  InscritsRequeteSchema,
  IntervalleSchema,
  LeveeAnonymatSchema,
  PublicationSessionSchema,
  DemandePublicationCreationSchema,
  RefusPublicationSchema,
  NoteSurVingtSchema,
  PointageNotesSchema,
  PresentsSaisieSchema,
  SaisieNoteSchema,
  SessionCreationSchema,
  TerminerSaisieSchema,
  VueNotesSchema,
  ChangementModeCalculSchema,
} from './evaluations.js';
import { GenerationProgrammesSchema } from './programme.js';

const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? [] : r.error!.issues.map((i) => i.message);

describe('contrats des sessions et des en-têtes (É-10, É-13)', () => {
  it('SessionCreationSchema : type NORMALE par défaut, semestre 1 ou 2', () => {
    const id = '00000000-0000-4000-8000-000000000000';
    expect(SessionCreationSchema.parse({ anneeId: id, semestre: 2 })).toEqual({
      anneeId: id,
      semestre: 2,
      type: 'NORMALE',
      modeCalcul: 'PONDERE',
    });
    expect(SessionCreationSchema.safeParse({ anneeId: id, semestre: 3 }).success).toBe(false);
    expect(SessionCreationSchema.parse({ anneeId: id, semestre: 1, modeCalcul: 'SIMPLE' }).modeCalcul).toBe('SIMPLE');
    expect(SessionCreationSchema.safeParse({ anneeId: id, semestre: 1, modeCalcul: 'AUTRE' }).success).toBe(false);
  });

  it('RG-65 ChangementModeCalculSchema : mode connu et motif obligatoire', () => {
    expect(ChangementModeCalculSchema.parse({ modeCalcul: 'SIMPLE', motif: 'Décision du jury de faculté' })).toEqual({
      modeCalcul: 'SIMPLE',
      motif: 'Décision du jury de faculté',
    });
    expect(ChangementModeCalculSchema.safeParse({ modeCalcul: 'SIMPLE' }).success).toBe(false);
    expect(ChangementModeCalculSchema.safeParse({ modeCalcul: 'AUTRE', motif: 'Motif valable' }).success).toBe(false);
  });

  it('EnTeteSaisieSchema : numéro à quatre chiffres, matricule en majuscules', () => {
    expect(EnTeteSaisieSchema.parse({ numeroAnonymat: ' 0457 ', matricule: ' 26em0001a ' })).toEqual({
      numeroAnonymat: '0457',
      matricule: '26EM0001A',
    });
    expect(messages(EnTeteSaisieSchema.safeParse({ numeroAnonymat: '457', matricule: 'X' }))).toContain(
      'erreurs.copie.numeroFormat',
    );
  });

  it('IntervalleSchema : fin après le début, plage générale par défaut', () => {
    expect(IntervalleSchema.parse({ debut: '0401', fin: '0542' })).toEqual({
      debut: '0401',
      fin: '0542',
      formationId: null,
    });
    expect(messages(IntervalleSchema.safeParse({ debut: '0542', fin: '0401' }))).toContain(
      'erreurs.epreuve.intervalle',
    );
  });

  it('PresentsSaisieSchema : entier positif ou nul, référence facultative (RG-56)', () => {
    expect(PresentsSaisieSchema.parse({ nombre: 0 })).toEqual({ nombre: 0 });
    expect(PresentsSaisieSchema.parse({ nombre: 42, reference: ' EM-12 ', version: 3 })).toEqual({
      nombre: 42,
      reference: 'EM-12',
      version: 3,
    });
    for (const nombre of [-1, 1.5, '12']) expect(PresentsSaisieSchema.safeParse({ nombre }).success).toBe(false);
    expect(PresentsSaisieSchema.safeParse({}).success).toBe(false);
  });

  it('pointage des notes : référence de la fiche obligatoire ; fin de saisie : corps facultatif', () => {
    expect(messages(PointageNotesSchema.safeParse({ referenceFicheReport: ' ' }))).toContain(
      'erreurs.epreuve.referenceFiche',
    );
    expect(TerminerSaisieSchema.parse(undefined)).toEqual({});
    expect(messages(InscritsRequeteSchema.safeParse({ matricule: 'ab' }))).toContain('erreurs.copie.rechercheCourte');
  });

  it('LeveeAnonymatSchema : confirmation « LEVER » exigée', () => {
    expect(LeveeAnonymatSchema.safeParse({ motif: 'Levée après double contrôle', confirmation: 'LEVER' }).success).toBe(
      true,
    );
    expect(
      messages(LeveeAnonymatSchema.safeParse({ motif: 'Levée après double contrôle', confirmation: 'oui' })),
    ).toContain('erreurs.anonymat.confirmation');
  });

  it('PublicationSessionSchema : motif obligatoire, version facultative', () => {
    expect(PublicationSessionSchema.safeParse({ motif: 'Publication du semestre 1', version: 3 }).success).toBe(true);
    expect(PublicationSessionSchema.safeParse({ version: 3 }).success).toBe(false);
  });

  it('DemandePublicationCreationSchema et RefusPublicationSchema : motif obligatoire', () => {
    expect(DemandePublicationCreationSchema.safeParse({ motif: 'Résultats contrôlés', version: 2 }).success).toBe(true);
    expect(DemandePublicationCreationSchema.safeParse({ version: 2 }).success).toBe(false);
    expect(RefusPublicationSchema.safeParse({ motif: 'Retenues à revoir' }).success).toBe(true);
    expect(RefusPublicationSchema.safeParse({ motif: 'court' }).success).toBe(false);
  });

  it('GenerationProgrammesSchema : une formation ou une année', () => {
    expect(GenerationProgrammesSchema.safeParse({ formation: '00000000-0000-4000-8000-000000000000' }).success).toBe(
      true,
    );
    expect(messages(GenerationProgrammesSchema.safeParse({}))).toContain('erreurs.programme.perimetreRequis');
  });
});

describe('contrats de la saisie par anonymat (É-11, RG-06)', () => {
  it('NoteSurVingtSchema : virgule ou point, deux décimales au plus, 0 à 20', () => {
    expect(NoteSurVingtSchema.parse('12,75')).toBe('12.75');
    expect(NoteSurVingtSchema.parse(12.5)).toBe('12.5');
    expect(messages(NoteSurVingtSchema.safeParse('21'))).toContain('erreurs.note.horsBareme');
    expect(messages(NoteSurVingtSchema.safeParse('1.234'))).toContain('erreurs.note.format');
    expect(messages(NoteSurVingtSchema.safeParse('-1'))).toContain('erreurs.note.format');
  });

  it('SaisieNoteSchema : ABSENT = note vide ; présent = note obligatoire', () => {
    expect(SaisieNoteSchema.parse({ note: '10', version: 0 })).toMatchObject({ note: '10', absent: false });
    expect(SaisieNoteSchema.parse({ absent: true, version: 1, motif: 'Absent selon la liste' })).toMatchObject({
      absent: true,
    });
    expect(messages(SaisieNoteSchema.safeParse({ note: '10', absent: true, version: 0 }))).toContain(
      'erreurs.note.absentAvecNote',
    );
    expect(messages(SaisieNoteSchema.safeParse({ version: 0 }))).toContain('erreurs.note.requise');
  });
});

describe('formes strictes des réponses servies aux opérateurs (invariant 3)', () => {
  it('CopieAnonymeSchema et VueNotesSchema refusent tout champ d’identité', () => {
    const copie = { id: 'c', numeroAnonymat: '0401', note: '12.50', absent: false, version: 1 };
    expect(CopieAnonymeSchema.parse(copie)).toEqual(copie);
    expect(CopieAnonymeSchema.safeParse({ ...copie, matricule: '26EM0001A' }).success).toBe(false);
    const vue = {
      contexte: {
        epreuveId: 'e',
        codeMatiere: 'MA1',
        intitule: 'Matière',
        intituleEn: null,
        ue: 'UE1',
        semestre: 1,
        typeSession: 'NORMALE',
        etatSession: 'SAISIE',
        notesValidees: false,
        notesTerminees: false,
      },
      compteurs: { copies: 1, notees: 1, absentes: 0, sansNote: 0 },
      copies: [copie],
    };
    expect(VueNotesSchema.safeParse(vue).success).toBe(true);
    expect(VueNotesSchema.safeParse({ ...vue, copies: [{ ...copie, inscriptionId: 'i' }] }).success).toBe(false);
    expect(VueNotesSchema.safeParse({ ...vue, contexte: { ...vue.contexte, noms: 'X' } }).success).toBe(false);
  });

  it('vues de l’opérateur des en-têtes : numéros seuls, en-tête en cours seul', () => {
    expect(CopieMasqueeSchema.safeParse({ numeroAnonymat: '0401', aNote: true, noms: 'X' }).success).toBe(false);
    const enTete = {
      id: 'c',
      numeroAnonymat: '0401',
      matriculeSaisi: '26EM0001A',
      rattachement: 'RATTACHEE',
      etudiant: { noms: 'NGONO', prenoms: 'Marie', formation: 'L1 SEG' },
      composeSansAutorisation: false,
      horsIntervalle: false,
    };
    expect(EnTeteSaisiSchema.safeParse(enTete).success).toBe(true);
    expect(EnTeteSaisiSchema.safeParse({ ...enTete, inscriptionId: 'i' }).success).toBe(false);
    const inscrit = {
      matricule: 'M',
      noms: 'N',
      prenoms: 'P',
      formation: 'L1 SEG',
      autorise: true,
      aDejaUneCopie: false,
    };
    expect(InscritEpreuveSchema.safeParse({ ...inscrit, numeroAnonymat: '0401' }).success).toBe(false);
  });

  it('cohérence des effectifs (RG-58) : des nombres et des codes, aucune identité à aucun niveau', () => {
    const coherence = {
      epreuveId: 'e',
      codeMatiere: 'MA1',
      effectifs: { inscrits: 30, solvables: 28, presents: null, copies: 27, enTetes: 26 },
      controles: [
        { code: 'SOLVABLES_INSCRITS', etat: 'CONFORME', ecart: 0 },
        { code: 'PRESENTS_SOLVABLES', etat: 'EN_ATTENTE', ecart: null },
        { code: 'COPIES_PRESENTS', etat: 'EN_ATTENTE', ecart: null },
        { code: 'EN_TETES_COPIES', etat: 'ALERTE', ecart: 1 },
      ],
      identification: { copiesNonRattachees: 1, enTetesRestants: null, candidats: 4, resolution: 'ARBITRAGE' },
    };
    expect(CoherenceEpreuveSchema.parse(coherence)).toEqual(coherence);
    expect(CoherenceEpreuveSchema.safeParse({ ...coherence, candidats: [{ matricule: 'M' }] }).success).toBe(false);
    expect(
      CoherenceEpreuveSchema.safeParse({ ...coherence, effectifs: { ...coherence.effectifs, noms: 'X' } }).success,
    ).toBe(false);
    expect(
      CoherenceEpreuveSchema.safeParse({
        ...coherence,
        identification: { ...coherence.identification, matricule: 'M' },
      }).success,
    ).toBe(false);
    expect(
      CoherenceEpreuveSchema.safeParse({
        ...coherence,
        controles: [{ code: 'EN_TETES_COPIES', etat: 'ALERTE', ecart: 1, numeroAnonymat: '0401' }],
      }).success,
    ).toBe(false);
    expect(
      CoherenceEpreuveSchema.safeParse({ ...coherence, controles: [{ code: 'AUTRE', etat: 'ALERTE', ecart: 1 }] })
        .success,
    ).toBe(false);
  });

  it('inscrits sans en-tête : identité pour le rattachement, jamais de numéro d’anonymat', () => {
    const etudiant = {
      inscriptionId: 'i',
      matricule: 'M',
      noms: 'N',
      prenoms: 'P',
      formation: 'L1 SEG',
      autorise: false,
    };
    expect(EtudiantSansEnTeteSchema.parse(etudiant)).toEqual(etudiant);
    expect(EtudiantSansEnTeteSchema.safeParse({ ...etudiant, numeroAnonymat: '0401' }).success).toBe(false);
  });
});
