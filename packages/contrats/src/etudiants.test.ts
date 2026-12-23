import { describe, expect, it } from 'vitest';
import {
  CoordonneesEtudiantSchema,
  EtudiantsRequeteSchema,
  RequeteEtudiantSchema,
  SaisieSecoursSchema,
  telephone,
} from './etudiants.js';

const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? [] : r.error!.issues.map((i) => i.message);

describe('contrats des étudiants (É-06)', () => {
  it('RequeteEtudiantSchema : requête d’un étudiant, matière facultative, statut connu', () => {
    const r = {
      id: 'r',
      annee: '2026-2027',
      semestre: 1,
      typeSession: 'NORMALE',
      matiere: { code: 'ECO111', intitule: 'Microéconomie' },
      motif: 'Note absente',
      statut: 'RECUE',
      decisionMotif: null,
      recueLe: '2027-02-01T10:00:00.000Z',
      traiteeLe: null,
    };
    expect(RequeteEtudiantSchema.safeParse(r).success).toBe(true);
    expect(RequeteEtudiantSchema.safeParse({ ...r, matiere: null }).success).toBe(true);
    expect(RequeteEtudiantSchema.safeParse({ ...r, statut: 'AUTRE' }).success).toBe(false);
  });

  it('téléphone : +237 facultatif, espaces permis, enregistré sous la forme +2376XXXXXXXX', () => {
    expect(telephone.parse('6 91 22 48 15')).toBe('+237691224815');
    expect(telephone.parse('+237 6 91 22 48 15')).toBe('+237691224815');
    expect(telephone.parse('237-222-12-34-56')).toBe('+237222123456');
    expect(messages(telephone.safeParse('12345'))).toEqual(['erreurs.etudiant.telephone']);
  });

  it('EtudiantsRequeteSchema : pagination, tri par défaut, matricule en majuscules', () => {
    expect(EtudiantsRequeteSchema.parse({ matricule: '26em0001a' })).toMatchObject({
      matricule: '26EM0001A',
      tri: 'noms:asc',
      page: 1,
      taille: 50,
    });
    expect(EtudiantsRequeteSchema.safeParse({ tri: 'age:asc' }).success).toBe(false);
  });

  it('CoordonneesEtudiantSchema : coordonnées seulement (identité refusée), courriel vide = effacé', () => {
    expect(CoordonneesEtudiantSchema.parse({ email: '', version: 1 })).toEqual({ email: null, version: 1 });
    expect(CoordonneesEtudiantSchema.safeParse({ email: 'a@exemple.cm', adresse: 'Ebolowa', version: 1 }).success).toBe(
      true,
    );
    expect(messages(CoordonneesEtudiantSchema.safeParse({ email: 'pas-un-courriel', version: 1 }))).toContain(
      'erreurs.etudiant.email',
    );
    expect(CoordonneesEtudiantSchema.safeParse({ noms: 'AUTRE', version: 1 }).success).toBe(false);
  });

  it('SaisieSecoursSchema : matricule au format AAEMNNNNX, noms en majuscules, motif de 10 caractères', () => {
    const saisie = {
      matricule: '25em0123b',
      noms: 'Ndzana',
      prenoms: 'Rose',
      sexe: 'F',
      dateNaissance: '2005-06-01',
      lieuNaissance: 'Ebolowa',
      nationalite: 'Camerounaise',
      formationId: '00000000-0000-4000-8000-000000000000',
      motif: 'Absent du fichier de reprise',
    };
    expect(SaisieSecoursSchema.parse(saisie)).toMatchObject({ matricule: '25EM0123B', noms: 'NDZANA' });
    expect(messages(SaisieSecoursSchema.safeParse({ ...saisie, matricule: 'ABC' }))).toContain(
      'erreurs.etudiant.matriculeFormat',
    );
    expect(SaisieSecoursSchema.safeParse({ ...saisie, motif: 'court' }).success).toBe(false);
  });
});
