// Calcul des résultats d'une session (docs/regles-de-gestion.md § 3 ; partie 30, A1 à A6 et A9) : fonction pure.
// Enchaînement : programme validé (RG-19, E17) → note finale de chaque ligne du programme (A2) → UE (A3, RG-05) →
// semestre et année (A4) → décisions du jury (A5, RG-13) → admis au rattrapage (A9, RG-11) → statistiques (A6,
// RG-28) → classement (RG-17) → acquis à créer (RG-26) → empreinte des entrées.
// Les valeurs calculées (sans décision) et retenues (après décisions) sont évaluées par les mêmes fonctions : une
// décision ne modifie jamais une valeur calculée, elle pose une valeur « forcée » à côté (RG-13).
import { Decimal } from 'decimal.js';
import { classer } from './classement.js';
import { empreinte } from './empreinte.js';
import { apprecier, calculerMgp } from './grille.js';
import {
  arrondir,
  calculerNoteFinale,
  calculerNoteTd,
  NOTE_MAX,
  noteTdReprise,
  statutMatiere,
  verifierNote,
  type Verdict,
} from './notes.js';
import { repartirParTranches } from './statistiques.js';
import type {
  AcquisACreer,
  Acquisition,
  Anomalie,
  CopieExamen,
  DecisionJury,
  EntreeCalcul,
  InscriptionCalcul,
  LigneProgrammeCalcul,
  MatiereCalcul,
  ModeCalcul,
  ReglesCalcul,
  ResultatCalcule,
  ResultatMatiere,
  SortieCalcul,
  Statistique,
  StatutResultat,
  UeCalcul,
} from './types.js';

const ZERO = new Decimal(0);

// ---------- État de calcul d'une inscription ----------

interface EtatMatiere {
  ligne: LigneProgrammeCalcul;
  matiere: MatiereCalcul;
  td: Decimal | null;
  tpe: Decimal | null;
  examen: Decimal | null; // note d'examen retenue pour la session (SR si recomposée)
  finale: Decimal | null; // note finale calculée (acquis pour une matière dispensée)
  sansNote: 'ABSENT' | 'INCOMPLET'; // statut quand la note finale manque
  creditsDispense: Decimal; // crédits acquis d'une matière dispensée
  recompose: boolean; // RG-23b
  examenDelibere: Decimal | null; // décision NOTE_EXAMEN
  finaleForcee: Decimal | null; // décision MATIERE
  decisionId: string | null;
  mode: ModeCalcul; // RG-65 : mode de calcul de la session
}

interface EtatUe {
  ue: UeCalcul;
  matieres: EtatMatiere[];
  moyenneForcee: Decimal | null; // décision UE
  parDecisionJury: boolean; // décision CREDITS_ANNUELS
  decisionId: string | null;
}

interface EtatInscription {
  inscription: InscriptionCalcul;
  lignes: EtatMatiere[]; // ordre du programme, dettes comprises
  ues: EtatUe[];
  dettes: EtatMatiere[];
  semestre: { moyenneForcee: Decimal | null; decisionId: string | null };
  annee: { creditsForces: Decimal | null; decisionId: string | null };
}

interface EvalMatiere {
  note: Decimal | null;
  statut: StatutResultat;
  acquisition: Acquisition | null;
  creditsAcquis: Decimal;
}

interface EvalUe {
  moyenne: Decimal | null;
  statut: StatutResultat;
  creditsAcquis: Decimal;
}

interface EvalSemestre {
  moyenne: Decimal | null;
  statut: StatutResultat;
  credits: Decimal;
  creditsAcquis: Decimal;
  mgp: Decimal | null;
}

interface Evaluation {
  matieres: Map<EtatMatiere, EvalMatiere>;
  ues: Map<EtatUe, EvalUe>;
  semestre: EvalSemestre | null;
  creditsAnnee: Decimal;
}

// ---------- A2 : note finale d'une ligne du programme ----------

function verifierExamen(copie: CopieExamen | undefined, libelle: string): Verdict<Decimal> | 'ABSENT' {
  if (copie?.presence === 'ABSENT') return 'ABSENT'; // RG-06 : note vide, jamais 0
  return verifierNote(copie?.note ?? null, NOTE_MAX, libelle);
}

