// Exemples chiffrés des règles de gestion (§ 4, E1 à E30) et cas limites de la partie 30 (A11, L01 à L15).
// E10, E11 et E21 (paiements, moratoires, retenues) relèvent de autorisation.test.ts et du service de publication.
import { Decimal } from 'decimal.js';
import { describe, expect, it } from 'vitest';
import { calculerSession } from './session.js';
import type {
  CopieExamen,
  DecisionJury,
  EntreeCalcul,
  InscriptionCalcul,
  LigneProgrammeCalcul,
  MatiereCalcul,
  ReglesCalcul,
  ResultatAnnee,
  ResultatMatiere,
  ResultatSemestre,
  ResultatUe,
  SaisieTd,
  SortieCalcul,
  UeCalcul,
} from './types.js';

const D = (v: Decimal.Value) => new Decimal(v);
const f = (v: Decimal | null | undefined) => (v === null || v === undefined ? null : v.toFixed(2));

// Grille officielle (§ 1, RG-27).
const GRILLE = (
  [
    ['0', 'F', '0', 'Échec', 'Failed', 'E / F'],
    ['6', 'E', '0', 'Échec', 'Failed', 'E / F'],
    ['7', 'D', '1', 'Insuffisant', 'Poor', 'I / P'],
    ['8', 'D+', '1.3', 'Insuffisant', 'Poor', 'I / P'],
    ['9', 'C-', '1.7', 'Insuffisant', 'Poor', 'I / P'],
    ['10', 'C', '2', 'Passable', 'Average', 'P / A'],
    ['11', 'C+', '2.3', 'Passable', 'Average', 'P / A'],
    ['12', 'B-', '2.7', 'Assez-bien', 'Fairly good', 'AB / FG'],
    ['13', 'B', '3', 'Assez-bien', 'Fairly good', 'AB / FG'],
    ['14', 'B+', '3.3', 'Bien', 'Good', 'B / G'],
    ['15', 'A-', '3.7', 'Bien', 'Good', 'B / G'],
    ['16', 'A', '3.8', 'Très bien', 'Very good', 'TB / VG'],
    ['18', 'A+', '4', 'Excellent', 'Excellent', 'Ex'],
  ] as const
).map(([min, cote, points, mentionFr, mentionEn, abrege]) => ({ min, cote, points, mentionFr, mentionEn, abrege }));

// Valeurs par défaut du jeu de règles (§ 1) lues par le moteur.
const REGLES: ReglesCalcul = {
  td: { presenceMax: 8, controleContinuMax: 12, ccSeulMax: 20 },
  arrondi: { decimales: 2, mode: 'HALF_UP' },
  grilleNotation: GRILLE,
  seuilValidation: { matiere: '10', ue: '10' },
  ponderationUe: 'CREDITS',
  statistiques: {
    tranchesNotes: ['0', '2', '4', '6', '8', '10', '12', '14', '16', '18', '20'],
    tranchesCredits: ['0', '15', '20', '25', '30', '35', '40', '43', '45', '50', '55', '60'],
  },
  classement: { ordre: 'DECROISSANT' },
  mentionRattrapage: '(R)',
  redoublement: { conserveAcquis: 'UE_ET_MATIERE', tdMatiereReprise: 'REFAIT' },
};
const avecReprise = (tdMatiereReprise: ReglesCalcul['redoublement']['tdMatiereReprise']): ReglesCalcul => ({
  ...REGLES,
  redoublement: { ...REGLES.redoublement, tdMatiereReprise },
});

// ---------- Fabriques ----------

function matiere(
  id: string,
  ueId: string,
  credits: Decimal.Value,
  p: { ee?: number; td?: number; tpe?: number; mode?: MatiereCalcul['modeTd']; coefficient?: Decimal.Value } = {},
): MatiereCalcul {
  return {
    id,
    code: id.toUpperCase(),
    ueId,
    credits: D(credits),
    coefficient: p.coefficient === undefined ? null : D(p.coefficient),
    poidsEe: D(p.ee ?? 70),
    poidsTd: D(p.td ?? 30),
    poidsTpe: D(p.tpe ?? 0),
    modeTd: p.mode ?? 'PRESENCE_ET_CC',
  };
}
// Matière sans TD (maquette « 100 % EE », RG-03).
const sansTd = (id: string, ueId: string, credits: Decimal.Value) => matiere(id, ueId, credits, { ee: 100, td: 0 });
const ue = (id: string, credits: Decimal.Value, semestre: 1 | 2 = 1): UeCalcul => ({
  id,
  code: id.toUpperCase(),
  credits: D(credits),
  semestre,
});
const td = (presence: Decimal.Value | null, cc: Decimal.Value): SaisieTd => ({
  presence: presence === null ? null : D(presence),
  cc: D(cc),
});
const ccSeul = (cc: Decimal.Value) => td(null, cc);
const ex = (note: Decimal.Value): CopieExamen => ({ presence: 'PRESENT', note: D(note) });
const ABSENT: CopieExamen = { presence: 'ABSENT', note: null };
const ligne = (matiereId: string, p: Partial<LigneProgrammeCalcul> = {}): LigneProgrammeCalcul => ({
  matiereId,
  type: 'COURANTE',
  dispensee: false,
  noteTdReportee: null,
  ...p,
});

function inscription(id: string, p: Partial<InscriptionCalcul> & { lignes?: string[] } = {}): InscriptionCalcul {
  const { lignes, ...reste } = p;
  return {
    id,
    nom: id.toUpperCase(),
    statut: 'NOUVEAU',
    programmeValide: false,
    programme: (lignes ?? Object.keys(p.examens ?? {})).map((m) => ligne(m)),
    notesTd: {},
    examens: {},
    acquis: {},
    ...reste,
  };
}

function entree(p: Partial<EntreeCalcul> & Pick<EntreeCalcul, 'matieres' | 'ues' | 'inscriptions'>): EntreeCalcul {
  return { session: { id: 's', semestre: 1, type: 'NORMALE' }, decisions: [], ...p };
}

const RATTRAPAGE = { id: 'sr', semestre: 1 as const, type: 'RATTRAPAGE' as const };

function decision(id: string, p: Partial<DecisionJury>): DecisionJury {
  return {
    id,
    type: 'COLLECTIVE',
    portee: 'MATIERE',
    referenceId: 'm',
    inscriptionId: null,
    borneInferieure: null,
    borneSuperieure: null,
    noteAttribuee: null,
    creditsAttribues: null,
    ordre: 1,
    statut: 'ACTIVE',
    ...p,
  };
}
const bande = (inf: Decimal.Value, sup: Decimal.Value, note: Decimal.Value) => ({
  borneInferieure: D(inf),
  borneSuperieure: D(sup),
  noteAttribuee: D(note),
});

// ---------- Lecture des résultats ----------

function res(s: SortieCalcul, i: string, niveau: 'MATIERE', ref: string): ResultatMatiere;
function res(s: SortieCalcul, i: string, niveau: 'UE', ref: string): ResultatUe;
function res(s: SortieCalcul, i: string, niveau: 'SEMESTRE', ref?: string): ResultatSemestre;
function res(s: SortieCalcul, i: string, niveau: 'ANNEE', ref?: string): ResultatAnnee;
function res(s: SortieCalcul, i: string, niveau: string, ref?: string) {
  const r = s.resultats.find(
    (x) => x.inscriptionId === i && x.niveau === niveau && (ref === undefined || x.referenceId === ref),
  );
  if (r === undefined) throw new Error(`résultat ${i} ${niveau} ${ref} absent`);
  return r;
}
const bloquantes = (s: SortieCalcul) => s.anomalies.filter((a) => a.bloquante).map((a) => a.code);

// Une matière, une UE, un étudiant.
function uneMatiere(
  m: MatiereCalcul,
  notesTd: InscriptionCalcul['notesTd'],
  examen: CopieExamen | undefined,
  r = REGLES,
) {
  const i = inscription('i', { lignes: [m.id], notesTd, examens: { [m.id]: examen } });
  const s = calculerSession(entree({ matieres: [m], ues: [ue(m.ueId, m.credits)], inscriptions: [i] }), r);
  return { s, m: res(s, 'i', 'MATIERE', m.id), u: res(s, 'i', 'UE', m.ueId) };
}

