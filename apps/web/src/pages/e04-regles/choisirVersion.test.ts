import type { JeuReglesVue } from '@fseg/contrats';
import { describe, expect, it } from 'vitest';
import { questionsOuvertes, versionAffichee, versionsTriees } from './choisirVersion';

// Test data only.
const jeu = (id: string, numero: number, statut: JeuReglesVue['statut']) => ({ id, numero, statut }) as JeuReglesVue;

describe('É-04 version shown', () => {
  const enVigueur = jeu('v1', 1, 'EN_VIGUEUR');
  const remplacee = jeu('v0', 0, 'REMPLACEE');

  it('sorts the versions from the most recent', () => {
    expect(versionsTriees([remplacee, enVigueur]).map((j) => j.numero)).toEqual([1, 0]);
  });

  it('shows the version of the address, otherwise the draft or pending one, otherwise the one in force', () => {
    const attente = jeu('v2', 2, 'EN_ATTENTE');
    expect(versionAffichee([remplacee, enVigueur, attente], 'v0')).toBe(remplacee);
    expect(versionAffichee([remplacee, enVigueur, attente], null)).toBe(attente);
    expect(versionAffichee([remplacee, enVigueur], null)).toBe(enVigueur);
    expect(versionAffichee([remplacee, jeu('v3', 3, 'FIGEE')], 'inconnue')?.statut).toBe('FIGEE');
    expect(versionAffichee([], null)).toBeUndefined();
  });

  it('lists the open questions of the given parameters once', () => {
    const aConfirmer = { absenceExamen: 'Q4', 'td.presenceMax': 'Q7', 'td.controleContinuMax': 'Q7' };
    expect(questionsOuvertes(aConfirmer, ['td'])).toEqual(['Q7']);
    expect(questionsOuvertes(aConfirmer, ['absenceExamen', 'td.presenceMax'])).toEqual(['Q4', 'Q7']);
    expect(questionsOuvertes(aConfirmer, ['arrondi'])).toEqual([]);
  });
});