function construireMatiere(
  i: InscriptionCalcul,
  ligne: LigneProgrammeCalcul,
  m: MatiereCalcul,
  copie: CopieExamen | undefined,
  recompose: boolean,
  r: ReglesCalcul,
  anomalies: Anomalie[],
  mode: ModeCalcul,
): EtatMatiere {
  const etat: EtatMatiere = {
    ligne,
    matiere: m,
    td: null,
    tpe: null,
    examen: null,
    finale: null,
    sansNote: 'INCOMPLET',
    creditsDispense: m.credits,
    recompose,
    examenDelibere: null,
    finaleForcee: null,
    decisionId: null,
    mode,
  };
  const signaler = (v: Verdict<Decimal>): v is Verdict<Decimal> & { ok: true } => {
    if (!v.ok)
      anomalies.push({ code: v.code, bloquante: true, inscriptionId: i.id, matiereId: m.id, detail: v.detail });
    return v.ok;
  };

  // RG-20 : matière acquise, reprise telle quelle, jamais recalculée.
  if (ligne.dispensee) {
    const acquis = i.acquis[m.id];
    if (acquis === undefined)
      signaler({ ok: false, code: 'NOTE_MANQUANTE', detail: 'acquis de la matière dispensée introuvable' });
    else {
      etat.finale = acquis.noteFinale;
      etat.creditsDispense = acquis.creditsAcquis ?? m.credits;
    }
    return etat;
  }

  // RG-01, RG-21 : TD (seulement si la matière en a, RG-03).
  let td: Verdict<Decimal> = { ok: true, valeur: ZERO };
  if (!m.poidsTd.isZero()) {
    td = calculerNoteTd(i.notesTd[m.id], m.modeTd, r);
    if (ligne.type === 'REPRISE') td = noteTdReprise(td, ligne.noteTdReportee, r);
    if (td.ok) etat.td = td.valeur;
  }
  // Q53 : TPE, seulement si la maquette leur donne un poids.
  let tpe: Verdict<Decimal> = { ok: true, valeur: ZERO };
  if (!m.poidsTpe.isZero()) {
    tpe = verifierNote(i.notesTpe?.[m.id] ?? null, NOTE_MAX, 'note de TPE');
    if (tpe.ok) etat.tpe = tpe.valeur;
  }

  const examen = verifierExamen(copie, recompose ? 'note de rattrapage' : "note d'examen");
  if (examen === 'ABSENT') {
    etat.sansNote = 'ABSENT'; // les notes de TD et de TPE restent affichées, sans anomalie
    return etat;
  }
  const valides = [signaler(examen), signaler(td), signaler(tpe)].every(Boolean);
  if (examen.ok) etat.examen = examen.valeur;
  if (valides)
    etat.finale = calculerNoteFinale(m, { examen: etat.examen as Decimal, td: etat.td, tpe: etat.tpe }, r, mode);
  return etat;
}

// Programme de la session : lignes dont la matière appartient à une UE du semestre de la session.
function construireInscription(
  e: EntreeCalcul,
  i: InscriptionCalcul,
  r: ReglesCalcul,
  anomalies: Anomalie[],
  rattrapage: ReadonlySet<string> | null, // matières recomposées (session de rattrapage)
): EtatInscription {
  const lignes: EtatMatiere[] = [];
  for (const ligne of i.programme) {
    const m = e.matieres.find((x) => x.id === ligne.matiereId);
    if (m === undefined) throw new Error(`Matière inconnue au programme : ${ligne.matiereId}`);
    const ue = e.ues.find((u) => u.id === m.ueId);
    if (ue === undefined) throw new Error(`UE inconnue pour la matière ${m.id} : ${m.ueId}`);
    if (ue.semestre !== e.session.semestre) continue;
    const recompose = rattrapage?.has(m.id) === true;
    // RG-11 : la note SR remplace la note d'examen, même inférieure — A CONFIRMER (Q6-bis) ; absent au rattrapage :
    // ABSENT, sans note — A CONFIRMER (Q4-bis).
    const copie = recompose ? i.examensRattrapage?.[m.id] : i.examens[m.id];
    lignes.push(construireMatiere(i, ligne, m, copie, recompose, r, anomalies, e.session.modeCalcul ?? 'PONDERE'));
  }
  const ues: EtatUe[] = [];
  for (const ue of e.ues) {
    const matieres = lignes.filter((l) => l.ligne.type !== 'DETTE' && l.matiere.ueId === ue.id);
    if (matieres.length > 0) ues.push({ ue, matieres, moyenneForcee: null, parDecisionJury: false, decisionId: null });
  }
  return {
    inscription: i,
    lignes,
    ues,
    dettes: lignes.filter((l) => l.ligne.type === 'DETTE'), // RG-23, RG-47 : hors des moyennes du niveau
    semestre: { moyenneForcee: null, decisionId: null },
    annee: { creditsForces: null, decisionId: null },
  };
}