// ---------- RG-01 à RG-06 : note finale ----------

describe('RG-01 à RG-06 note finale d’une matière', () => {
  const m = matiere('m', 'u', 4);

  it('RG-02 E1 : TD 6/8 + 9/12 ; examen 10 → TD 15 ; 0,30 × 15 + 0,70 × 10 = 11,50 VALIDE', () => {
    const { s, m: r } = uneMatiere(m, { m: td(6, 9) }, ex(10));
    expect([f(r.noteTd), f(r.noteExamen), f(r.noteCalculee), r.statut]).toEqual(['15.00', '10.00', '11.50', 'VALIDE']);
    expect(r.appreciation?.cote).toBe('C+');
    expect(s.anomalies).toEqual([]);
  });

  it('RG-02 E2 : TD 4/8 + 5/12 ; examen 9 → TD 9 ; 2,70 + 6,30 = 9,00 NON_VALIDE', () => {
    const { m: r } = uneMatiere(m, { m: td(4, 5) }, ex(9));
    expect([f(r.noteTd), f(r.noteCalculee), r.statut, r.acquise]).toEqual(['9.00', '9.00', 'NON_VALIDE', false]);
  });

  it('RG-03 E3 : matière sans TD ; examen 12,25 → finale 12,25 VALIDE, aucune note de TD demandée', () => {
    const { s, m: r } = uneMatiere(sansTd('m', 'u', 2), {}, ex('12.25'));
    expect([r.noteTd, f(r.noteCalculee), r.statut]).toEqual([null, '12.25', 'VALIDE']);
    expect(s.anomalies).toEqual([]);
  });

  it('RG-06 E4 : TD 7/8 + 11/12 ; ABSENT → pas de note finale, ABSENT, éligible au rattrapage', () => {
    const { s, m: r } = uneMatiere(m, { m: td(7, 11) }, ABSENT);
    expect([f(r.noteTd), r.noteExamen, r.noteCalculee, r.statut]).toEqual(['18.00', null, null, 'ABSENT']);
    expect(s.admisRattrapage).toEqual([{ inscriptionId: 'i', matiereIds: ['m'] }]);
    expect(bloquantes(s)).toEqual([]);
  });

  it('RG-04 E5 : TD 5,5 + 8,25 ; examen 9,33 → TD 13,75 ; 4,125 + 6,531 = 10,656 → 10,66 VALIDE', () => {
    const { m: r } = uneMatiere(m, { m: td('5.5', '8.25') }, ex('9.33'));
    expect([f(r.noteTd), r.noteCalculee?.toFixed(), r.statut]).toEqual(['13.75', '10.66', 'VALIDE']);
  });

  it('RG-01 E6 : présence 8,5/8 → HORS_BAREME (bloquante), aucune note finale', () => {
    const { s, m: r } = uneMatiere(m, { m: td('8.5', 9) }, ex(10));
    expect(s.anomalies).toEqual([
      {
        code: 'HORS_BAREME',
        bloquante: true,
        inscriptionId: 'i',
        matiereId: 'm',
        detail: 'présence et participation 8.5 hors de [0 ; 8]',
      },
    ]);
    expect([r.noteCalculee, r.statut]).toEqual([null, 'INCOMPLET']);
  });

  it('RG-01 E20 : matière CC_SEUL ; CC 13,5/20 ; examen 10 → TD 13,50 ; 4,05 + 7,00 = 11,05', () => {
    const { m: r } = uneMatiere(matiere('m', 'u', 4, { mode: 'CC_SEUL' }), { m: ccSeul('13.5') }, ex(10));
    expect([f(r.noteTd), f(r.noteCalculee)]).toEqual(['13.50', '11.05']);
  });

  it('RG-04 L01 : 0,7 × 8,75 + 0,3 × 12,90 = 9,995 exactement → 10,00 VALIDE', () => {
    const { m: r } = uneMatiere(matiere('m', 'u', 4, { mode: 'CC_SEUL' }), { m: ccSeul('12.90') }, ex('8.75'));
    expect([f(r.noteCalculee), r.statut, r.appreciation?.cote]).toEqual(['10.00', 'VALIDE', 'C']);
  });

  it('RG-04 L02 : TD 5,25 + 7,40 = 12,65 non arrondi ; examen 9 → 3,795 + 6,30 = 10,095 → 10,10', () => {
    const { m: r } = uneMatiere(m, { m: td('5.25', '7.40') }, ex(9));
    expect([f(r.noteTd), f(r.noteCalculee)]).toEqual(['12.65', '10.10']);
  });

  it('RG-06 L03 : copie ABSENT → note vide (jamais 0), non validée, admis au rattrapage (UE sans moyenne)', () => {
    const { s, m: r, u } = uneMatiere(sansTd('m', 'u', 4), {}, ABSENT);
    expect([r.noteExamen, r.noteCalculee, r.statut, r.creditsAcquis.toFixed()]).toEqual([null, null, 'ABSENT', '0']);
    expect([u.noteCalculee, u.statut]).toEqual([null, 'NON_VALIDE']);
    expect(s.admisRattrapage).toEqual([{ inscriptionId: 'i', matiereIds: ['m'] }]);
  });

  it('RG-06 L04 : aucune note ni statut → NOTE_MANQUANTE bloquante, matière, UE et semestre INCOMPLET', () => {
    const { s, m: r, u } = uneMatiere(sansTd('m', 'u', 4), {}, undefined);
    expect(s.anomalies).toEqual([
      {
        code: 'NOTE_MANQUANTE',
        bloquante: true,
        inscriptionId: 'i',
        matiereId: 'm',
        detail: "note d'examen manquante",
      },
    ]);
    expect([r.statut, u.statut, res(s, 'i', 'SEMESTRE').statut]).toEqual(['INCOMPLET', 'INCOMPLET', 'INCOMPLET']);
    const present = uneMatiere(sansTd('m', 'u', 4), {}, { presence: 'PRESENT', note: null });
    expect(bloquantes(present.s)).toEqual(['NOTE_MANQUANTE']);
  });

  it('RG-01 L15 : examen 21 ou présence 9 → HORS_BAREME, jamais calculés', () => {
    expect(bloquantes(uneMatiere(m, { m: td(5, 5) }, ex(21)).s)).toEqual(['HORS_BAREME']);
    expect(bloquantes(uneMatiere(m, { m: td(9, 5) }, ex(10)).s)).toEqual(['HORS_BAREME']);
    // Toutes les anomalies d'une matière sont signalées ensemble.
    expect(bloquantes(uneMatiere(m, {}, ex(-1)).s)).toEqual(['HORS_BAREME', 'NOTE_MANQUANTE']);
  });

  it('RG-02 TPE : pondéré quand la maquette lui donne un poids ; manquant → NOTE_MANQUANTE', () => {
    const tpe = matiere('m', 'u', 4, { ee: 60, td: 30, tpe: 10 });
    const i = inscription('i', {
      lignes: ['m'],
      notesTd: { m: td(6, 9) },
      notesTpe: { m: D(12) },
      examens: { m: ex(10) },
    });
    const s = calculerSession(entree({ matieres: [tpe], ues: [ue('u', 4)], inscriptions: [i] }), REGLES);
    expect([f(res(s, 'i', 'MATIERE', 'm').noteCalculee), f(res(s, 'i', 'MATIERE', 'm').noteTpe)]).toEqual([
      '11.70',
      '12.00',
    ]);
    expect(bloquantes(uneMatiere(tpe, { m: td(6, 9) }, ex(10)).s)).toEqual(['NOTE_MANQUANTE']);
  });
});

// ---------- RG-05 : UE, compensation, crédits ----------

// ---------- RG-65 : mode de calcul de la session ----------

