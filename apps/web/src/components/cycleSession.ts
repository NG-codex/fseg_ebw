import { EtatSessionSchema, type EtatSession, type SessionTableau } from '@fseg/contrats';
import { etatSansObjet } from '../pages/e13-suivi-session/sessionRules';

/** Steps of a session's life cycle: a normal session skips the deliberation (RG-10), a resit goes through it. */
export function etapesCycle(type: SessionTableau['type']): EtatSession[] {
  return EtatSessionSchema.options.filter((etat) => !etatSansObjet(type, etat));
}

/** Rank of the session's state in its cycle (0 = open); -1 for a state the screen does not know. */
export function rangDansCycle(session: Pick<SessionTableau, 'type' | 'etat'>): number {
  return etapesCycle(session.type).indexOf(session.etat as EtatSession);
}

/** Next step of the cycle, or none once the session is locked. */
export function etapeSuivante(session: Pick<SessionTableau, 'type' | 'etat'>): EtatSession | undefined {
  const rang = rangDansCycle(session);
  return rang < 0 ? undefined : etapesCycle(session.type)[rang + 1];
}

const ordre = (s: SessionTableau) => s.semestre * 2 + (s.type === 'NORMALE' ? 0 : 1);

/**
 * Session the year is at (header and "Right now" of É-02): the first one, by semester then normal before resit,
 * whose results are not yet published; once all are published, the last one not locked; none when all are locked.
 */
export function sessionCourante(sessions: readonly SessionTableau[]): SessionTableau | undefined {
  const triees = [...sessions].sort((a, b) => ordre(a) - ordre(b));
  const publiee = EtatSessionSchema.options.indexOf('PUBLIEE');
  const enCours = triees.find((s) => {
    const rang = EtatSessionSchema.options.indexOf(s.etat as EtatSession);
    return rang >= 0 && rang < publiee;
  });
  return enCours ?? triees.filter((s) => s.etat !== 'VERROUILLEE').at(-1);
}