// ---------- A3, A4 : UE, semestre, année ----------

function noteMatiere(m: EtatMatiere, retenue: boolean, r: ReglesCalcul): Decimal | null {
  if (!retenue) return m.finale;
  if (m.finaleForcee !== null) return m.finaleForcee;
  if (m.examenDelibere !== null)
    return calculerNoteFinale(m.matiere, { examen: m.examenDelibere, td: m.td, tpe: m.tpe }, r, m.mode);
  return m.finale;
}

function evaluerMatiere(m: EtatMatiere, retenue: boolean, r: ReglesCalcul, ue: 'MOYENNE' | 'JURY' | null): EvalMatiere {
  const note = noteMatiere(m, retenue, r);
  const statut = statutMatiere(note, m.sansNote, r);
  let acquisition: Acquisition | null = null;
  if (m.ligne.dispensee) acquisition = 'DISPENSE';
  else if (statut === 'VALIDE')
    acquisition = statutMatiere(m.finale, m.sansNote, r) === 'VALIDE' ? 'NOTE' : 'DECISION_JURY';
  else if (ue === 'MOYENNE')
    acquisition = 'COMPENSATION'; // RG-05 : compensation dans l'UE validée
  else if (ue === 'JURY') acquisition = 'DECISION_JURY'; // RG-13 : UE acquise par décision CREDITS_ANNUELS
  const credits = m.ligne.dispensee ? m.creditsDispense : m.matiere.credits;
  return { note, statut, acquisition, creditsAcquis: acquisition === null ? ZERO : credits };
}

function poids(m: EtatMatiere, r: ReglesCalcul): Decimal {
  return r.ponderationUe === 'COEFFICIENTS' ? (m.matiere.coefficient ?? m.matiere.credits) : m.matiere.credits;
}

function somme(valeurs: readonly Decimal[]): Decimal {
  return valeurs.reduce((s, v) => s.plus(v), ZERO);
}

function evaluer(etat: EtatInscription, retenue: boolean, r: ReglesCalcul): Evaluation {
  const matieres = new Map<EtatMatiere, EvalMatiere>();
  const ues = new Map<EtatUe, EvalUe>();
  for (const u of etat.ues) {
    // RG-05 : moyenne pondérée par les crédits (ou coefficients) ; aucune moyenne si une matière n'a pas de note.
    const notes = u.matieres.map((m) => noteMatiere(m, retenue, r));
    const completes = notes.every((n) => n !== null);
    let moyenne = completes
      ? arrondir(
          somme(u.matieres.map((m, k) => poids(m, r).times(notes[k] as Decimal))).div(
            somme(u.matieres.map((m) => poids(m, r))),
          ),
          r,
        )
      : null;
    if (retenue && u.moyenneForcee !== null) moyenne = u.moyenneForcee;
    const parMoyenne = moyenne !== null && moyenne.gte(r.seuilValidation.ue);
    const parJury = retenue && u.parDecisionJury && !parMoyenne;
    const evals = u.matieres.map((m) =>
      evaluerMatiere(m, retenue, r, parMoyenne ? 'MOYENNE' : parJury ? 'JURY' : null),
    );
    u.matieres.forEach((m, k) => matieres.set(m, evals[k] as EvalMatiere));
    const incomplete = evals.some((x) => x.statut === 'INCOMPLET');
    const validee = parMoyenne || parJury;
    ues.set(u, {
      moyenne,
      statut: validee ? 'VALIDE' : incomplete ? 'INCOMPLET' : 'NON_VALIDE',
      creditsAcquis: validee ? u.ue.credits : somme(evals.map((x) => x.creditsAcquis)),
    });
  }
  for (const d of etat.dettes) matieres.set(d, evaluerMatiere(d, retenue, r, null));

  let semestre: EvalSemestre | null = null;
  if (etat.ues.length > 0) {
    const liste = etat.ues.map((u) => ({ u, ev: ues.get(u) as EvalUe }));
    const credits = somme(liste.map((x) => x.u.ue.credits));
    const creditsAcquis = somme(liste.map((x) => x.ev.creditsAcquis));
    const sansMoyenne = liste.some((x) => x.ev.moyenne === null);
    let moyenne = sansMoyenne
      ? null
      : arrondir(somme(liste.map((x) => x.u.ue.credits.times(x.ev.moyenne as Decimal))).div(credits), r);
    if (retenue && etat.semestre.moyenneForcee !== null) moyenne = etat.semestre.moyenneForcee;
    const incomplet = liste.some((x) => x.ev.statut === 'INCOMPLET');
    semestre = {
      moyenne,
      // Le semestre est VALIDE quand tous ses crédits sont acquis (règle de passage : RG-12, BLOQUÉE).
      statut: incomplet ? 'INCOMPLET' : creditsAcquis.gte(credits) ? 'VALIDE' : 'NON_VALIDE',
      credits,
      creditsAcquis,
      mgp: calculerMgp(
        liste.map((x) => ({ credits: x.u.ue.credits, moyenne: x.ev.moyenne })),
        r,
      ),
    };
  }
  const creditsCalcules = (semestre?.creditsAcquis ?? ZERO).plus(etat.inscription.creditsAutresSemestres ?? ZERO);
  const creditsAnnee = retenue && etat.annee.creditsForces !== null ? etat.annee.creditsForces : creditsCalcules;
  return { matieres, ues, semestre, creditsAnnee };
}

