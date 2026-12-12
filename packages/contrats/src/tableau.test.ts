import { describe, expect, it } from 'vitest';
import { CarteSchema, TableauDeBordRequeteSchema, TableauDeBordSchema } from './tableau.js';

const tableau = {
  utilisateur: { nom: 'NDZIE', prenoms: 'Paul' },
  profils: [{ code: 'OSN', libelle: 'Opérateur' }],
  annee: { id: 'a', libelle: '2026-2027' },
  cartes: [
    {
      code: 'COPIES_SANS_NOTE',
      compteur: 3,
      ecran: 'E-11',
      filtres: { session: 's' },
      details: [{ id: 'e', code: 'MCOM', intitule: 'Comptabilité', intituleEn: null, compteur: 3 }],
      complements: {},
    },
  ],
  sessions: [{ id: 's', semestre: 1, type: 'NORMALE', etat: 'SAISIE', progression: 13 }],
  indicateurs: null,
};

describe('tableau de bord (É-02)', () => {
  it('accepte une réponse conforme', () => {
    expect(TableauDeBordSchema.parse(tableau)).toEqual(tableau);
    expect(TableauDeBordRequeteSchema.parse({})).toEqual({});
  });

  it('refuse tout champ supplémentaire (DA-42 : aucune identité ne peut sortir)', () => {
    const detail = { ...tableau.cartes[0]!.details[0]!, matricule: '26EM0001A' };
    expect(CarteSchema.safeParse({ ...tableau.cartes[0], details: [detail] }).success).toBe(false);
    expect(TableauDeBordSchema.safeParse({ ...tableau, noms: 'X' }).success).toBe(false);
  });

  it('refuse une carte à zéro', () => {
    expect(CarteSchema.safeParse({ ...tableau.cartes[0], compteur: 0 }).success).toBe(false);
  });
});
