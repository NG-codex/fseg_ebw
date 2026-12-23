import type { Session } from '@fseg/contrats';
import { describe, expect, it } from 'vitest';
import { etapesFrise, raisonCalcul, raisonPublication, raisonRattrapage } from './sessionRules';

const session = (partiel: Partial<Session>): Session => ({
  id: 's1',
  anneeId: 'a1',
  annee: '2026-2027',
  semestre: 1,
  type: 'NORMALE',
  etat: 'OUVERTE',
  version: 1,
  frise: [],
  historique: [],
  modeCalcul: 'PONDERE',
  actionsPermises: [],
  ...partiel,
});

describe('É-13 time line', () => {
  it('marks past states with their date and author, the current one, and the deliberation as not applicable', () => {
    const etapes = etapesFrise(
      session({
        etat: 'CALCULEE',
        frise: [
          { etat: 'OUVERTE', date: '2027-01-10T08:00:00Z', par: 'M. Ndongo' },
          { etat: 'CALCULEE', date: '2027-01-20T14:32:00Z', par: 'M. Ndongo' },
        ],
      }),
    );
    expect(etapes[0]).toMatchObject({ etat: 'OUVERTE', statut: 'fait', par: 'M. Ndongo' });
    expect(etapes[4]).toMatchObject({ etat: 'CALCULEE', statut: 'courant' });
    expect(etapes[5]).toMatchObject({ etat: 'PV_PROVISOIRE', statut: 'sansObjet' });
    expect(etapes[7]).toMatchObject({ etat: 'PUBLIEE', statut: 'aVenir' });
  });

  it('shows every state to come without a session (screen preview)', () => {
    expect(etapesFrise(undefined).every((e) => e.statut === 'aVenir')).toBe(true);
  });
});

describe('É-13 reasons', () => {
  it('allows the calculation only when the server lists it', () => {
    expect(raisonCalcul(session({ etat: 'ANONYMAT_LEVE', actionsPermises: ['CALCULER'] }))).toBeNull();
    expect(raisonCalcul(session({ etat: 'SAISIE' }))?.cle).toBe('e13.raisons.calculAvantLevee');
    expect(raisonCalcul(session({ etat: 'PUBLIEE' }))?.cle).toBe('e13.raisons.calculApres');
  });

  it('creates the resit after publication, if students are admitted', () => {
    expect(raisonRattrapage(session({ etat: 'CALCULEE' }), 12)?.cle).toBe('e13.raisons.rattrapageApresPublication');
    expect(raisonRattrapage(session({ etat: 'PUBLIEE', actionsPermises: ['CREER_RATTRAPAGE'] }), 0)?.cle).toBe(
      'e13.raisons.aucunAdmis',
    );
    expect(raisonRattrapage(session({ etat: 'PUBLIEE', actionsPermises: ['CREER_RATTRAPAGE'] }), 12)).toBeNull();
  });

  it('publishes a calculated normal session or a deliberated resit, when the server lists it', () => {
    expect(raisonPublication(session({ etat: 'CALCULEE', actionsPermises: ['PUBLIER'] }))).toBeNull();
    expect(raisonPublication(session({ etat: 'ANONYMAT_LEVE' }))).toEqual({
      cle: 'e13.raisons.etatRequis',
      params: { requis: 'CALCULEE', actuel: 'ANONYMAT_LEVE' },
    });
    expect(raisonPublication(session({ type: 'RATTRAPAGE', etat: 'CALCULEE' }))?.params?.requis).toBe('DELIBEREE');
    expect(raisonPublication(undefined)?.cle).toBe('e13.raisons.aVenir');
  });
});