// ---------- A5 : décisions du jury (RG-13) ----------

function dansBande(v: Decimal, d: DecisionJury): boolean {
  return (
    (d.borneInferieure === null || v.gte(d.borneInferieure)) && (d.borneSuperieure === null || v.lt(d.borneSuperieure))
  );
}

// SEMESTRE et CREDITS_ANNUELS visent la formation de l'inscription ; « S1 » / « S2 » (SEMESTRE) ou l'identifiant de
// la session (CREDITS_ANNUELS) visent toutes les formations de la session.
function viseInscription(d: DecisionJury, etat: EtatInscription, session: EntreeCalcul['session']): boolean {
  if (d.referenceId === etat.inscription.formationId) return true;
  return d.referenceId === (d.portee === 'SEMESTRE' ? `S${session.semestre}` : session.id);
}

function appliquerDecision(
  d: DecisionJury,
  etat: EtatInscription,
  session: EntreeCalcul['session'],
  r: ReglesCalcul,
): void {
  const { semestre } = session;
  const ev = evaluer(etat, true, r);
  // Une décision ne vise que les inscrits à la matière, jamais une matière acquise (RG-20).
  const matiere = etat.lignes.find((l) => l.matiere.id === d.referenceId && !l.ligne.dispensee && l.finale !== null);
  if (d.portee === 'NOTE_EXAMEN' || d.portee === 'MATIERE') {
    if (matiere === undefined) return;
    const attribuee = d.noteAttribuee as Decimal;
    if (d.portee === 'NOTE_EXAMEN') {
      const examen = matiere.examenDelibere ?? (matiere.examen as Decimal);
      if (!dansBande(examen, d)) return;
      matiere.examenDelibere = attribuee; // la note finale est recalculée par RG-02
      matiere.finaleForcee = null;
    } else {
      if (!dansBande(noteMatiere(matiere, true, r) as Decimal, d)) return;
      matiere.finaleForcee = attribuee;
    }
    matiere.decisionId = d.id;
  } else if (d.portee === 'UE') {
    const u = etat.ues.find((x) => x.ue.id === d.referenceId);
    const moyenne = u === undefined ? null : (ev.ues.get(u) as EvalUe).moyenne;
    if (u === undefined || moyenne === null || !dansBande(moyenne, d)) return;
    u.moyenneForcee = d.noteAttribuee;
    u.decisionId = d.id;
  } else if (d.portee === 'SEMESTRE') {
    const moyenne = ev.semestre?.moyenne ?? null;
    if (!viseInscription(d, etat, session) || moyenne === null || !dansBande(moyenne, d)) return;
    etat.semestre.moyenneForcee = d.noteAttribuee;
    etat.semestre.decisionId = d.id;
  } else {
    // CREDITS_ANNUELS : bilan de l'année, donc en session du semestre 2 ; les UE non validées du semestre deviennent
    // acquises « par décision du jury ».
    if (semestre !== 2 || !viseInscription(d, etat, session) || !dansBande(ev.creditsAnnee, d)) return;
    etat.annee.creditsForces = d.creditsAttribues;
    etat.annee.decisionId = d.id;
    for (const u of etat.ues) {
      if ((ev.ues.get(u) as EvalUe).statut === 'VALIDE') continue;
      u.parDecisionJury = true;
      u.decisionId = d.id;
    }
  }
}