describe('RG-65 mode de calcul de la note finale (SIMPLE ou PONDERE)', () => {
  const m = matiere('m', 'u', 4);
  const simple = (p: Pick<EntreeCalcul, 'matieres' | 'ues' | 'inscriptions'> & Partial<EntreeCalcul>) =>
    entree({ session: { id: 's', semestre: 1, type: 'NORMALE', modeCalcul: 'SIMPLE' }, ...p });

  it('RG-65 session SIMPLE : TD 15, examen 12 → 13,50 (pondéré : 12,90) ; l’UE reste pondérée par les crédits', () => {
    const i = inscription('i', { lignes: ['m', 'n'], notesTd: { m: td(6, 9) }, examens: { m: ex(12), n: ex(9) } });
    const e = { matieres: [m, sansTd('n', 'u', 2)], ues: [ue('u', 6)], inscriptions: [i] };
    const s = calculerSession(simple(e), REGLES);
    expect(f(res(s, 'i', 'MATIERE', 'm').noteCalculee)).toBe('13.50');
    expect(f(res(s, 'i', 'MATIERE', 'n').noteCalculee)).toBe('9.00'); // sans TD : note d’examen
    expect(f(res(s, 'i', 'UE', 'u').noteCalculee)).toBe('12.00'); // (4 × 13,50 + 2 × 9) / 6
    const p = calculerSession(entree(e), REGLES);
    expect(f(res(p, 'i', 'MATIERE', 'm').noteCalculee)).toBe('12.90');
    expect(p.empreinteEntrees).not.toBe(s.empreinteEntrees);
  });

  it('RG-65 absent : ABSENT, sans note, dans les deux modes', () => {
    const i = inscription('i', { lignes: ['m'], notesTd: { m: td(6, 9) }, examens: { m: ABSENT } });
    const s = calculerSession(simple({ matieres: [m], ues: [ue('u', 4)], inscriptions: [i] }), REGLES);
    expect([res(s, 'i', 'MATIERE', 'm').noteCalculee, res(s, 'i', 'MATIERE', 'm').statut]).toEqual([null, 'ABSENT']);
  });

  it('RG-65 rattrapage : la note SR remplace l’examen, moyenne simple avec le TD conservé', () => {
    const i = inscription('i', {
      lignes: ['m'],
      notesTd: { m: td(4, 4) },
      examens: { m: ex(6) },
      examensRattrapage: { m: ex(13) },
    });
    const s = calculerSession(
      entree({
        session: { ...RATTRAPAGE, modeCalcul: 'SIMPLE' },
        matieres: [m],
        ues: [ue('u', 4)],
        inscriptions: [i],
      }),
      REGLES,
    );
    expect(f(res(s, 'i', 'MATIERE', 'm').noteCalculee)).toBe('10.50'); // (13 + 8) / 2
  });

  it('RG-65 décision NOTE_EXAMEN : la note finale délibérée est recalculée dans le mode de la session', () => {
    const d = decision('d', { portee: 'NOTE_EXAMEN', ...bande(8, 10, 10) });
    const i = inscription('i', { lignes: ['m'], notesTd: { m: td(3, 3) }, examens: { m: ex('8.50') } });
    const s = calculerSession(simple({ matieres: [m], ues: [ue('u', 4)], inscriptions: [i], decisions: [d] }), REGLES);
    const r = res(s, 'i', 'MATIERE', 'm');
    expect([f(r.noteCalculee), f(r.noteDeliberee)]).toEqual(['7.25', '8.00']); // (8,5 + 6) / 2 ; (10 + 6) / 2
  });
});

describe('RG-05 validation par UE et compensation', () => {
  function ueDeux(n1: Decimal.Value, c1: Decimal.Value, n2: Decimal.Value, c2: Decimal.Value, r = REGLES) {
    const matieres = [sansTd('m1', 'u', c1), sansTd('m2', 'u', c2)];
    const i = inscription('i', { examens: { m1: ex(n1), m2: ex(n2) } });
    const s = calculerSession(entree({ matieres, ues: [ue('u', D(c1).plus(c2))], inscriptions: [i] }), r);
    return { s, u: res(s, 'i', 'UE', 'u'), m1: res(s, 'i', 'MATIERE', 'm1'), m2: res(s, 'i', 'MATIERE', 'm2') };
  }

  it('RG-05 E18 : M1 (4 cr.) 8,50 ; M2 (2 cr.) 13,00 → UE 10,00 VALIDE ; M1 NON_VALIDE mais acquise ; 6 crédits', () => {
    const { s, u, m1 } = ueDeux('8.50', 4, 13, 2);
    expect([f(u.noteCalculee), u.statut, u.creditsAcquis.toFixed()]).toEqual(['10.00', 'VALIDE', '6']);
    expect([m1.statut, m1.acquise, m1.acquisition, m1.creditsAcquis.toFixed()]).toEqual([
      'NON_VALIDE',
      true,
      'COMPENSATION',
      '4',
    ]);
    expect(s.admisRattrapage).toEqual([]);
  });

  it('RG-05 E19 : M1 8,50 ; M2 11,00 → UE 9,333… → 9,33 NON_VALIDE ; M2 acquise ; M1 à reprendre', () => {
    const { s, u, m1, m2 } = ueDeux('8.50', 4, 11, 2);
    expect([f(u.noteCalculee), u.statut, u.creditsAcquis.toFixed()]).toEqual(['9.33', 'NON_VALIDE', '2']);
    expect([m2.acquisition, m1.acquise]).toEqual(['NOTE', false]);
    expect(s.admisRattrapage).toEqual([{ inscriptionId: 'i', matiereIds: ['m1'] }]);
    expect(s.acquisACreer.map((a) => `${a.niveau} ${a.reference}`)).toEqual(['MATIERE m2']); // pas d'acquis d'UE
  });

  it('RG-05 E23 : UE de 12 crédits, 4 matières de 3 crédits (6,80 ; 12,50 ; 8,40 ; 11,80) → 9,88 NON_VALIDE, 6 crédits', () => {
    const notes = ['6.80', '12.50', '8.40', '11.80'];
    const matieres = notes.map((_, k) => sansTd(`m${k}`, 'u', 3));
    const i = inscription('i', { examens: Object.fromEntries(notes.map((n, k) => [`m${k}`, ex(n)])) });
    const u = res(calculerSession(entree({ matieres, ues: [ue('u', 12)], inscriptions: [i] }), REGLES), 'i', 'UE', 'u');
    expect([f(u.noteCalculee), u.statut, u.creditsAcquis.toFixed()]).toEqual(['9.88', 'NON_VALIDE', '6']);
  });

  it('RG-05 E24 : UE de 6 crédits, 3 matières de 2 crédits (8,10 ; 4,15 ; 11,73) → 7,99 NON_VALIDE, 2 crédits', () => {
    const notes = ['8.10', '4.15', '11.73'];
    const matieres = notes.map((_, k) => sansTd(`m${k}`, 'u', 2));
    const i = inscription('i', { examens: Object.fromEntries(notes.map((n, k) => [`m${k}`, ex(n)])) });
    const u = res(calculerSession(entree({ matieres, ues: [ue('u', 6)], inscriptions: [i] }), REGLES), 'i', 'UE', 'u');
    expect([f(u.noteCalculee), u.statut, u.creditsAcquis.toFixed()]).toEqual(['7.99', 'NON_VALIDE', '2']);
  });

  it('RG-05 L05 : A 8,50 (4 cr.), B 12,00 (2 cr.) → UE 9,67 non validée ; 2 crédits ; A au rattrapage', () => {
    const { s, u } = ueDeux('8.50', 4, 12, 2);
    expect([f(u.noteCalculee), u.statut, u.creditsAcquis.toFixed()]).toEqual(['9.67', 'NON_VALIDE', '2']);
    expect(s.admisRattrapage).toEqual([{ inscriptionId: 'i', matiereIds: ['m1'] }]);
  });

  it('RG-05 L06 : A 9,00 (2 cr.), B 11,50 (4 cr.) → UE 10,67 validée ; 6 crédits ; A compensée, pas de rattrapage', () => {
    const { s, u, m1 } = ueDeux(9, 2, '11.50', 4);
    expect([f(u.noteCalculee), u.statut, u.creditsAcquis.toFixed(), m1.acquisition]).toEqual([
      '10.67',
      'VALIDE',
      '6',
      'COMPENSATION',
    ]);
    expect(s.admisRattrapage).toEqual([]);
    expect(s.acquisACreer.map((a) => `${a.niveau} ${a.code} ${f(a.noteFinale)} ${a.creditsAcquis}`)).toEqual([
      'MATIERE M1 9.00 2',
      'MATIERE M2 11.50 4',
      'UE U 10.67 6',
    ]);
  });

  it('RG-05 COEFFICIENTS : moyenne pondérée par les coefficients (à défaut, les crédits)', () => {
    const r: ReglesCalcul = { ...REGLES, ponderationUe: 'COEFFICIENTS' };
    const matieres = [matiere('m1', 'u', 4, { ee: 100, td: 0, coefficient: 1 }), sansTd('m2', 'u', 2)];
    const i = inscription('i', { examens: { m1: ex(8), m2: ex(14) } });
    // (1 × 8 + 2 × 14) / 3 = 12,00 (par les crédits : (32 + 28) / 6 = 10,00)
    const u = res(calculerSession(entree({ matieres, ues: [ue('u', 6)], inscriptions: [i] }), r), 'i', 'UE', 'u');
    expect(f(u.noteCalculee)).toBe('12.00');
  });

  it('RG-06 E29 : absent à l’examen, TD 12 → note vide, ABSENT ; aucune moyenne d’UE ni de semestre', () => {
    const matieres = [matiere('m1', 'u', 4, { mode: 'CC_SEUL' }), sansTd('m2', 'u', 2)];
    const i = inscription('i', { notesTd: { m1: ccSeul(12) }, examens: { m1: ABSENT, m2: ex(14) } });
    const s = calculerSession(entree({ matieres, ues: [ue('u', 6)], inscriptions: [i] }), REGLES);
    const m1 = res(s, 'i', 'MATIERE', 'm1');
    expect([f(m1.noteTd), m1.noteExamen, m1.statut]).toEqual(['12.00', null, 'ABSENT']);
    const u = res(s, 'i', 'UE', 'u');
    expect([u.noteCalculee, u.noteDeliberee, u.statut, u.creditsAcquis.toFixed(), u.appreciation]).toEqual([
      null,
      null,
      'NON_VALIDE',
      '2',
      null,
    ]);
    const sem = res(s, 'i', 'SEMESTRE');
    expect([sem.noteCalculee, sem.mgp, sem.statut]).toEqual([null, null, 'NON_VALIDE']);
    expect(s.anomalies.map((a) => [a.code, a.bloquante])).toEqual([['MOYENNE_NON_CALCULEE', false]]);
    expect(s.classement).toEqual([]);
  });
});

