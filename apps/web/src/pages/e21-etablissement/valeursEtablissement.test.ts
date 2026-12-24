import type { EtablissementVersion } from '@fseg/contrats';
import { describe, expect, it } from 'vitest';
import {
  aujourdhuiIso,
  deplacerLigne,
  erreursEtablissement,
  retirerLigne,
  saisie,
  valeursDepuis,
  valeursVides,
} from './valeursEtablissement';

// Test data only (no real institution data in the application code).
const remplie = () => ({
  ...valeursVides(),
  nomUniversiteFr: 'Université de test',
  nomUniversiteEn: 'Test University',
  nomFaculteFr: 'Faculté de test',
  nomFaculteEn: 'Test Faculty',
  sigleUniversite: 'UT',
  sigleFaculte: 'FT',
  lignesEnteteFr: ['RÉPUBLIQUE DE TEST'],
  lignesEnteteEn: ['REPUBLIC OF TEST'],
});

describe('É-21 version form', () => {
  it('an empty version asks for the names and the acronyms; a filled one is valid', () => {
    const erreurs = erreursEtablissement(valeursVides());
    expect(erreurs.nomUniversiteFr).toBe('erreurs.champ.obligatoire');
    expect(erreurs.sigleFaculte).toBe('erreurs.etablissement.sigle');
    expect(erreursEtablissement(remplie())).toEqual({});
  });

  it('9 header lines, a missing translation and a past effective date are refused', () => {
    const neuf = Array(9).fill('LIGNE');
    expect(erreursEtablissement({ ...remplie(), lignesEnteteFr: neuf, lignesEnteteEn: neuf }).lignesEnteteFr).toBe(
      'erreurs.etablissement.lignesEntete',
    );
    expect(erreursEtablissement({ ...remplie(), lignesEnteteEn: [] }).lignesEnteteEn).toBe(
      'erreurs.etablissement.lignesEntete',
    );
    expect(erreursEtablissement({ ...remplie(), dateEffet: '2000-01-01' }).dateEffet).toBe(
      'erreurs.etablissement.dateEffetPassee',
    );
  });

  it('body: empty notices and signatory lists dropped, empty contact line → null', () => {
    const body = saisie({
      ...remplie(),
      mentionsPiedParType: { RELEVE_NOTES: { fr: ' ', en: '' }, PV_UE: { fr: 'Document officiel', en: '' } },
      signataires: { PV_UE: [], RELEVE_NOTES: [{ qualite: 'Le Doyen', qualiteEn: 'The Dean', nom: null }] },
    });
    expect(body.coordonneesEntete).toBeNull();
    expect(Object.keys(body.mentionsPiedParType ?? {})).toEqual(['PV_UE']);
    expect(Object.keys(body.signataires ?? {})).toEqual(['RELEVE_NOTES']);
  });

  it('removing or moving a line keeps French and English lines together', () => {
    expect(retirerLigne(['A', 'B', 'C'], ['a', 'b', 'c'], 1)).toEqual({ fr: ['A', 'C'], en: ['a', 'c'] });
    expect(deplacerLigne(['A', 'B'], ['a', 'b'], 0, 1)).toEqual({ fr: ['B', 'A'], en: ['b', 'a'] });
  });

  it('a draft built from the version in force starts today; a future date is kept', () => {
    const enVigueur: EtablissementVersion = {
      ...remplie(),
      coordonneesEntete: null,
      dateEffet: '2026-01-01T00:00:00.000Z',
      id: 'v2',
      numero: 2,
      version: 1,
      statut: 'VALIDEE',
      enVigueur: true,
      creePar: 'Gestionnaire',
      creeLe: '2026-01-01T08:00:00.000Z',
      soumiseLe: null,
      renvoi: null,
      validePar: null,
      valideLe: null,
    };
    const v = valeursDepuis(enVigueur, true);
    expect(v.dateEffet).toBe(aujourdhuiIso());
    expect(v.coordonneesEntete).toBe('');
    expect(valeursDepuis({ ...enVigueur, dateEffet: '2999-01-01T12:00:00.000Z' }, false).dateEffet).toBe('2999-01-01');
  });
});