function decisionsApplicables(decisions: readonly DecisionJury[]): DecisionJury[] {
  const valeur = (d: DecisionJury) => (d.portee === 'CREDITS_ANNUELS' ? d.creditsAttribues : d.noteAttribuee);
  const rang = (d: DecisionJury) => (d.type === 'COLLECTIVE' ? 0 : 1);
  return decisions
    .filter((d) => d.statut === 'ACTIVE' && valeur(d) !== null)
    .sort((a, b) => rang(a) - rang(b) || a.ordre - b.ordre);
}

// ---------- A9 : admis au rattrapage (RG-11) ----------

// Matière NON_VALIDE ou ABSENT qui n'est pas acquise : dans une UE non validée (une matière compensée est acquise),
// ou ligne DETTE ; une matière dispensée est acquise et n'y figure jamais.
function matieresAuRattrapage(etat: EtatInscription, ev: Evaluation): string[] {
  return etat.lignes
    .filter((l) => {
      const x = ev.matieres.get(l) as EvalMatiere;
      return x.acquisition === null && (x.statut === 'NON_VALIDE' || x.statut === 'ABSENT');
    })
    .map((l) => l.matiere.id);
}

// ---------- Sorties ----------

const egales = (a: Decimal | null, b: Decimal | null) => (a === null || b === null ? a === b : a.eq(b));

function noteDeliberee(calculee: Decimal | null, retenue: Decimal | null, decisionId: string | null): Decimal | null {
  return decisionId !== null || !egales(calculee, retenue) ? retenue : null;
}

function appreciation(note: Decimal | null, r: ReglesCalcul) {
  return note === null ? null : apprecier(note, r.grilleNotation);
}

function produireResultats(
  etat: EtatInscription,
  calc: Evaluation,
  ret: Evaluation,
  semestre: 1 | 2,
  r: ReglesCalcul,
): ResultatCalcule[] {
  const id = etat.inscription.id;
  const resultats: ResultatCalcule[] = etat.lignes.map((l): ResultatMatiere => {
    const x = ret.matieres.get(l) as EvalMatiere;
    return {
      niveau: 'MATIERE',
      inscriptionId: id,
      referenceId: l.matiere.id,
      ueId: l.matiere.ueId,
      type: l.ligne.type,
      dispensee: l.ligne.dispensee,
      noteTd: l.td,
      noteTpe: l.tpe,
      noteExamen: l.examen,
      noteExamenDeliberee: l.examenDelibere,
      noteCalculee: l.finale,
      noteDeliberee: noteDeliberee(l.finale, x.note, l.decisionId),
      decisionId: l.decisionId,
      statut: x.statut,
      credits: l.matiere.credits,
      creditsAcquis: x.creditsAcquis,
      acquise: x.acquisition !== null,
      acquisition: x.acquisition,
      recomposeRattrapage: l.recompose && l.examen !== null,
      mentionRattrapage: l.recompose && l.examen !== null ? r.mentionRattrapage : null,
      exclueDesMoyennes: l.ligne.type === 'DETTE',
      appreciation: appreciation(x.note, r),
    };
  });
  for (const u of etat.ues) {
    const c = calc.ues.get(u) as EvalUe;
    const x = ret.ues.get(u) as EvalUe;
    resultats.push({
      niveau: 'UE',
      inscriptionId: id,
      referenceId: u.ue.id,
      noteCalculee: c.moyenne,
      noteDeliberee: noteDeliberee(c.moyenne, x.moyenne, u.decisionId),
      decisionId: u.decisionId,
      statut: x.statut,
      credits: u.ue.credits,
      creditsAcquis: x.creditsAcquis,
      parDecisionJury: u.parDecisionJury,
      appreciation: appreciation(x.moyenne, r),
    });
  }
  if (ret.semestre !== null) {
    const c = calc.semestre as EvalSemestre;
    const x = ret.semestre;
    resultats.push({
      niveau: 'SEMESTRE',
      inscriptionId: id,
      referenceId: `S${semestre}`,
      noteCalculee: c.moyenne,
      noteDeliberee: noteDeliberee(c.moyenne, x.moyenne, etat.semestre.decisionId),
      decisionId: etat.semestre.decisionId,
      statut: x.statut,
      credits: x.credits,
      creditsAcquis: x.creditsAcquis,
      appreciation: appreciation(x.moyenne, r),
      mgp: x.mgp,
    });
  }
  if (semestre === 2) {
    resultats.push({
      niveau: 'ANNEE',
      inscriptionId: id,
      referenceId: 'ANNEE',
      creditsCalcules: calc.creditsAnnee,
      creditsAcquis: ret.creditsAnnee,
      decisionId: etat.annee.decisionId,
      passage: null, // RG-12 BLOQUÉE (Q7)
    });
  }
  return resultats;
}

