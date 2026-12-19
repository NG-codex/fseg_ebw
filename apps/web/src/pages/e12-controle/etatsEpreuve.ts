import type { Epreuve, Session } from '@fseg/contrats';
import { ETATS_PERMIS, etatPermis } from '../e10-en-tetes/useEpreuveCourante';

/** Status of an épreuve in the control table (mockup V30, fiche É-12). */
export type StatutEpreuve = 'LEVE' | 'CONTROLEE' | 'EN_SAISIE' | 'INCOMPLET' | 'PRETE';

/** Both checks of RG-31 are done: associations (headers) and marks against the teacher's report sheet. */
export const deuxPointages = (e: Epreuve) => e.associationsPointees !== null && e.notesPointees !== null;

/**
 * Status: anonymity lifted, checked, still being entered (copies without a mark), incomplete (a check is missing) or
 * ready to be marked checked.
 */
export function statutEpreuve(e: Epreuve): StatutEpreuve {
  if (e.anonymatLeve) return 'LEVE';
  if (e.controlee) return deuxPointages(e) ? 'CONTROLEE' : 'INCOMPLET';
  if (e.compteurs.sansNote > 0) return 'EN_SAISIE';
  return deuxPointages(e) ? 'PRETE' : 'INCOMPLET';
}

/** Anomalies of an épreuve shown as a badge: unlinked headers, copies without authorisation, outside the range. */
export const nombreAnomalies = (e: Epreuve) =>
  e.compteurs.nonRattachees + e.compteurs.sansAutorisation + e.compteurs.horsIntervalle;

/** Counters of the title line: "6 épreuves · 3 prêtes · 3 en attente de pointage". */
export function resumeSession(epreuves: Epreuve[]) {
  return {
    total: epreuves.length,
    pretes: epreuves.filter((e) => deuxPointages(e) && e.compteurs.sansNote === 0).length,
    enAttente: epreuves.filter((e) => !deuxPointages(e)).length,
  };
}

/** Why "Mark checked" is refused for an épreuve, or null (fiche É-12, actions). */
export function blocageControle(e: Epreuve, session: Session | undefined) {
  if (e.anonymatLeve || e.controlee) return 'dejaControlee' as const;
  if (!etatPermis(session?.etat, ETATS_PERMIS.controle)) return 'etat' as const;
  if (e.compteurs.sansNote > 0) return 'sansNote' as const;
  return null;
}

/**
 * Why the anonymity of this épreuve alone cannot be lifted (`POST /epreuves/{id}/lever-anonymat`, F-26 E): already
 * lifted, session state, épreuve not checked, a check of RG-31 missing. Null: the action is allowed.
 */
export function blocageLeveeEpreuve(e: Epreuve, session: Session | undefined) {
  if (e.anonymatLeve) return 'dejaLevee' as const;
  if (!etatPermis(session?.etat, ETATS_PERMIS.leveeEpreuve)) return 'etat' as const;
  if (!e.controlee) return 'nonControlee' as const;
  if (!deuxPointages(e)) return 'sansPointages' as const;
  return null;
}

/**
 * Why the anonymity cannot be lifted yet (criteria 1 and 4): épreuves not checked, épreuves without both checks,
 * session state. Empty lists and a valid state: the action is allowed.
 */
export function blocagesLevee(epreuves: Epreuve[], session: Session | undefined) {
  const actives = epreuves.filter((e) => !e.anonymatLeve);
  return {
    nonControlees: actives.filter((e) => !e.controlee).map((e) => e.codeMatiere),
    sansPointages: actives.filter((e) => !deuxPointages(e)).map((e) => e.codeMatiere),
    etat: !etatPermis(session?.etat, ETATS_PERMIS.levee),
    aucune: actives.length === 0,
  };
}
