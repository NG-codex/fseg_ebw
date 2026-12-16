import type { SessionTableau } from '@fseg/contrats';
import { describe, expect, it } from 'vitest';
import { etapeSuivante, etapesCycle, rangDansCycle, sessionCourante } from './cycleSession';

const session = (semestre: number, type: SessionTableau['type'], etat: string): SessionTableau => ({
  id: `${semestre}${type}`,
  semestre,
  type,
  etat,
  progression: 0,
});

describe('Session life cycle seen by the dashboard', () => {
  it('has 7 steps for a normal session and 9 for a resit (RG-10)', () => {
    expect(etapesCycle('NORMALE')).toHaveLength(7);
    expect(etapesCycle('NORMALE')).not.toContain('DELIBEREE');
    expect(etapesCycle('RATTRAPAGE')).toHaveLength(9);
  });

  it('gives the rank of the state and the next step', () => {
    expect(rangDansCycle(session(1, 'NORMALE', 'SAISIE'))).toBe(1);
    expect(etapeSuivante(session(1, 'NORMALE', 'CALCULEE'))).toBe('PUBLIEE');
    expect(etapeSuivante(session(1, 'RATTRAPAGE', 'CALCULEE'))).toBe('PV_PROVISOIRE');
    expect(etapeSuivante(session(1, 'NORMALE', 'VERROUILLEE'))).toBeUndefined();
  });

  it('takes the first session not yet published, then the last one not locked', () => {
    const s1n = session(1, 'NORMALE', 'SAISIE');
    const s1r = session(1, 'RATTRAPAGE', 'OUVERTE');
    expect(sessionCourante([s1r, s1n])).toBe(s1n);
    const publiee = session(1, 'NORMALE', 'PUBLIEE');
    expect(sessionCourante([publiee])).toBe(publiee);
    expect(sessionCourante([session(1, 'NORMALE', 'VERROUILLEE')])).toBeUndefined();
  });
});