function produireAcquis(etat: EtatInscription, ret: Evaluation): AcquisACreer[] {
  const acquis: AcquisACreer[] = [];
  for (const l of etat.lignes) {
    const x = ret.matieres.get(l) as EvalMatiere;
    if (x.acquisition === null || x.acquisition === 'DISPENSE') continue; // un acquis existant n'est pas recréé
    acquis.push({
      inscriptionId: etat.inscription.id,
      niveau: 'MATIERE',
      reference: l.matiere.id,
      code: l.matiere.code,
      noteFinale: x.note,
      noteTd: l.td,
      creditsAcquis: x.creditsAcquis,
    });
  }
  for (const u of etat.ues) {
    const x = ret.ues.get(u) as EvalUe;
    if (x.statut !== 'VALIDE') continue;
    acquis.push({
      inscriptionId: etat.inscription.id,
      niveau: 'UE',
      reference: u.ue.id,
      code: u.ue.code,
      noteFinale: x.moyenne,
      noteTd: null,
      creditsAcquis: x.creditsAcquis,
    });
  }
  return acquis;
}

interface Calcule {
  etat: EtatInscription;
  calc: Evaluation;
  ret: Evaluation;
}

function produireStatistiques(e: EntreeCalcul, calcules: readonly Calcule[], r: ReglesCalcul): Statistique[] {
  const statistiques: Statistique[] = [];
  const rattrapage = e.session.type === 'RATTRAPAGE';
  // Fiche de délibération par matière : note d'examen avant délibération ; lignes DETTE et dispensées exclues
  // (RG-47) ; en rattrapage, les seules copies de la session (matières recomposées).
  for (const m of e.matieres) {
    const lignes = calcules.flatMap(({ etat, calc }) =>
      etat.lignes
        .filter(
          (l) => l.matiere.id === m.id && l.ligne.type !== 'DETTE' && !l.ligne.dispensee && l.recompose === rattrapage,
        )
        .map((l) => ({ l, x: calc.matieres.get(l) as EvalMatiere })),
    );
    if (lignes.length === 0) continue;
    const examens = lignes.flatMap(({ l }) => (l.examen === null ? [] : [l.examen]));
    statistiques.push({
      niveau: 'MATIERE',
      referenceId: m.id,
      inscrits: lignes.length,
      presents: examens.length,
      valides: lignes.filter(({ x }) => x.statut === 'VALIDE').length,
      tranches: repartirParTranches(examens, r.statistiques.tranchesNotes, 'NOTES'),
    });
  }
  for (const ue of e.ues) {
    const evals = calcules.flatMap(({ etat, calc }) =>
      etat.ues.filter((u) => u.ue.id === ue.id).map((u) => calc.ues.get(u) as EvalUe),
    );
    if (evals.length === 0) continue;
    const moyennes = evals.flatMap((x) => (x.moyenne === null ? [] : [x.moyenne]));
    statistiques.push({
      niveau: 'UE',
      referenceId: ue.id,
      inscrits: evals.length,
      presents: moyennes.length,
      valides: evals.filter((x) => x.statut === 'VALIDE').length,
      tranches: repartirParTranches(moyennes, r.statistiques.tranchesNotes, 'NOTES'),
    });
  }
  // Statistiques annuelles des crédits par formation (crédits calculés, avant délibération) : session du semestre 2.
  if (e.session.semestre === 2) {
    const plein = new Decimal(r.statistiques.tranchesCredits[r.statistiques.tranchesCredits.length - 1] as string);
    const parFormation = new Map<string, Decimal[]>();
    for (const { etat, calc } of calcules) {
      const cle = etat.inscription.formationId ?? 'ANNEE';
      parFormation.set(cle, [...(parFormation.get(cle) ?? []), calc.creditsAnnee]);
    }
    for (const [referenceId, credits] of [...parFormation].sort(([a], [b]) => a.localeCompare(b)))
      statistiques.push({
        niveau: 'CREDITS_ANNUELS',
        referenceId,
        inscrits: credits.length,
        presents: credits.length,
        valides: credits.filter((c) => c.gte(plein)).length,
        tranches: repartirParTranches(credits, r.statistiques.tranchesCredits, 'CREDITS'),
      });
  }
  return statistiques;
}

