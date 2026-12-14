import type { LotImportVue, RapportFeuille } from '@fseg/contrats';
import { describe, expect, it } from 'vitest';
import { elementsAppliques, etapeParametrage, feuilleInitiale, lignesFiltrees } from './analyse';

// Test data only.
const compteurs = { creations: 0, modifications: 0, desactivations: 0, inchangees: 0, erreurs: 0 };
const feuille = (f: Partial<RapportFeuille> & Pick<RapportFeuille, 'feuille'>): RapportFeuille => ({
  nom: f.feuille,
  fonction: 'F-03',
  statut: 'TRAITEE',
  compteurs,
  lignes: [],
  ...f,
});
const ligne = (n: number, statut: RapportFeuille['lignes'][number]['statut']) => ({
  ligne: n,
  cle: `K${n}`,
  statut,
  differences: [],
  erreurs: [],
});

describe('É-27 analysis of a workbook', () => {
  it('filters the lines of a sheet and keeps the order of the workbook', () => {
    const f = feuille({ feuille: 'MATIERES', lignes: [ligne(9, 'ERREUR'), ligne(3, 'CREATION'), ligne(5, 'ERREUR')] });
    expect(lignesFiltrees(f, 'TOUTES').map((l) => l.ligne)).toEqual([3, 5, 9]);
    expect(lignesFiltrees(f, 'ERREUR').map((l) => l.ligne)).toEqual([5, 9]);
    expect(lignesFiltrees(f, 'DESACTIVATION')).toEqual([]);
  });

  it('opens the first sheet with errors, otherwise the first one handled', () => {
    const ignoree = feuille({ feuille: 'COMPTES', statut: 'IGNOREE' });
    const ue = feuille({ feuille: 'UE' });
    const matieres = feuille({ feuille: 'MATIERES', compteurs: { ...compteurs, erreurs: 2 } });
    expect(feuilleInitiale([ignoree, ue, matieres])).toBe('MATIERES');
    expect(feuilleInitiale([ignoree, ue])).toBe('UE');
    expect(feuilleInitiale([])).toBeUndefined();
  });

  it('step and number of elements applied', () => {
    const lot = {
      statut: 'VALIDE',
      acceptees: 3,
      parametrage: { totaux: { ...compteurs, creations: 2, modifications: 1, desactivations: 1 } },
    } as unknown as LotImportVue;
    expect(etapeParametrage(undefined)).toBe(1);
    expect(etapeParametrage({ ...lot, statut: 'ANALYSE' })).toBe(2);
    expect(etapeParametrage(lot)).toBe(3);
    expect(etapeParametrage({ ...lot, statut: 'ABANDONNE' })).toBe(1);
    expect(elementsAppliques(lot)).toBe(4);
    expect(elementsAppliques({ ...lot, parametrage: null })).toBe(3);
  });
});
