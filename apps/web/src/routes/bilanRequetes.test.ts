import type { Query } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client';
import { bilanRequetes, pageRefusee } from './bilanRequetes';

const refus = new ApiError(403, { code: 'DROIT_INSUFFISANT', message: 'Accès refusé.' });
const requete = (cle: string, state: Partial<Query['state']>, observateurs = 1) =>
  ({
    queryKey: [cle],
    getObserversCount: () => observateurs,
    state: { status: 'pending', fetchStatus: 'idle', error: null, errorUpdatedAt: 0, dataUpdatedAt: 0, ...state },
  }) as unknown as Query;

describe('server refusal of a whole page (test report 11.2)', () => {
  it('every request of the page refused: access denied', () => {
    const b = bilanRequetes([requete('enseignants', { status: 'error', error: refus, errorUpdatedAt: 20 })], 10);
    expect(pageRefusee(b)).toBe(true);
  });

  it('a page that loaded something is left as it is', () => {
    const b = bilanRequetes(
      [
        requete('enseignants', { status: 'error', error: refus, errorUpdatedAt: 20 }),
        requete('referentiel', { status: 'success', dataUpdatedAt: 5 }),
      ],
      10,
    );
    expect(pageRefusee(b)).toBe(false);
  });

  it('waits for the requests under way, ignores old refusals, the frame and unused queries', () => {
    expect(
      pageRefusee(
        bilanRequetes(
          [
            requete('enseignants', { status: 'error', error: refus, errorUpdatedAt: 20 }),
            requete('maquettes', { fetchStatus: 'fetching' }),
          ],
          10,
        ),
      ),
    ).toBe(false);
    expect(
      pageRefusee(bilanRequetes([requete('enseignants', { status: 'error', error: refus, errorUpdatedAt: 5 })], 10)),
    ).toBe(false);
    expect(
      pageRefusee(bilanRequetes([requete('moi', { status: 'error', error: refus, errorUpdatedAt: 20 })], 10)),
    ).toBe(false);
    expect(
      pageRefusee(
        bilanRequetes([requete('enseignants', { status: 'error', error: refus, errorUpdatedAt: 20 }, 0)], 10),
      ),
    ).toBe(false);
  });
});
