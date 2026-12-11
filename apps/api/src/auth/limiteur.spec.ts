import { LimiteurParIp } from './limiteur.js';

describe('limite des connexions par adresse IP (É-01)', () => {
  it('accepte N tentatives par minute et par adresse, puis refuse jusqu’à la minute suivante', () => {
    const l = new LimiteurParIp(3);
    const t = 1_000_000;
    expect([1, 2, 3, 4].map(() => l.accepter('10.0.0.1', t))).toEqual([true, true, true, false]);
    expect(l.accepter('10.0.0.2', t)).toBe(true); // autre poste
    expect(l.accepter('10.0.0.1', t + 60_000)).toBe(true); // fenêtre suivante
  });
});
