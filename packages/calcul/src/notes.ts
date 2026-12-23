// Note de TD, note finale d'une matière et statut (RG-01 à RG-04, RG-06, RG-21) : fonctions pures.
// Aucune valeur métier n'est écrite ici (invariant 7) : bornes, seuils et arrondi viennent du jeu de règles.
// Seule l'échelle des notes (sur 20) est fixe : c'est la convention de toute l'application.
import { Decimal } from 'decimal.js';
import type { MatiereCalcul, ModeCalcul, ModeTd, ReglesCalcul, SaisieTd, StatutResultat } from './types.js';

export const NOTE_MAX = new Decimal(20);
const CENT = new Decimal(100);

// Résultat d'un contrôle : la valeur, ou l'anomalie à signaler (bloquante dans les deux cas, RG-06).
export type Verdict<T> =
  { ok: true; valeur: T } | { ok: false; code: 'NOTE_MANQUANTE' | 'HORS_BAREME'; detail: string };

const ok = <T>(valeur: T): Verdict<T> => ({ ok: true, valeur });
const manquante = (detail: string): Verdict<never> => ({ ok: false, code: 'NOTE_MANQUANTE', detail });
const horsBareme = (detail: string): Verdict<never> => ({ ok: false, code: 'HORS_BAREME', detail });

// RG-04 : arrondi HALF_UP à `arrondi.decimales`, appliqué seulement à la note finale de matière et aux moyennes.
export function arrondir(valeur: Decimal, r: Pick<ReglesCalcul, 'arrondi'>): Decimal {
  return valeur.toDecimalPlaces(r.arrondi.decimales, Decimal.ROUND_HALF_UP);
}

// Note dans [0 ; max] (contrôle repris à la saisie, L15 : une valeur hors barème n'est jamais calculée).
export function verifierNote(valeur: Decimal | null, max: Decimal.Value, libelle: string): Verdict<Decimal> {
  if (valeur === null) return manquante(`${libelle} manquante`);
  if (valeur.isNegative() || valeur.gt(max)) return horsBareme(`${libelle} ${valeur.toFixed()} hors de [0 ; ${max}]`);
  return ok(valeur);
}

// RG-01 : PRESENCE_ET_CC → présence (sur presenceMax) + contrôle continu (sur controleContinuMax), sans arrondi ;
// CC_SEUL → contrôle continu saisi sur ccSeulMax.
export function calculerNoteTd(
  saisie: SaisieTd | undefined,
  mode: ModeTd,
  r: Pick<ReglesCalcul, 'td'>,
): Verdict<Decimal> {
  if (saisie === undefined) return manquante('note de TD manquante');
  if (mode === 'CC_SEUL') return verifierNote(saisie.cc, r.td.ccSeulMax, 'contrôle continu');
  const presence = verifierNote(saisie.presence, r.td.presenceMax, 'présence et participation');
  if (!presence.ok) return presence;
  const cc = verifierNote(saisie.cc, r.td.controleContinuMax, 'contrôle continu');
  if (!cc.ok) return cc;
  return ok(presence.valeur.plus(cc.valeur));
}

// RG-21 : TD d'une matière reprise par un redoublant.
//   CONSERVE  : note reportée (TD de l'acquis ou du dernier résultat) ;
//   REFAIT    : nouvelle note obligatoire (NOTE_MANQUANTE sinon, L09) ;
//   MEILLEURE : la meilleure des deux ; sans nouvelle note, la reportée.
export function noteTdReprise(
  nouvelle: Verdict<Decimal>,
  reportee: Decimal | null,
  r: Pick<ReglesCalcul, 'redoublement'>,
): Verdict<Decimal> {
  const mode = r.redoublement.tdMatiereReprise;
  if (mode === 'REFAIT') return nouvelle;
  if (mode === 'CONSERVE') return reportee === null ? manquante('note de TD reportée manquante') : ok(reportee);
  if (reportee === null || (!nouvelle.ok && nouvelle.code === 'HORS_BAREME')) return nouvelle;
  return nouvelle.ok ? ok(Decimal.max(nouvelle.valeur, reportee)) : ok(reportee);
}

// RG-02, RG-03, RG-04 : (poidsEe × examen + poidsTd × TD + poidsTpe × TPE) / 100, arrondie une seule fois.
// Une note de TD ou de TPE absente vaut 0 : elle n'est demandée que si son poids est non nul (RG-03, Q53).
// RG-65 : en mode SIMPLE, moyenne arithmétique, sans poids, des notes que la maquette demande (poids non nul) :
// (examen + TD) / 2 ; une matière sans TD garde la note d'examen seule (RG-03).
export function calculerNoteFinale(
  m: Pick<MatiereCalcul, 'poidsEe' | 'poidsTd' | 'poidsTpe'>,
  notes: { examen: Decimal; td: Decimal | null; tpe: Decimal | null },
  r: Pick<ReglesCalcul, 'arrondi'>,
  mode: ModeCalcul = 'PONDERE',
): Decimal {
  if (mode === 'SIMPLE') {
    const valeurs = [notes.examen];
    if (!m.poidsTd.isZero()) valeurs.push(notes.td ?? new Decimal(0));
    if (!m.poidsTpe.isZero()) valeurs.push(notes.tpe ?? new Decimal(0));
    return arrondir(Decimal.sum(...valeurs).div(valeurs.length), r);
  }
  const somme = m.poidsEe
    .times(notes.examen)
    .plus(m.poidsTd.times(notes.td ?? 0))
    .plus(m.poidsTpe.times(notes.tpe ?? 0));
  return arrondir(somme.div(CENT), r);
}

// RG-05, RG-06 : VALIDE si la note atteint le seuil de la matière ; sans note, ABSENT ou INCOMPLET selon la cause.
export function statutMatiere(
  note: Decimal | null,
  sansNote: 'ABSENT' | 'INCOMPLET',
  r: Pick<ReglesCalcul, 'seuilValidation'>,
): StatutResultat {
  if (note === null) return sansNote;
  return note.gte(r.seuilValidation.matiere) ? 'VALIDE' : 'NON_VALIDE';
}