// ---------- Point d'entrée ----------

export function calculerSession(entree: EntreeCalcul, regles: ReglesCalcul): SortieCalcul {
  const anomalies: Anomalie[] = [];
  const { semestre } = entree.session;
  const calcules: Calcule[] = [];
  const admisRattrapage: SortieCalcul['admisRattrapage'] = [];

  for (const i of entree.inscriptions) {
    // RG-19, E17 : le programme d'un redoublant ou d'un passage conditionnel doit être validé par RE.
    if (i.statut !== 'NOUVEAU' && !i.programmeValide) {
      anomalies.push({
        code: 'PROGRAMME_NON_VALIDE',
        bloquante: true,
        inscriptionId: i.id,
        detail: 'programme non validé par le responsable des examens',
      });
      continue;
    }
    // Session normale : base des admis au rattrapage (A9). En rattrapage, elle est recalculée sans anomalie
    // (déjà signalée en session normale) pour retrouver les matières à recomposer.
    const normale = construireInscription(entree, i, regles, entree.session.type === 'NORMALE' ? anomalies : [], null);
    const aRattraper = matieresAuRattrapage(normale, evaluer(normale, false, regles));
    if (aRattraper.length > 0) admisRattrapage.push({ inscriptionId: i.id, matiereIds: aRattraper });
    const etat =
      entree.session.type === 'NORMALE'
        ? normale
        : construireInscription(entree, i, regles, anomalies, new Set(aRattraper));
    const calc = evaluer(etat, false, regles);
    calcules.push({ etat, calc, ret: calc }); // ret : réévalué après les décisions
  }

  // A5 : décisions actives, collectives puis individuelles, par ordre croissant ; chacune voit l'effet des
  // précédentes ; seule la valeur retenue change, la valeur calculée est conservée.
  for (const d of decisionsApplicables(entree.decisions)) {
    for (const c of calcules) {
      if (d.type === 'INDIVIDUELLE' && d.inscriptionId !== c.etat.inscription.id) continue;
      appliquerDecision(d, c.etat, entree.session, regles);
    }
  }

  const resultats: ResultatCalcule[] = [];
  const acquisACreer: AcquisACreer[] = [];
  for (const c of calcules) {
    c.ret = evaluer(c.etat, true, regles);
    resultats.push(...produireResultats(c.etat, c.calc, c.ret, semestre, regles));
    acquisACreer.push(...produireAcquis(c.etat, c.ret));
    const s = c.ret.semestre;
    if (s !== null && s.moyenne === null && s.statut !== 'INCOMPLET') {
      anomalies.push({
        code: 'MOYENNE_NON_CALCULEE',
        bloquante: false,
        inscriptionId: c.etat.inscription.id,
        detail: 'moyenne du semestre non calculée : une UE est sans moyenne (matière sans note)',
      });
    }
  }
  if (semestre === 2 && calcules.length > 0) {
    anomalies.push({
      code: 'REGLE_NON_DEFINIE',
      bloquante: false,
      detail: 'RG-12 (Q7) : règle de passage au niveau supérieur non définie ; passage non calculé',
    });
  }

  const classement = classer(
    calcules.map((c) => ({
      inscriptionId: c.etat.inscription.id,
      nom: c.etat.inscription.nom,
      moyenne: c.ret.semestre?.moyenne ?? null,
    })),
    regles.classement.ordre,
  );

  return {
    resultats,
    statistiques: produireStatistiques(entree, calcules, regles),
    classement,
    admisRattrapage,
    acquisACreer,
    anomalies,
    empreinteEntrees: empreinte({ entree, regles }),
  };
}
