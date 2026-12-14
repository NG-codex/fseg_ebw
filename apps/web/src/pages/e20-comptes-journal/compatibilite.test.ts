import type { HabilitationsVue } from '@fseg/contrats';
import { describe, expect, it } from 'vitest';
import { derogationRequise, etatProfil, incompatiblesInternes } from './compatibilite';

const profil = (code: string, aValider = false) => ({ code, libelle: code, libelleEn: code, aValider, droits: [] });
const ref = (modeSeparation: HabilitationsVue['modeSeparation']): HabilitationsVue => ({
  modeSeparation,
  profils: [profil('GS'), profil('OSE'), profil('OSN'), profil('RE', true), profil('SJ', true)],
  incompatibilites: [
    ['OSE', 'OSN'],
    ['OSN', 'RE'],
  ],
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
});
