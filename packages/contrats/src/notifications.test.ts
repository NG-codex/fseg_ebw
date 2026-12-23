import { describe, expect, it } from 'vitest';
import { MesNotificationsSchema } from './notifications.js';

describe('MesNotificationsSchema (DA-66)', () => {
  it('accepte une liste et un nombre non lu', () => {
    const ok = MesNotificationsSchema.safeParse({
      notifications: [
        {
          id: 'n1',
          type: 'SAISIE_RENVOYEE',
          cle: 'notifications.saisieRenvoyee',
          params: { matiere: 'ECO101', motif: 'Écart' },
          lien: null,
          creeLe: '2026-12-23T08:00:00.000Z',
          lu: false,
        },
      ],
      nonLues: 1,
    });
    expect(ok.success).toBe(true);
  });

  it('refuse un type inconnu ou un nombre négatif', () => {
    expect(MesNotificationsSchema.safeParse({ notifications: [], nonLues: -1 }).success).toBe(false);
    expect(
      MesNotificationsSchema.safeParse({
        notifications: [{ id: 'n', type: 'X', cle: 'c', params: {}, lien: null, creeLe: '', lu: true }],
        nonLues: 0,
      }).success,
    ).toBe(false);
  });
});
