import type { Session } from '@fseg/contrats';
import { describe, expect, it } from 'vitest';
import {
  etapesFrise,
  etatApresReouverture,
  raisonCalcul,
  raisonDemandePublication,
  raisonDemandeReouverture,
  raisonPublication,
  raisonRattrapage,
  raisonRefusReouverture,
  raisonReouverture,
  raisonVerrouillage,
} from './sessionRules';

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

  it('publishes a calculated normal session or a deliberated resit, on a pending request only', () => {
    const demande = { demande: { demandeLe: '2027-01-21T09:00:00.000Z' } } as Parameters<typeof raisonPublication>[1];
    const prete = session({ etat: 'CALCULEE', actionsPermises: ['PUBLIER'] });
    expect(raisonPublication(prete, demande)).toBeNull();
    expect(raisonPublication(prete, { demande: null })).toEqual({ cle: 'e13.raisons.demandeAbsente' });
    // Preview not read yet: the request is unknown, publication stays disabled.
    expect(raisonPublication(prete, undefined)).toEqual({ cle: 'e13.raisons.demandeAbsente' });
    expect(raisonPublication(session({ etat: 'ANONYMAT_LEVE' }), demande)).toEqual({
      cle: 'e13.raisons.etatRequis',
      params: { requis: 'CALCULEE', actuel: 'ANONYMAT_LEVE' },
    });
    expect(raisonPublication(session({ type: 'RATTRAPAGE', etat: 'CALCULEE' }), demande)?.params?.requis).toBe(
      'DELIBEREE',
    );
    expect(raisonPublication(undefined, undefined)?.cle).toBe('e13.raisons.aVenir');
  });

  it('asks for publication in the same states, once: a pending request disables it with its date', () => {
    const prete = session({ etat: 'CALCULEE', actionsPermises: ['DEMANDER_PUBLICATION', 'PUBLIER'] });
    expect(raisonDemandePublication(prete, { demande: null })).toBeNull();
    expect(raisonDemandePublication(prete, undefined)).toBeNull();
    expect(
      raisonDemandePublication(prete, {
        demande: { demandeLe: '2027-01-21T09:00:00.000Z' },
      } as Parameters<typeof raisonDemandePublication>[1]),
    ).toEqual({ cle: 'e13.raisons.demandeEnAttente', params: { date: '2027-01-21T09:00:00.000Z' } });
    expect(raisonDemandePublication(session({ etat: 'SAISIE' }), { demande: null })).toEqual({
      cle: 'e13.raisons.etatRequis',
      params: { requis: 'CALCULEE', actuel: 'SAISIE' },
    });
    // 7.2-a: a calculated resit is not asked for publication before the deliberation of the jury.
    const rattrapage = session({ type: 'RATTRAPAGE', etat: 'CALCULEE', actionsPermises: ['EDITER_PV_PROVISOIRE'] });
    expect(raisonDemandePublication(rattrapage, { demande: null })).toEqual({
      cle: 'e13.raisons.etatRequis',
      params: { requis: 'DELIBEREE', actuel: 'CALCULEE' },
    });
  });

  it('locks a published session and reopens a locked one, when the server lists the action', () => {
    expect(raisonVerrouillage(session({ etat: 'PUBLIEE', actionsPermises: ['VERROUILLER'] }))).toBeNull();
    expect(raisonVerrouillage(session({ etat: 'CALCULEE' }))).toEqual({
      cle: 'e13.raisons.etatRequis',
      params: { requis: 'PUBLIEE', actuel: 'CALCULEE' },
    });
    expect(raisonVerrouillage(undefined)?.cle).toBe('e13.raisons.aVenir');
  });

  it('reopening in two steps (F-78): request without a pending one, decision on a pending one', () => {
    const verrouillee = session({ etat: 'VERROUILLEE', actionsPermises: ['DEMANDER_REOUVERTURE', 'ROUVRIR'] });
    const ouverte = { demande: null, anneeCloturee: false };
    const enAttente = {
      demande: { demandeLe: '2027-01-21T09:00:00.000Z' },
      anneeCloturee: false,
    } as NonNullable<Parameters<typeof raisonReouverture>[1]>;
    expect(raisonDemandeReouverture(verrouillee, ouverte)).toBeNull();
    expect(raisonDemandeReouverture(verrouillee, enAttente)).toEqual({
      cle: 'e13.raisons.reouvertureEnAttente',
      params: { date: '2027-01-21T09:00:00.000Z' },
    });
    expect(raisonReouverture(verrouillee, enAttente)).toBeNull();
    expect(raisonReouverture(verrouillee, ouverte)).toEqual({ cle: 'e13.raisons.reouvertureAbsente' });
    expect(raisonReouverture(verrouillee, undefined)).toEqual({ cle: 'e13.raisons.reouvertureAbsente' });
    expect(raisonRefusReouverture(verrouillee, enAttente)).toBeNull();
    expect(raisonRefusReouverture(verrouillee, ouverte)).toEqual({ cle: 'e13.raisons.reouvertureAbsente' });
    for (const raison of [raisonDemandeReouverture, raisonReouverture, raisonRefusReouverture])
      expect(raison(session({ etat: 'PUBLIEE' }), ouverte)).toEqual({
        cle: 'e13.raisons.etatRequis',
        params: { requis: 'VERROUILLEE', actuel: 'PUBLIEE' },
      });
    expect(raisonReouverture(undefined, undefined)?.cle).toBe('e13.raisons.aVenir');
    // 8.5-a: a closed year is read only; a pending request can still be refused.
    const cloturee = session({ etat: 'VERROUILLEE', actionsPermises: [] });
    const close = { ...enAttente, anneeCloturee: true };
    const annee = { cle: 'e13.raisons.anneeCloturee', params: { annee: '2026-2027' } };
    expect(raisonDemandeReouverture(cloturee, { demande: null, anneeCloturee: true })).toEqual(annee);
    expect(raisonReouverture(cloturee, close)).toEqual(annee);
    expect(raisonRefusReouverture(cloturee, close)).toBeNull();
  });

  it('8.4-a: a reopened normal session goes back to CALCULEE, a resit to DELIBEREE', () => {
    expect(etatApresReouverture(session({ type: 'NORMALE' }), undefined)).toBe('CALCULEE');
    expect(etatApresReouverture(session({ type: 'RATTRAPAGE' }), undefined)).toBe('DELIBEREE');
    expect(etatApresReouverture(session({ type: 'NORMALE' }), { vers: 'DELIBEREE' })).toBe('DELIBEREE');
  });
});