// ---------- RG-27 : semestre, cote, MGP ----------

describe('RG-27 semestre, cote et moyenne pondérée sur 4', () => {
  it('RG-27 relevé de SYGETU : UE 13,47 / 10,13 / 12,83 / 12,17 (15 cr.) → B, C, B-, B- ; MGP 2,60 ; 12,15 → B-', () => {
    const notes = ['13.47', '10.13', '12.83', '12.17'];
    const matieres = notes.map((_, k) => sansTd(`m${k}`, `u${k}`, 15));
    const ues = notes.map((_, k) => ue(`u${k}`, 15));
    const i = inscription('i', { examens: Object.fromEntries(notes.map((n, k) => [`m${k}`, ex(n)])) });
    const s = calculerSession(entree({ matieres, ues, inscriptions: [i] }), REGLES);
    expect(ues.map((u) => res(s, 'i', 'UE', u.id).appreciation?.cote)).toEqual(['B', 'C', 'B-', 'B-']);
    const sem = res(s, 'i', 'SEMESTRE');
    expect([f(sem.noteCalculee), f(sem.mgp), sem.appreciation?.cote, sem.appreciation?.mentionFr]).toEqual([
      '12.15',
      '2.60',
      'B-',
      'Assez-bien',
    ]);
    expect([sem.credits.toFixed(), sem.creditsAcquis.toFixed(), sem.statut]).toEqual(['60', '60', 'VALIDE']);
  });

  it('RG-04 moyenne du semestre arrondie une seule fois, pondérée par les crédits des UE', () => {
    // (6 × 10,50 + 6 × 12,10 + 6 × 9,20) / 18 = 10,6
    const notes = ['10.50', '12.10', '9.20'];
    const matieres = notes.map((_, k) => sansTd(`m${k}`, `u${k}`, 6));
    const i = inscription('i', { examens: Object.fromEntries(notes.map((n, k) => [`m${k}`, ex(n)])) });
    const s = calculerSession(
      entree({ matieres, ues: notes.map((_, k) => ue(`u${k}`, 6)), inscriptions: [i] }),
      REGLES,
    );
    const sem = res(s, 'i', 'SEMESTRE', 'S1');
    expect([f(sem.noteCalculee), sem.creditsAcquis.toFixed(), sem.statut]).toEqual(['10.60', '12', 'NON_VALIDE']);
  });
});

// ---------- RG-11 : rattrapage ----------

describe('RG-11 session de rattrapage', () => {
  function rattrapage(
    m: MatiereCalcul,
    notesTd: InscriptionCalcul['notesTd'],
    sn: CopieExamen,
    sr: CopieExamen | undefined,
  ) {
    const i = inscription('i', { lignes: [m.id], notesTd, examens: { [m.id]: sn }, examensRattrapage: { [m.id]: sr } });
    const s = calculerSession(
      entree({ session: RATTRAPAGE, matieres: [m], ues: [ue(m.ueId, m.credits)], inscriptions: [i] }),
      REGLES,
    );
    return { s, r: res(s, 'i', 'MATIERE', m.id) };
  }
  const m = matiere('m', 'u', 4, { mode: 'CC_SEUL' });

  it('RG-11 E9 : SN examen 7, TD 12 → 8,50 NV ; SR 11 → 0,30 × 12 + 0,70 × 11 = 11,30 VALIDE', () => {
    const { s, r } = rattrapage(m, { m: ccSeul(12) }, ex(7), ex(11));
    expect([f(r.noteTd), f(r.noteExamen), f(r.noteCalculee), r.statut]).toEqual(['12.00', '11.00', '11.30', 'VALIDE']);
    expect(s.admisRattrapage).toEqual([{ inscriptionId: 'i', matiereIds: ['m'] }]);
    const sn = uneMatiere(m, { m: ccSeul(12) }, ex(7)).m;
    expect([f(sn.noteCalculee), sn.statut]).toEqual(['8.50', 'NON_VALIDE']);
  });

  it('RG-23b E28 : TD 11 ; SN examen 6 (7,50 NV) ; SR 11 → 11,00 VALIDE, marquée « (R) »', () => {
    const { r } = rattrapage(m, { m: ccSeul(11) }, ex(6), ex(11));
    expect([f(r.noteCalculee), r.statut, r.recomposeRattrapage, r.mentionRattrapage]).toEqual([
      '11.00',
      'VALIDE',
      true,
      '(R)',
    ]);
    expect(f(uneMatiere(m, { m: ccSeul(11) }, ex(6)).m.noteCalculee)).toBe('7.50');
  });

  it('RG-11 L07 : SN examen 6, TD 13 → 8,10 ; SR 11 → 0,7 × 11 + 0,3 × 13 = 11,60, TD conservé', () => {
    const { r } = rattrapage(m, { m: ccSeul(13) }, ex(6), ex(11));
    expect([f(r.noteTd), f(r.noteCalculee)]).toEqual(['13.00', '11.60']);
    expect(f(uneMatiere(m, { m: ccSeul(13) }, ex(6)).m.noteCalculee)).toBe('8.10');
  });

  it('RG-11 note SR inférieure à la note SN : la SR remplace (Q6-bis) ; absent au rattrapage → ABSENT, sans « (R) »', () => {
    expect(f(rattrapage(m, { m: ccSeul(12) }, ex(9), ex(5)).r.noteCalculee)).toBe('7.10');
    const { s, r } = rattrapage(m, { m: ccSeul(12) }, ex(9), ABSENT);
    expect([r.statut, r.noteCalculee, r.recomposeRattrapage, r.mentionRattrapage]).toEqual([
      'ABSENT',
      null,
      false,
      null,
    ]);
    expect(bloquantes(s)).toEqual([]);
  });

  it('RG-11 note de rattrapage manquante → NOTE_MANQUANTE ; une matière non admise garde sa note de SN', () => {
    expect(rattrapage(m, { m: ccSeul(12) }, ex(7), undefined).s.anomalies.map((a) => a.detail)).toEqual([
      'note de rattrapage manquante',
    ]);
    const matieres = [sansTd('m1', 'u', 4), sansTd('m2', 'u', 2)];
    const i = inscription('i', { examens: { m1: ex(8), m2: ex(10) }, examensRattrapage: { m1: ex(12), m2: ex(3) } });
    const s = calculerSession(entree({ session: RATTRAPAGE, matieres, ues: [ue('u', 6)], inscriptions: [i] }), REGLES);
    expect([f(res(s, 'i', 'MATIERE', 'm1').noteCalculee), f(res(s, 'i', 'MATIERE', 'm2').noteCalculee)]).toEqual([
      '12.00',
      '10.00',
    ]);
    expect(res(s, 'i', 'MATIERE', 'm2').recomposeRattrapage).toBe(false);
    expect(f(res(s, 'i', 'UE', 'u').noteCalculee)).toBe('11.33');
    // Fiche de délibération du rattrapage : seules les copies de la session.
    expect(s.statistiques.filter((x) => x.niveau === 'MATIERE').map((x) => [x.referenceId, x.inscrits])).toEqual([
      ['m1', 1],
    ]);
    // Sans copies de rattrapage saisies : note manquante.
    const sans = inscription('i', { examens: { m1: ex(8), m2: ex(10) } });
    expect(
      bloquantes(
        calculerSession(entree({ session: RATTRAPAGE, matieres, ues: [ue('u', 6)], inscriptions: [sans] }), REGLES),
      ),
    ).toEqual(['NOTE_MANQUANTE']);
  });
});

