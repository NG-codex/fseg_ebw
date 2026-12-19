import type { Compte, HabilitationsVue } from '@fseg/contrats';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../api/client';
import { demandes, ligneMotifExige, modification, valeursInitiales } from './valeursCompte';

const profil = (code: string, libelle: string, libelleEn = libelle) => ({
  code,
  libelle,
  libelleEn,
  aValider: false,
  droits: [],
});
const h: HabilitationsVue = {
  modeSeparation: 'EQUIPE_REDUITE',
  profils: [profil('GS', 'Gestionnaire'), profil('ADM', 'Administrateur', 'Administrator')],
  profilsComposes: [{ code: 'AGENT', libelle: 'Agent', libelleEn: 'Agent', profils: ['GS', 'ADM'] }],
  incompatibilites: [['ADM', 'GS']],
  sousCondition: [],
};
const affectation = (profil: string) => ({
  id: `aff-${profil}`,
  profil,
  libelle: profil,
  libelleEn: profil,
  perimetre: null,
  valideDu: null,
  valideAu: null,
  derogation: null,
  actif: true,
  enAttenteValidation: false,
  valideLe: null,
  enVigueur: true,
});
const compte = (profils: string[], version: number, nom = 'MBARGA'): Compte => ({
  id: 'u1',
  identifiant: 'jc.mbarga',
  nom,
  prenoms: '',
  courriel: null,
  telephone: null,
  langue: 'fr',
  statut: 'ACTIF',
  bloqueJusqua: null,
  derniereConnexion: null,
  doitChangerMotDePasse: false,
  statutMotif: null,
  statutLe: null,
  creeLe: '2026-09-01T08:00:00.000Z',
  version,
  affectations: profils.map(affectation),
  cumuls: [],
  proprecompte: false,
  dernierAdministrateur: false,
});
const refusMotif = (libelle: string) =>
  new ApiError(422, { code: 'REGLE_METIER', message: 'motif', champ: 'motif', params: { profil: libelle } });

describe('É-20 account form values', () => {
  it('finds the line whose profile the server asks a motif for, from its label in either language', () => {
    const v = valeursInitiales(h);
    v.profils.forEach((p) => (p.coche = p.code === 'GS' || p.code === 'ADM'));
    expect(ligneMotifExige(h, v, undefined, refusMotif('Administrator'))).toBe(1);
    expect(ligneMotifExige(h, v, undefined, refusMotif('Inconnu'))).toBe(-1);
    expect(
      ligneMotifExige(h, v, undefined, new ApiError(409, { code: 'PROPRE_COMPTE', message: 'x', champ: 'motif' })),
    ).toBe(-1);
  });

  it('sends the motif of a line once the server asked for it, never a scope', () => {
    const v = valeursInitiales(h);
    v.profils[1] = { ...v.profils[1]!, coche: true, derogation: ' Motif du cumul ', motifServeur: 'motif' };
    expect(demandes(h, v)).toEqual([{ profil: 'ADM', valideDu: null, valideAu: null, motif: 'Motif du cumul' }]);
  });

  it('after a partial edit, sends again only what the server does not hold yet', () => {
    const avant = compte([], 3);
    const v = valeursInitiales(h, avant);
    v.nom = 'MBARGA ONANA';
    v.profils.forEach((p) => (p.coche = p.code === 'GS' || p.code === 'ADM'));
    const droits = { identite: true, profils: true };
    const premier = modification(h, avant, v, valeursInitiales(h, avant), droits);
    expect(premier.identite?.version).toBe(3);
    expect(premier.ajouts.map((a) => a.profil)).toEqual(['GS', 'ADM']);
    // Identity and GS saved, ADM refused: the account now holds them, in version 4.
    const apres = compte(['GS'], 4, 'MBARGA ONANA');
    const second = modification(h, apres, v, valeursInitiales(h, apres), droits);
    expect(second.identite).toBeUndefined();
    expect(second.ajouts.map((a) => a.profil)).toEqual(['ADM']);
  });
});
