import type { FeuilleParametrage, LigneParametrage, LotImportVue, RapportFeuille } from '@fseg/contrats';

/** Filters of the analysis table (V51). */
export type FiltreLignes = 'TOUTES' | LigneParametrage['statut'];
export const FILTRES: FiltreLignes[] = ['TOUTES', 'CREATION', 'MODIFICATION', 'DESACTIVATION', 'ERREUR', 'INCHANGEE'];

/** Lines of a sheet kept by the filter, in the order of the workbook. */
export function lignesFiltrees(feuille: RapportFeuille, filtre: FiltreLignes): LigneParametrage[] {
  const lignes = filtre === 'TOUTES' ? feuille.lignes : feuille.lignes.filter((l) => l.statut === filtre);
  return [...lignes].sort((a, b) => a.ligne - b.ligne);
}

/** Sheet opened first: the first one with errors, otherwise the first one handled. */
export function feuilleInitiale(feuilles: RapportFeuille[]): FeuilleParametrage | undefined {
  return (
    feuilles.find((f) => f.compteurs.erreurs > 0)?.feuille ??
    feuilles.find((f) => f.statut === 'TRAITEE')?.feuille ??
    feuilles[0]?.feuille
  );
}

/** Step reached by a workbook: 1 upload, 2 analysis (nothing written), 3 applied. */
export function etapeParametrage(lot: LotImportVue | undefined): 1 | 2 | 3 {
  if (!lot || lot.statut === 'ABANDONNE') return 1;
  return lot.statut === 'VALIDE' ? 3 : 2;
}

/** Elements written by an applied workbook: creations, modifications and deactivations. */
export function elementsAppliques(lot: LotImportVue): number {
  const t = lot.parametrage?.totaux;
  return t ? t.creations + t.modifications + t.desactivations : lot.acceptees;
}

/**
 * Function of the screen replaced by each sheet, at level E (fiche É-27, « Réalisation (I1-13) »): without it, the
 * sheet is ignored when the workbook is loaded. The server decides; this only warns before the download.
 */
export const FONCTION_FEUILLE: Record<FeuilleParametrage, string> = {
  ETABLISSEMENT: 'F-57',
  SIGNATAIRES: 'F-57',
  ANNEE: 'F-01',
  CYCLES: 'F-02',
  NIVEAUX: 'F-02',
  FILIERES: 'F-02',
  SPECIALITES: 'F-02',
  FORMATIONS: 'F-02',
  UE: 'F-03',
  MATIERES: 'F-03',
  REGLES: 'F-05',
  ENSEIGNANTS: 'F-49',
  SALLES: 'F-50',
  AFFECTATIONS: 'F-67',
  COMPTES: 'F-52',
};
