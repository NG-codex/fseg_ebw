import type { HabilitationsVue } from '@fseg/contrats';
import { describe, expect, it } from 'vitest';
import {
  aValiderParDoyen,
  cumulsIncompatibles,
  derogationRequise,
  etatProfil,
  incompatiblesInternes,
  membres,
} from './compatibilite';

const profil = (code: string, aValider = false) => ({ code, libelle: code, libelleEn: code, aValider, droits: [] });
const ref = (modeSeparation: HabilitationsVue['modeSeparation']): HabilitationsVue => ({
  modeSeparation,
  profils: [profil('GS'), profil('OSE'), profil('OSN'), profil('RE', true), profil('SJ', true)],
  incompatibilites: [
    ['OSE', 'OSN'],
    ['OSN', 'RE'],
  ],
  cumulsAValider:
    modeSeparation === 'EQUIPE_REDUITE'
      ? [
          ['OSE', 'OSN'],
          ['OSN', 'RE'],
        ]
      : [],
  sousCondition: [{ profils: ['GS', 'RE'], condition: 'Contrôle périodique du journal par RF' }],
  profilsComposes: [{ code: 'AGENT', libelle: 'Agent', libelleEn: 'Agent', profils: ['GS', 'OSE', 'OSN'] }],
});
const ligne = (code: string, envoye = true) => ({ code, coche: true, envoye });

describe('RG-50 compatibility of profiles (É-20)', () => {
  it('STRICTE: an incompatible profile is blocked (criterion 1)', () => {
    const etat = etatProfil(ref('STRICTE'), 'OSN', ['RE']);
    expect(etat.bloque).toBe(true);
    expect(etat.incompatibleAvec).toEqual([{ profil: 'OSN', autre: 'RE' }]);
    expect(etatProfil(ref('STRICTE'), 'OSN', ['OSE']).incompatibleAvec).toEqual([{ profil: 'OSN', autre: 'OSE' }]);
  });

  it('EQUIPE_REDUITE: the cumul is allowed but flagged', () => {
    const etat = etatProfil(ref('EQUIPE_REDUITE'), 'OSN', ['RE', 'OSN']);
    expect(etat.bloque).toBe(false);
    expect(etat.incompatibleAvec).toHaveLength(1);
  });

  it('conditional cumul: derogation asked on the profile sent after the other one (criterion 2)', () => {
    const h = ref('STRICTE');
    expect(derogationRequise(h, [ligne('GS'), ligne('RE')], 1)).toBe(true);
    expect(derogationRequise(h, [ligne('GS'), ligne('RE')], 0)).toBe(false);
    expect(derogationRequise(h, [ligne('GS', false), ligne('RE')], 1)).toBe(true);
    expect(derogationRequise(h, [ligne('RE')], 0)).toBe(false);
  });

  it('composite profile: its own pairs are refused in STRICTE mode only, and need no derogation', () => {
    expect(incompatiblesInternes(ref('STRICTE'), 'AGENT')).toEqual([{ profil: 'OSE', autre: 'OSN' }]);
    expect(etatProfil(ref('STRICTE'), 'AGENT', ['AGENT']).bloque).toBe(true);
    expect(etatProfil(ref('EQUIPE_REDUITE'), 'AGENT', ['AGENT']).bloque).toBe(false);
    expect(derogationRequise(ref('EQUIPE_REDUITE'), [ligne('AGENT'), ligne('RE')], 1)).toBe(true);
  });

  it('composite profile with chosen roles (DA-64): only the ticked members count', () => {
    const h = ref('EQUIPE_REDUITE');
    expect(membres(h, 'AGENT', { AGENT: ['OSN', 'GS'] })).toEqual(['GS', 'OSN']);
    expect(membres(h, 'AGENT', { AGENT: [] })).toEqual([]);
    expect(membres(h, 'GS', { GS: [] })).toEqual(['GS']);
    expect(incompatiblesInternes(h, 'AGENT', { AGENT: ['GS', 'OSE'] })).toEqual([]);
    expect(etatProfil(ref('STRICTE'), 'AGENT', ['AGENT'], { AGENT: ['GS', 'OSE'] }).bloque).toBe(false);
    expect(etatProfil(ref('STRICTE'), 'RE', ['RE', 'AGENT'], { AGENT: ['GS', 'OSN'] }).bloque).toBe(true);
  });

  it('incompatible cumuls about to be created, flagged for the Dean when served as such', () => {
    const h = ref('EQUIPE_REDUITE');
    const choix = { AGENT: ['OSE', 'OSN'] };
    expect(cumulsIncompatibles(h, [ligne('AGENT')], choix)).toEqual([{ profil: 'OSE', autre: 'OSN', doyen: true }]);
    // A pair already held and kept is not created again.
    expect(cumulsIncompatibles(h, [ligne('OSE', false), ligne('OSN', false)])).toEqual([]);
    expect(cumulsIncompatibles(h, [ligne('OSN', false), ligne('RE')])).toEqual([
      { profil: 'OSN', autre: 'RE', doyen: true },
    ]);
    expect(cumulsIncompatibles(h, [ligne('AGENT')], { AGENT: ['GS'] })).toEqual([]);
    expect(aValiderParDoyen(ref('STRICTE'), { profil: 'OSN', autre: 'OSE' })).toBe(false);
    expect(aValiderParDoyen(h, { profil: 'OSN', autre: 'OSE' })).toBe(true);
  });
});
