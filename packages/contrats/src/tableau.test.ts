import { describe, expect, it } from 'vitest';
import {
  AQuiLeTourSchema,
  CarteSchema,
  EpreuveCircuitSchema,
  RoleAttenduSchema,
  TableauDeBordRequeteSchema,
  TableauDeBordSchema,
} from './tableau.js';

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
  aQuiLeTour: {
    epreuves: [
      {
        epreuveId: 'e',
        sessionId: 's',
        semestre: 1,
        type: 'NORMALE',
        code: 'MCOM',
        intitule: 'Comptabilité',
        intituleEn: null,
        etape: 'NOTES',
        renvoi: false,
        attendu: { fonction: 'F-23', niveau: 'E' },
        pourMoi: true,
      },
    ],
    roles: [
      {
        fonction: 'F-23',
        niveau: 'E',
        profils: [{ code: 'OSN', libelle: 'Opérateur des notes', libelleEn: 'Marks operator' }],
      },
    ],
  },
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

  it('« à qui le tour » : étape et droit attendu, sans identité ; null sans droit du circuit', () => {
    expect(TableauDeBordSchema.parse({ ...tableau, aQuiLeTour: null }).aQuiLeTour).toBeNull();
    expect(AQuiLeTourSchema.parse({ epreuves: [], roles: [] })).toEqual({ epreuves: [], roles: [] });
    const epreuve = tableau.aQuiLeTour.epreuves[0]!;
    expect(EpreuveCircuitSchema.safeParse({ ...epreuve, etape: 'PUBLIEE' }).success).toBe(false);
    expect(EpreuveCircuitSchema.safeParse({ ...epreuve, attendu: { fonction: 'OSN', niveau: 'E' } }).success).toBe(
      false,
    );
    expect(EpreuveCircuitSchema.safeParse({ ...epreuve, noms: 'X' }).success).toBe(false);
    const role = tableau.aQuiLeTour.roles[0]!;
    expect(RoleAttenduSchema.safeParse({ ...role, niveau: 'X' }).success).toBe(false);
  });
});
