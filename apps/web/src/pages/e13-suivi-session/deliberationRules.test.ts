import { describe, expect, it } from 'vitest';
import { raisonDeliberation, raisonPvProvisoire } from './deliberationRules';

describe('raisonPvProvisoire (F-33 E, RG-10)', () => {
  it('active only for a calculated resit', () => {
    expect(raisonPvProvisoire(undefined)).toEqual({ cle: 'e13.raisons.aVenir' });
    expect(raisonPvProvisoire({ type: 'NORMALE', etat: 'CALCULEE', actionsPermises: ['PUBLIER'] })).toEqual({
      cle: 'e13.raisons.normaleSansDeliberation',
    });
    expect(
      raisonPvProvisoire({ type: 'RATTRAPAGE', etat: 'CALCULEE', actionsPermises: ['EDITER_PV_PROVISOIRE'] }),
    ).toBeNull();
    expect(raisonPvProvisoire({ type: 'RATTRAPAGE', etat: 'SAISIE', actionsPermises: [] })).toEqual({
      cle: 'e13.raisons.etatRequis',
      params: { requis: 'CALCULEE', actuel: 'SAISIE' },
    });
  });
});

describe('raisonDeliberation (F-34 E, RG-10)', () => {
  it('active only for a resit whose provisional report is issued', () => {
    expect(raisonDeliberation(undefined)).toEqual({ cle: 'e13.raisons.aVenir' });
    expect(raisonDeliberation({ type: 'NORMALE', etat: 'CALCULEE', actionsPermises: ['PUBLIER'] })).toEqual({
      cle: 'e13.raisons.normaleSansDeliberation',
    });
    expect(
      raisonDeliberation({ type: 'RATTRAPAGE', etat: 'PV_PROVISOIRE', actionsPermises: ['DELIBERER'] }),
    ).toBeNull();
    expect(raisonDeliberation({ type: 'RATTRAPAGE', etat: 'CALCULEE', actionsPermises: [] })).toEqual({
      cle: 'e13.raisons.etatRequis',
      params: { requis: 'PV_PROVISOIRE', actuel: 'CALCULEE' },
    });
  });
});