// ---------- RG-13 : décisions du jury ----------

describe('RG-13 décisions du jury', () => {
  function delibere(
    notes: Record<string, Decimal.Value>,
    decisions: DecisionJury[],
    m = sansTd('m', 'u', 4),
    notesTd: InscriptionCalcul['notesTd'] = {},
  ) {
    const inscriptions = Object.entries(notes).map(([id, n]) =>
      inscription(id, { lignes: ['m'], notesTd: notesTd, examens: { m: ex(n) } }),
    );
    return calculerSession(entree({ matieres: [m], ues: [ue('u', 4)], inscriptions, decisions }), REGLES);
  }
  const d1 = decision('d1', { portee: 'MATIERE', ...bande('9.50', 10, 10) });

  it('RG-13 E7 : finale 9,60 ; décision [9,50 ; 10[ → 10 : calculée 9,60, délibérée 10,00, VALIDE, decisionId', () => {
    const s = delibere({ i: '9.60' }, [d1]);
    const r = res(s, 'i', 'MATIERE', 'm');
    expect([f(r.noteCalculee), f(r.noteDeliberee), r.statut, r.decisionId, r.acquisition]).toEqual([
      '9.60',
      '10.00',
      'VALIDE',
      'd1',
      'DECISION_JURY',
    ]);
    // L'UE est recalculée : valeur calculée conservée, valeur délibérée à côté.
    const u = res(s, 'i', 'UE', 'u');
    expect([f(u.noteCalculee), f(u.noteDeliberee), u.decisionId, u.statut]).toEqual(['9.60', '10.00', null, 'VALIDE']);
    expect(s.acquisACreer.map((a) => `${a.niveau} ${f(a.noteFinale)}`)).toEqual(['MATIERE 10.00', 'UE 10.00']);
  });

  it('RG-13 E8 : finale 9,40 ; même décision → inchangé : 9,40 NON_VALIDE, sans décision', () => {
    const r = res(delibere({ i: '9.40' }, [d1]), 'i', 'MATIERE', 'm');
    expect([f(r.noteCalculee), r.noteDeliberee, r.statut, r.decisionId]).toEqual(['9.40', null, 'NON_VALIDE', null]);
  });

  it('RG-13 E25 : 70/30 ; TD 12 ; examen 8,50 ; NOTE_EXAMEN [8 ; 10[ → 10 : 9,55 NV → 7,00 + 3,60 = 10,60 VALIDE', () => {
    const d = decision('d', { portee: 'NOTE_EXAMEN', ...bande(8, 10, 10) });
    const s = delibere({ i: '8.50' }, [d], matiere('m', 'u', 4, { mode: 'CC_SEUL' }), { m: ccSeul(12) });
    const r = res(s, 'i', 'MATIERE', 'm');
    expect([f(r.noteExamen), f(r.noteExamenDeliberee), f(r.noteCalculee), f(r.noteDeliberee), r.statut]).toEqual([
      '8.50',
      '10.00',
      '9.55',
      '10.60',
      'VALIDE',
    ]);
  });

  it('RG-13 E26 : matière 100/0/0 ; examen 9,00 ; même décision → examen 10 → finale 10,00 VALIDE', () => {
    const d = decision('d', { portee: 'NOTE_EXAMEN', ...bande(8, 10, 10) });
    const r = res(delibere({ i: 9 }, [d]), 'i', 'MATIERE', 'm');
    expect([f(r.noteDeliberee), r.statut]).toEqual(['10.00', 'VALIDE']);
  });

  it('RG-13 L08 : bande [8 ; 10[ sur l’examen : 8,00 relevé à 10 puis recalculé ; 10,00 inchangé (borne exclue)', () => {
    const d = decision('d', { portee: 'NOTE_EXAMEN', ...bande(8, 10, 10) });
    const s = delibere({ a: 8, b: 10 }, [d], matiere('m', 'u', 4, { mode: 'CC_SEUL' }), { m: ccSeul(10) });
    const a = res(s, 'a', 'MATIERE', 'm');
    const b = res(s, 'b', 'MATIERE', 'm');
    expect([f(a.noteCalculee), f(a.noteDeliberee), a.decisionId]).toEqual(['8.60', '10.00', 'd']);
    expect([f(b.noteCalculee), b.noteDeliberee, b.noteExamenDeliberee, b.decisionId]).toEqual([
      '10.00',
      null,
      null,
      null,
    ]);
    // La fiche de délibération porte la note d'examen avant délibération.
    const stat = s.statistiques.find((x) => x.niveau === 'MATIERE');
    expect([stat?.inscrits, stat?.presents, stat?.valides]).toEqual([2, 2, 1]);
    expect(stat?.tranches.filter((t) => t.effectif > 0).map((t) => t.min.toFixed())).toEqual(['10', '8']);
  });

  it('RG-13 ordre : collectives puis individuelles, par ordre croissant ; annulées et incomplètes ignorées', () => {
    const decisions = [
      decision('ind', { type: 'INDIVIDUELLE', inscriptionId: 'b', ordre: 0, noteAttribuee: D(12) }),
      decision('c2', { ordre: 2, ...bande(10, 11, '10.50') }),
      decision('c1', { ordre: 1, ...bande(9, 10, 10) }),
      decision('ann', { ordre: 3, statut: 'ANNULEE', ...bande(0, 20, 20) }),
      decision('vide', { ordre: 4, borneInferieure: D(0) }),
    ];
    const s = delibere({ a: 9, b: 9, c: 8 }, decisions);
    // a : 9 → 10 (c1) → 10,50 (c2, qui voit l'effet de c1) ; b : idem puis 12 (individuelle) ; c : hors bande.
    expect(
      ['a', 'b', 'c'].map((i) => [f(res(s, i, 'MATIERE', 'm').noteDeliberee), res(s, i, 'MATIERE', 'm').decisionId]),
    ).toEqual([
      ['10.50', 'c2'],
      ['12.00', 'ind'],
      [null, null],
    ]);
  });

  it('RG-13 NOTE_EXAMEN puis MATIERE puis NOTE_EXAMEN : chaque décision part de la valeur retenue', () => {
    const decisions = [
      decision('e1', { portee: 'NOTE_EXAMEN', ordre: 1, ...bande(8, 10, 9) }),
      decision('m1', { portee: 'MATIERE', ordre: 2, ...bande(9, 10, 11) }),
      decision('e2', { portee: 'NOTE_EXAMEN', ordre: 3, ...bande(9, 10, '9.80') }),
    ];
    const r = res(delibere({ i: 8 }, decisions), 'i', 'MATIERE', 'm');
    // 8 → examen 9 (finale 9) → finale 11 → examen 9,80 : la note finale est recalculée (9,80).
    expect([f(r.noteExamenDeliberee), f(r.noteDeliberee), r.statut, r.decisionId]).toEqual([
      '9.80',
      '9.80',
      'NON_VALIDE',
      'e2',
    ]);
  });

  it('RG-13 UE : bande sur la moyenne de l’UE → UE validée, matières compensées ; sans moyenne ou sans l’UE : ignorée', () => {
    const matieres = [sansTd('m1', 'u', 4), sansTd('m2', 'u', 2), sansTd('x', 'v', 2)];
    const inscriptions = [
      inscription('a', { examens: { m1: ex(9), m2: ex(10) } }), // UE 9,33
      inscription('b', { examens: { m1: ABSENT, m2: ex(10) } }), // UE sans moyenne
      inscription('c', { examens: { x: ex(9) } }), // pas l'UE u
    ];
    const decisions = [decision('du', { portee: 'UE', referenceId: 'u', ...bande(9, 10, 10) })];
    const s = calculerSession(entree({ matieres, ues: [ue('u', 6), ue('v', 2)], inscriptions, decisions }), REGLES);
    const u = res(s, 'a', 'UE', 'u');
    expect([f(u.noteCalculee), f(u.noteDeliberee), u.statut, u.creditsAcquis.toFixed(), u.decisionId]).toEqual([
      '9.33',
      '10.00',
      'VALIDE',
      '6',
      'du',
    ]);
    expect(res(s, 'a', 'MATIERE', 'm1').acquisition).toBe('COMPENSATION');
    expect(res(s, 'b', 'UE', 'u').decisionId).toBeNull();
  });

  it('RG-13 SEMESTRE : bande sur la moyenne du semestre de la session ; autre semestre ignoré', () => {
    const decisions = [
      decision('s2', { portee: 'SEMESTRE', referenceId: 'S2', ...bande(0, 20, 15) }),
      decision('s1', { portee: 'SEMESTRE', referenceId: 'S1', ...bande(9, 10, 10) }),
    ];
    const s = delibere({ i: '9.50' }, decisions);
    const sem = res(s, 'i', 'SEMESTRE');
    expect([f(sem.noteCalculee), f(sem.noteDeliberee), sem.decisionId, sem.appreciation?.cote]).toEqual([
      '9.50',
      '10.00',
      's1',
      'C',
    ]);
  });

  it('RG-13 SEMESTRE par formation : bande sur la moyenne du semestre des seuls inscrits de la formation visée', () => {
    const inscriptions = [
      inscription('i', { lignes: ['m'], examens: { m: ex('9.50') }, formationId: 'L1-ECO' }),
      inscription('j', { lignes: ['m'], examens: { m: ex('9.50') }, formationId: 'L1-GES' }),
    ];
    const decisions = [decision('sf', { portee: 'SEMESTRE', referenceId: 'L1-ECO', ...bande(9, 10, 10) })];
    const s = calculerSession(
      entree({ matieres: [sansTd('m', 'u', 4)], ues: [ue('u', 4)], inscriptions, decisions }),
      REGLES,
    );
    const [i, j] = [res(s, 'i', 'SEMESTRE'), res(s, 'j', 'SEMESTRE')];
    expect([f(i.noteDeliberee), i.decisionId, j.noteDeliberee, j.decisionId]).toEqual(['10.00', 'sf', null, null]);
  });

  // Semestre 2 : 30 crédits acquis au semestre 1, 17 sur 30 au semestre 2 (u3 non validée) → 47 crédits calculés.
  function bilanAnnuel(formations: Record<string, string | undefined>, referenceId: string) {
    const matieres = [sansTd('a', 'u1', 12), sansTd('b', 'u2', 5), sansTd('c', 'u3', 13)];
    const ues = [ue('u1', 12, 2), ue('u2', 5, 2), ue('u3', 13, 2)];
    const inscriptions = Object.entries(formations).map(([id, formationId]) => ({
      ...inscription(id, { examens: { a: ex(12), b: ex(11), c: ex(8) }, creditsAutresSemestres: D(30) }),
      ...(formationId === undefined ? {} : { formationId }),
      examensRattrapage: { c: ex(8) },
    }));
    const decisions = [
      decision('dc', {
        portee: 'CREDITS_ANNUELS',
        referenceId,
        borneInferieure: D(45),
        borneSuperieure: D(50),
        creditsAttribues: D(60),
      }),
    ];
    return calculerSession(
      entree({ session: { id: 's2', semestre: 2, type: 'RATTRAPAGE' }, matieres, ues, inscriptions, decisions }),
      REGLES,
    );
  }

  it('RG-13 E27 : L1, 47 crédits ; CREDITS_ANNUELS [45 ; 50[ → 60 : 60 crédits, UE manquante acquise par le jury', () => {
    const s = bilanAnnuel({ i: 'L1' }, 'L1');
    const annee = res(s, 'i', 'ANNEE');
    expect([annee.creditsCalcules.toFixed(), annee.creditsAcquis.toFixed(), annee.decisionId, annee.passage]).toEqual([
      '47',
      '60',
      'dc',
      null,
    ]);
    const u3 = res(s, 'i', 'UE', 'u3');
    expect([u3.statut, u3.parDecisionJury, u3.creditsAcquis.toFixed(), u3.decisionId, f(u3.noteDeliberee)]).toEqual([
      'VALIDE',
      true,
      '13',
      'dc',
      '8.00',
    ]);
    expect(res(s, 'i', 'UE', 'u1').parDecisionJury).toBe(false);
    expect(res(s, 'i', 'MATIERE', 'c').acquisition).toBe('DECISION_JURY');
    expect([res(s, 'i', 'SEMESTRE').creditsAcquis.toFixed(), res(s, 'i', 'SEMESTRE').statut]).toEqual(['30', 'VALIDE']);
    expect(s.anomalies).toEqual([
      {
        code: 'REGLE_NON_DEFINIE',
        bloquante: false,
        detail: 'RG-12 (Q7) : règle de passage au niveau supérieur non définie ; passage non calculé',
      },
    ]);
    const stat = s.statistiques.find((x) => x.niveau === 'CREDITS_ANNUELS');
    expect(stat?.referenceId).toBe('L1');
    expect(stat?.tranches.filter((t) => t.effectif > 0).map((t) => `${t.min}-${t.max}`)).toEqual(['45-50']);
    expect(stat?.valides).toBe(0);
  });

  it('RG-13 CREDITS_ANNUELS par formation : seule la formation visée passe à 60 ; RG-28 une fiche par formation', () => {
    const s = bilanAnnuel({ i: 'L1-ECO', j: 'L1-GES' }, 'L1-ECO');
    const [i, j] = [res(s, 'i', 'ANNEE'), res(s, 'j', 'ANNEE')];
    expect([i.creditsAcquis.toFixed(), i.decisionId, j.creditsAcquis.toFixed(), j.decisionId]).toEqual([
      '60',
      'dc',
      '47',
      null,
    ]);
    expect(res(s, 'j', 'UE', 'u3').parDecisionJury).toBe(false);
    const fiches = s.statistiques.filter((x) => x.niveau === 'CREDITS_ANNUELS');
    expect(fiches.map((x) => [x.referenceId, x.inscrits, x.valides])).toEqual([
      ['L1-ECO', 1, 0],
      ['L1-GES', 1, 0],
    ]);
  });

  it('RG-13 CREDITS_ANNUELS sur l’identifiant de la session (avant le 23/12/2026) : toutes les formations ; RG-28 fiche « ANNEE » sans formation', () => {
    const s = bilanAnnuel({ i: 'L1-ECO', j: undefined }, 's2');
    expect([res(s, 'i', 'ANNEE').creditsAcquis.toFixed(), res(s, 'j', 'ANNEE').creditsAcquis.toFixed()]).toEqual([
      '60',
      '60',
    ]);
    const fiches = s.statistiques.filter((x) => x.niveau === 'CREDITS_ANNUELS');
    expect(fiches.map((x) => x.referenceId)).toEqual(['ANNEE', 'L1-ECO']);
    // Une autre référence (matière, formation absente) ne vise personne.
    expect(res(bilanAnnuel({ i: 'L1-ECO' }, 'u3'), 'i', 'ANNEE').creditsAcquis.toFixed()).toBe('47');
  });

  it('RG-13 CREDITS_ANNUELS en session du semestre 1 : sans effet (bilan de l’année au semestre 2)', () => {
    const d = decision('dc', { portee: 'CREDITS_ANNUELS', borneInferieure: D(0), creditsAttribues: D(60) });
    const s = delibere({ i: 8 }, [d]);
    expect(res(s, 'i', 'UE', 'u').parDecisionJury).toBe(false);
    expect(s.resultats.some((r) => r.niveau === 'ANNEE')).toBe(false);
  });

  it('RG-20 L10 : matière acquise : note de l’acquis reprise, saisies et décisions ignorées, aucun nouvel acquis', () => {
    const i = inscription('i', {
      programme: [ligne('m', { dispensee: true })],
      examens: { m: ex(2) },
      acquis: { m: { noteFinale: D(13), creditsAcquis: null } },
    });
    const decisions = [
      decision('dm', { portee: 'MATIERE', ...bande(0, 20, 20) }),
      decision('de', { portee: 'NOTE_EXAMEN', ...bande(0, 20, 20) }),
    ];
    const s = calculerSession(
      entree({ matieres: [sansTd('m', 'u', 4)], ues: [ue('u', 4)], inscriptions: [i], decisions }),
      REGLES,
    );
    const r = res(s, 'i', 'MATIERE', 'm');
    expect([f(r.noteCalculee), r.noteDeliberee, r.noteExamen, r.acquisition, r.dispensee, r.decisionId]).toEqual([
      '13.00',
      null,
      null,
      'DISPENSE',
      true,
      null,
    ]);
    expect(s.acquisACreer.map((a) => a.niveau)).toEqual(['UE']);
    expect(s.statistiques.filter((x) => x.niveau === 'MATIERE')).toEqual([]);
  });
});

