import type { Affectation, Ue } from '@fseg/contrats';
import { describe, expect, it } from 'vitest';
import { compteurs, lignesParUe, responsableValide } from './affectationsParMatiere';
import { correspondRecherche, trouverDoublon } from './doublonEnseignant';

// Test data only.
const ue = (id: string, code: string, semestre: number, matieres: string[]) =>
  ({ id, code, semestre, matieres: matieres.map((m) => ({ id: m, code: m })) }) as unknown as Ue;
const aff = (id: string, matiere: string, role: Affectation['role'], statut: Affectation['statut']) =>
  ({ id, matiere: { id: matiere }, role, statut, dateFin: null }) as unknown as Affectation;

describe('É-19 assignments by subject', () => {
  const ues = [ue('u2', 'UE21', 2, ['m3']), ue('u1', 'UE11', 1, ['m1', 'm2'])];
  const affectations = [
    aff('a1', 'm1', 'RESPONSABLE', 'PROPOSEE'),
    aff('a2', 'm1', 'RESPONSABLE', 'VALIDEE'),
    aff('a3', 'm1', 'CHARGE_TD', 'VALIDEE'),
    aff('a4', 'm2', 'RESPONSABLE', 'ANNULEE'),
  ];

  it('groups the subjects by semester and keeps the validated lead teacher first', () => {
    const groupes = lignesParUe(ues, affectations);
    expect(groupes.map((g) => g.ue.code)).toEqual(['UE11', 'UE21']);
    const [m1, m2] = groupes[0]!.lignes;
    expect(m1!.responsable?.id).toBe('a2');
    expect(m1!.autres.map((a) => a.id)).toEqual(['a1', 'a3']);
    expect(m1!.etat).toBe('PROPOSEE');
    expect(m2!.responsable).toBeNull();
    expect(m2!.etat).toBeNull();
  });

  it('counts subjects with and without a lead teacher, and the proposals to validate', () => {
    expect(compteurs(lignesParUe(ues, affectations), affectations)).toEqual({
      matieres: 3,
      avecResponsable: 1,
      sansResponsable: 2,
      aValider: 1,
    });
    expect(responsableValide(affectations, 'm1')?.id).toBe('a2');
    expect(responsableValide(affectations, 'm2')).toBeUndefined();
  });

  it('finds a duplicate teacher without accents or case, and searches without accents', () => {
    const liste = [{ id: 'e1', nom: 'Ébodé', prenoms: 'Jean  Paul' }];
    expect(trouverDoublon(liste, { nom: 'EBODE', prenoms: 'jean paul' })?.id).toBe('e1');
    expect(trouverDoublon(liste, { nom: 'EBODE', prenoms: 'jean paul' }, 'e1')).toBeUndefined();
    expect(trouverDoublon(liste, { nom: '', prenoms: 'jean' })).toBeUndefined();
    expect(correspondRecherche('ebo', ['Ébodé', null])).toBe(true);
    expect(correspondRecherche('xyz', ['Ébodé'])).toBe(false);
  });
});
