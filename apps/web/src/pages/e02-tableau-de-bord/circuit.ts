import type { DroitAttendu, EpreuveCircuit, RoleAttendu } from '@fseg/contrats';
import { profilEnToutesLettres } from '../../i18n/formats';

/**
 * Screen where an exam paper ("épreuve") moves on from its step of the exam circuit (É-02 "Whose turn"): the attendance
 * count and the script headers on É-10, the marks on É-11, the review and the lifting of anonymity on É-12.
 */
export function lienEtape(e: Pick<EpreuveCircuit, 'etape' | 'sessionId' | 'epreuveId'>): string {
  switch (e.etape) {
    case 'EMARGES':
    case 'EN_TETES':
      return `/sessions/${e.sessionId}/epreuves/${e.epreuveId}/anonymats`;
    case 'NOTES':
      return `/sessions/${e.sessionId}/epreuves/${e.epreuveId}/notes`;
    default:
      return `/sessions/${e.sessionId}/controle`;
  }
}

/**
 * Profiles that hold the right a step waits for, spelt out with their code ("Exam mark entry operator (OSN)"), from
 * the labels the server sends (habilitations.yaml): the expected role is a right, never a profile code (invariant 11).
 * Empty when no profile holds it.
 */
export function profilsAttendus(attendu: DroitAttendu, roles: RoleAttendu[]): string[] {
  const role = roles.find((r) => r.fonction === attendu.fonction && r.niveau === attendu.niveau);
  return (role?.profils ?? []).map((p) => profilEnToutesLettres(p.code, p.libelle, p.libelleEn));
}