// ---------- RG-19 à RG-23 : redoublants et dettes ----------

describe('RG-19 à RG-23 redoublants et dettes', () => {
  // UE1 (4 crédits) : A (2 cr., acquise à 12,00, dispensée) + B (2 cr., reprise ; TD 10, examen 9).
  const matieres = [sansTd('a', 'ue1', 2), matiere('b', 'ue1', 2)];
  function redoublant(r: ReglesCalcul, notesTd: InscriptionCalcul['notesTd'] = { b: td(4, 6) }) {
    const i = inscription('i', {
      statut: 'REDOUBLANT',
      programmeValide: true,
      programme: [ligne('a', { dispensee: true }), ligne('b', { type: 'REPRISE', noteTdReportee: D(14) })],
      notesTd,
      examens: { b: ex(r === REGLES ? 9 : 11) },
      acquis: { a: { noteFinale: D(12), creditsAcquis: D(2) } },
    });
    return calculerSession(entree({ matieres, ues: [ue('ue1', 4)], inscriptions: [i] }), r);
  }

  it('RG-20 E13 : A dispensée (12,00), B 3,00 + 6,30 = 9,30 NV ; UE1 (24 + 18,60) / 4 = 10,65 VALIDE ; B compensée ; 4 crédits', () => {
    const s = redoublant(REGLES);
    const b = res(s, 'i', 'MATIERE', 'b');
    expect([f(b.noteCalculee), b.statut, b.acquisition, b.type]).toEqual([
      '9.30',
      'NON_VALIDE',
      'COMPENSATION',
      'REPRISE',
    ]);
    expect(res(s, 'i', 'MATIERE', 'a').acquisition).toBe('DISPENSE');
    const u = res(s, 'i', 'UE', 'ue1');
    expect([f(u.noteCalculee), u.statut, u.creditsAcquis.toFixed()]).toEqual(['10.65', 'VALIDE', '4']);
    expect(s.acquisACreer.map((x) => `${x.niveau} ${x.code} ${f(x.noteTd)}`)).toEqual([
      'MATIERE B 10.00',
      'UE UE1 null',
    ]);
  });

  it('RG-21 E15 : TD ancien 14, nouveau 10, examen 11 : REFAIT 10,70 ; CONSERVE 11,90 ; MEILLEURE 11,90 ; REFAIT sans TD → manquante', () => {
    const b = (r: ReglesCalcul, notesTd?: InscriptionCalcul['notesTd']) =>
      res(redoublant(r, notesTd), 'i', 'MATIERE', 'b');
    expect(f(b(avecReprise('REFAIT')).noteCalculee)).toBe('10.70');
    expect([f(b(avecReprise('CONSERVE')).noteCalculee), f(b(avecReprise('CONSERVE')).noteTd)]).toEqual([
      '11.90',
      '14.00',
    ]);
    expect(f(b(avecReprise('MEILLEURE')).noteCalculee)).toBe('11.90');
    expect(bloquantes(redoublant(avecReprise('REFAIT'), {}))).toEqual(['NOTE_MANQUANTE']);
  });

  it('RG-21 L09 : ligne REPRISE, TD REFAIT, aucune note de TD → NOTE_MANQUANTE', () => {
    const s = redoublant(REGLES, {});
    expect(s.anomalies.map((a) => [a.code, a.matiereId, a.detail])).toEqual([
      ['NOTE_MANQUANTE', 'b', 'note de TD manquante'],
    ]);
  });

  it('RG-20 matière dispensée sans acquis transmis → NOTE_MANQUANTE ; crédits de la matière à défaut de ceux de l’acquis', () => {
    const i = inscription('i', {
      programme: [ligne('a', { dispensee: true }), ligne('c', { dispensee: true })],
      acquis: { c: { noteFinale: D(9), creditsAcquis: null } },
    });
    const s = calculerSession(
      entree({ matieres: [sansTd('a', 'u', 2), sansTd('c', 'u', 3)], ues: [ue('u', 5)], inscriptions: [i] }),
      REGLES,
    );
    expect(s.anomalies.map((a) => a.detail)).toEqual(['acquis de la matière dispensée introuvable']);
    const c = res(s, 'i', 'MATIERE', 'c');
    expect([c.statut, c.acquise, c.creditsAcquis.toFixed()]).toEqual(['NON_VALIDE', true, '3']);
  });

  it('RG-19 E17 : programme d’un REDOUBLANT non validé → PROGRAMME_NON_VALIDE bloquante, aucun résultat', () => {
    const matieres1 = [sansTd('m', 'u', 4)];
    const inscriptions = [
      inscription('r', { statut: 'REDOUBLANT', examens: { m: ex(12) } }),
      inscription('n', { statut: 'NOUVEAU', examens: { m: ex(12) } }), // un nouveau n'a pas de programme à valider
    ];
    const s = calculerSession(entree({ matieres: matieres1, ues: [ue('u', 4)], inscriptions }), REGLES);
    expect(s.anomalies).toEqual([
      {
        code: 'PROGRAMME_NON_VALIDE',
        bloquante: true,
        inscriptionId: 'r',
        detail: 'programme non validé par le responsable des examens',
      },
    ]);
    expect(s.resultats.filter((x) => x.inscriptionId === 'r')).toEqual([]);
    expect(res(s, 'n', 'MATIERE', 'm').statut).toBe('VALIDE');
  });

  it('RG-23 E16 : L2 en passage conditionnel, dette ECO101 (TD 10, examen 12) → 11,40 VALIDE, hors des moyennes de L2, acquis', () => {
    const matieres2 = [sansTd('x', 'l2u', 6), matiere('eco101', 'l1u', 4)];
    const i = inscription('i', {
      statut: 'PASSAGE_CONDITIONNEL',
      programmeValide: true,
      programme: [ligne('x'), ligne('eco101', { type: 'DETTE' })],
      notesTd: { eco101: td(4, 6) },
      examens: { x: ex(14), eco101: ex(12) },
    });
    const s = calculerSession(
      entree({ matieres: matieres2, ues: [ue('l2u', 6), ue('l1u', 4)], inscriptions: [i] }),
      REGLES,
    );
    const d = res(s, 'i', 'MATIERE', 'eco101');
    expect([f(d.noteCalculee), d.statut, d.exclueDesMoyennes, d.mentionRattrapage, d.acquisition]).toEqual([
      '11.40',
      'VALIDE',
      true,
      null,
      'NOTE',
    ]);
    expect(s.resultats.filter((x) => x.niveau === 'UE').map((x) => x.referenceId)).toEqual(['l2u']);
    expect([f(res(s, 'i', 'SEMESTRE').noteCalculee), res(s, 'i', 'SEMESTRE').credits.toFixed()]).toEqual([
      '14.00',
      '6',
    ]);
    expect(s.acquisACreer.map((a) => `${a.niveau} ${a.code}`)).toEqual(['MATIERE X', 'MATIERE ECO101', 'UE L2U']);
  });

  it('RG-47 L11 : ligne DETTE calculée, exclue des statistiques et des moyennes ; non validée → rattrapage', () => {
    const matieres2 = [sansTd('eco101', 'l1u', 4)];
    const dette = inscription('d', {
      statut: 'PASSAGE_CONDITIONNEL',
      programmeValide: true,
      programme: [ligne('eco101', { type: 'DETTE' })],
      examens: { eco101: ex(8) },
    });
    const l1 = inscription('n', { examens: { eco101: ex(14) } });
    const decisions = [decision('ds', { portee: 'SEMESTRE', referenceId: 'S1', ...bande(0, 20, 20) })];
    const s = calculerSession(
      entree({ matieres: matieres2, ues: [ue('l1u', 4)], inscriptions: [dette, l1], decisions }),
      REGLES,
    );
    expect(s.statistiques.filter((x) => x.niveau !== 'UE').map((x) => [x.referenceId, x.inscrits])).toEqual([
      ['eco101', 1],
    ]);
    expect(s.resultats.filter((x) => x.inscriptionId === 'd').map((x) => x.niveau)).toEqual(['MATIERE']);
    expect(s.admisRattrapage).toEqual([{ inscriptionId: 'd', matiereIds: ['eco101'] }]);
    expect(s.classement.map((c) => c.inscriptionId)).toEqual(['n']);
  });
});

