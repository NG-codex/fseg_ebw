import type { FicheEtudiant, StatutInscription } from '../../api/etudiants';
import type { Tone } from '../../components/StatusBadge';

/** "NGONO Marie": surnames (capitals, as registered) then first names. */
export const nomComplet = (e: { noms: string; prenoms: string }) => [e.noms, e.prenoms].filter(Boolean).join(' ');

export const STATUTS_INSCRIPTION: readonly StatutInscription[] = ['NOUVEAU', 'REDOUBLANT', 'PASSAGE_CONDITIONNEL'];

export const TON_STATUT: Record<string, Tone> = {
  NOUVEAU: 'success',
  REDOUBLANT: 'warning',
  PASSAGE_CONDITIONNEL: 'success',
};

/** Paid in full: green; partly paid: gold; nothing paid: red. */
export function tonPaiement(s: { paye: number; total: number }): Tone {
  if (s.paye >= s.total) return 'success';
  return s.paye === 0 ? 'danger' : 'warning';
}

/** Emergency entry not yet confirmed by an import (É-06 criterion 4). */
export const secoursAConfirmer = (e: Pick<FicheEtudiant, 'origine' | 'secoursNonConfirme'>) =>
  e.origine === 'SECOURS' && e.secoursNonConfirme;

/** Emergency entry validated by the head of exams, still waiting for the migration import (10.8-b). */
export const secoursValideEnAttente = (e: Pick<FicheEtudiant, 'origine' | 'secoursNonConfirme' | 'secours'>) =>
  secoursAConfirmer(e) && !!e.secours?.valideLe;

/** Registration of the chosen year, otherwise the latest one. */
export function inscriptionCourante(inscriptions: FicheEtudiant['inscriptions'], anneeLibelle: string | undefined) {
  const triees = [...inscriptions].sort((a, b) => b.annee.localeCompare(a.annee));
  return triees.find((i) => i.annee === anneeLibelle) ?? triees[0];
}
