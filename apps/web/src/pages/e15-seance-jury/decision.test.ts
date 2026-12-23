import { describe, expect, it } from 'vitest';
import {
  attributionSousBorne,
  corpsDecision,
  estDeliberable,
  porteesProposees,
  validerDecision,
  type ChampsDecision,
} from './decision';

const SESSION = '00000000-0000-4000-8000-000000000010';
const MATIERE = '00000000-0000-4000-8000-000000000201';
const champs = (c: Partial<ChampsDecision> = {}): ChampsDecision => ({
  portee: 'NOTE_EXAMEN',
  referenceId: MATIERE,
  inferieure: '',
  superieure: '',
  attribution: '',
  dateJury: '2027-03-01',
  motif: 'Délibération du jury de rattrapage',
  ...c,
});

describe('É-15 décisions collectives du jury (RG-13)', () => {
  it('une session est ouverte au jury quand son état permet les décisions', () => {
    expect(estDeliberable({ actionsPermises: ['SAISIR_DECISIONS', 'DELIBERER'] })).toBe(true);
    expect(estDeliberable({ actionsPermises: ['PUBLIER'] })).toBe(false);
  });

  it('portées : jamais SEMESTRE ; crédits annuels en session du semestre 2 seulement', () => {
    expect(porteesProposees({ semestre: 1 })).toEqual(['NOTE_EXAMEN', 'MATIERE', 'UE']);
    expect(porteesProposees({ semestre: 2 })).toEqual(['NOTE_EXAMEN', 'MATIERE', 'UE', 'CREDITS_ANNUELS']);
  });

  it('champs requis selon la portée : bornes et note, ou crédits', () => {
    const notes = validerDecision(champs(), SESSION);
    expect(notes).toEqual({
      ok: false,
      erreurs: {
        inferieure: 'erreurs.deliberation.champRequis',
        superieure: 'erreurs.deliberation.champRequis',
        attribution: 'erreurs.deliberation.champRequis',
      },
    });
    const credits = validerDecision(
      champs({ portee: 'CREDITS_ANNUELS', referenceId: null, inferieure: '45,5' }),
      SESSION,
    );
    expect(credits).toEqual({ ok: false, erreurs: { inferieure: 'e15.erreurs.valeur' } });
  });

  it('bornes : la borne inférieure doit être plus petite que la supérieure (exclue)', () => {
    const v = validerDecision(champs({ inferieure: '10', superieure: '9,5', attribution: '10' }), SESSION);
    expect(v).toEqual({ ok: false, erreurs: { superieure: 'erreurs.deliberation.bornes' } });
  });

  it('référence manquante, note hors barème, motif trop court', () => {
    const v = validerDecision(
      champs({ referenceId: null, inferieure: '8', superieure: '10', attribution: '21', motif: 'court' }),
      SESSION,
    );
    expect(v.ok).toBe(false);
    expect(!v.ok && v.erreurs).toMatchObject({
      referenceId: 'e15.erreurs.reference',
      attribution: 'erreurs.note.horsBareme',
      motif: 'erreurs.motif.tropCourt',
    });
  });

  it('corps : notes au point décimal ; crédits entiers sur toute la session', () => {
    const v = validerDecision(champs({ inferieure: '9,5', superieure: '10', attribution: '10' }), SESSION);
    expect(v).toEqual({
      ok: true,
      decision: {
        portee: 'NOTE_EXAMEN',
        referenceId: MATIERE,
        borneInferieure: '9.5',
        borneSuperieure: '10',
        noteAttribuee: '10',
        dateJury: '2027-03-01',
        motif: 'Délibération du jury de rattrapage',
      },
    });
    expect(
      corpsDecision(
        champs({ portee: 'CREDITS_ANNUELS', inferieure: '45', superieure: '50', attribution: '60' }),
        SESSION,
      ),
    ).toMatchObject({
      portee: 'CREDITS_ANNUELS',
      referenceId: SESSION,
      creditsInferieur: 45,
      creditsSuperieur: 50,
      creditsAttribues: 60,
    });
  });

  it('avertissement non bloquant quand la valeur attribuée est sous la borne inférieure', () => {
    expect(attributionSousBorne({ inferieure: '9,5', attribution: '9' })).toBe(true);
    expect(attributionSousBorne({ inferieure: '8', attribution: '10' })).toBe(false);
    expect(attributionSousBorne({ inferieure: '', attribution: '10' })).toBe(false);
  });
});