// ---------- A1, RG-12, RG-17 : exécution complète ----------

describe('A1 exécution d’une session', () => {
  it('RG-17 E12 et E30 : classement sur la moyenne du semestre, ex aequo par ordre alphabétique', () => {
    const notes: Record<string, string> = { zoa: '13.00', mballa: '14.20', ngono: '12.10', abena: '13.00' };
    const inscriptions = Object.entries(notes).map(([id, n]) => inscription(id, { examens: { m: ex(n) } }));
    const e = entree({ matieres: [sansTd('m', 'u', 4)], ues: [ue('u', 4)], inscriptions });
    const vue = (r: ReglesCalcul) => calculerSession(e, r).classement.map((c) => `${c.rang} ${c.nom}`);
    expect(vue(REGLES)).toEqual(['1 MBALLA', '2 ABENA', '2 ZOA', '4 NGONO']);
    expect(vue({ ...REGLES, classement: { ordre: 'CROISSANT' } })).toEqual(['4 NGONO', '2 ABENA', '2 ZOA', '1 MBALLA']);
  });

  it('RG-12 L12 : session du semestre 2 → résultats calculés, passage null, REGLE_NON_DEFINIE non bloquante', () => {
    const i = inscription('i', { examens: { m: ex(12) } });
    const s = calculerSession(
      entree({
        session: { id: 's', semestre: 2, type: 'NORMALE' },
        matieres: [sansTd('m', 'u', 6)],
        ues: [ue('u', 6, 2)],
        inscriptions: [i],
      }),
      REGLES,
    );
    expect([res(s, 'i', 'ANNEE').passage, res(s, 'i', 'ANNEE').creditsAcquis.toFixed()]).toEqual([null, '6']);
    expect(s.anomalies.map((a) => [a.code, a.bloquante])).toEqual([['REGLE_NON_DEFINIE', false]]);
    // Sans inscription calculée, aucune anomalie de passage.
    const r = inscription('r', { statut: 'REDOUBLANT', examens: { m: ex(12) } });
    const vide = calculerSession(
      entree({
        session: { id: 's', semestre: 2, type: 'NORMALE' },
        matieres: [sansTd('m', 'u', 6)],
        ues: [ue('u', 6, 2)],
        inscriptions: [r],
      }),
      REGLES,
    );
    expect(vide.anomalies.map((a) => a.code)).toEqual(['PROGRAMME_NON_VALIDE']);
    expect(vide.statistiques).toEqual([]);
  });

  it('RG-30 L13 : le moteur calcule toutes les inscriptions ; la rétention relève de la publication', () => {
    const inscriptions = ['payee', 'retenue'].map((id) => inscription(id, { examens: { m: ex(12) } }));
    const s = calculerSession(entree({ matieres: [sansTd('m', 'u', 4)], ues: [ue('u', 4)], inscriptions }), REGLES);
    expect(new Set(s.resultats.map((r) => r.inscriptionId))).toEqual(new Set(['payee', 'retenue']));
  });

  it('A1 L14 : rejeu sur les mêmes entrées → même empreinte, mêmes résultats ; une note changée → autre empreinte', () => {
    const e = (note: string) =>
      entree({
        matieres: [matiere('m', 'u', 4)],
        ues: [ue('u', 4)],
        inscriptions: [inscription('i', { notesTd: { m: td(6, 9) }, examens: { m: ex(note) } })],
      });
    const a = calculerSession(e('10.50'), REGLES);
    const b = calculerSession(e('10.5'), REGLES);
    expect(b).toEqual(a);
    expect(a.empreinteEntrees).toMatch(/^[0-9a-f]{64}$/);
    expect(calculerSession(e('10.51'), REGLES).empreinteEntrees).not.toBe(a.empreinteEntrees);
  });

  it('RG-19 programme : seules les lignes du semestre de la session ; matière ou UE inconnue → erreur', () => {
    const matieres = [sansTd('m1', 'u1', 4), sansTd('m2', 'u2', 4)];
    const i = inscription('i', { examens: { m1: ex(12), m2: ex(12) } });
    const s = calculerSession(entree({ matieres, ues: [ue('u1', 4), ue('u2', 4, 2)], inscriptions: [i] }), REGLES);
    expect(s.resultats.map((r) => r.referenceId)).toEqual(['m1', 'u1', 'S1']);
    expect(() => calculerSession(entree({ matieres, ues: [ue('u1', 4)], inscriptions: [i] }), REGLES)).toThrow(
      'UE inconnue',
    );
    expect(() => calculerSession(entree({ matieres: [], ues: [], inscriptions: [i] }), REGLES)).toThrow(
      'Matière inconnue',
    );
  });

  it('RG-28 statistiques de la session : par matière (note d’examen) et par UE (moyenne)', () => {
    const inscriptions = ['8', '12', '19'].map((n, k) => inscription(`i${k}`, { examens: { m: ex(n) } }));
    inscriptions.push(inscription('abs', { examens: { m: ABSENT } }));
    const s = calculerSession(entree({ matieres: [sansTd('m', 'u', 4)], ues: [ue('u', 4)], inscriptions }), REGLES);
    expect(s.statistiques.map((x) => [x.niveau, x.inscrits, x.presents, x.valides])).toEqual([
      ['MATIERE', 4, 3, 2],
      ['UE', 4, 3, 2],
    ]);
    const t = s.statistiques[0]?.tranches.filter((x) => x.effectif > 0);
    expect(t?.map((x) => `${x.min} ${x.effectifCumule} ${x.pourcentageCumule.toFixed(2)}`)).toEqual([
      '18 1 33.33',
      '12 2 66.67',
      '8 3 100.00',
    ]);
  });
});
