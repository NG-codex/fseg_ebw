/** One parameter that differs between two versions of the rule set. */
export type Ecart = { chemin: string; avant: unknown; apres: unknown };

/** Leaves of the parameters, by dotted path ("td.presenceMax"); lists are compared as a whole ("grilleNotation"). */
function feuilles(valeur: unknown, prefixe = '', resultat = new Map<string, unknown>()): Map<string, unknown> {
  if (valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur)) {
    for (const [cle, v] of Object.entries(valeur)) feuilles(v, prefixe ? `${prefixe}.${cle}` : cle, resultat);
  } else {
    resultat.set(prefixe, valeur);
  }
  return resultat;
}

/** Parameters that differ between two versions, in the order of the newer one, then the removed ones. */
export function comparerParametres(avant: object, apres: object): Ecart[] {
  const a = feuilles(avant);
  const b = feuilles(apres);
  const chemins = [...b.keys(), ...[...a.keys()].filter((c) => !b.has(c))];
  return chemins
    .filter((c) => JSON.stringify(a.get(c)) !== JSON.stringify(b.get(c)))
    .map((chemin) => ({ chemin, avant: a.get(chemin), apres: b.get(chemin) }));
}

/** Translation key of the label of a parameter path, and of the list of its coded values (e04.valeurs.*), if any. */
export const LIBELLES_PARAMETRES: Record<string, { champ: string; valeurs?: string }> = {
  'td.presenceMax': { champ: 'e04.champs.presenceMax' },
  'td.controleContinuMax': { champ: 'e04.champs.controleContinuMax' },
  'td.ccSeulMax': { champ: 'e04.champs.ccSeulMax' },
  'arrondi.decimales': { champ: 'e04.champs.decimales' },
  'arrondi.mode': { champ: 'e04.champs.modeArrondi', valeurs: 'arrondiMode' },
  'seuilValidation.matiere': { champ: 'e04.champs.seuilMatiere' },
  'seuilValidation.ue': { champ: 'e04.champs.seuilUe' },
  validation: { champ: 'e04.champs.compensation', valeurs: 'validation' },
  ponderationUe: { champ: 'e04.champs.ponderationUe', valeurs: 'ponderationUe' },
  absenceExamen: { champ: 'e04.champs.absence', valeurs: 'absenceExamen' },
  'rattrapage.conserveTd': { champ: 'e04.champs.conserveTd', valeurs: 'conserveTd' },
  'droitsUniversitaires.semestre1Min': { champ: 'e04.champs.semestre1' },
  'droitsUniversitaires.semestre2Min': { champ: 'e04.champs.semestre2' },
  'droitsUniversitaires.cumul': { champ: 'e04.champs.cumul' },
  grilleNotation: { champ: 'e04.sections.bareme' },
  'statistiques.tranchesNotes': { champ: 'e04.champs.tranchesNotes' },
  'statistiques.tranchesCredits': { champ: 'e04.champs.tranchesCredits' },
  delaiRequetesJours: { champ: 'e04.champs.delai' },
  'classement.ordre': { champ: 'e04.champs.ordre', valeurs: 'classementOrdre' },
  'classement.exAequo': { champ: 'e04.champs.exAequo', valeurs: 'exAequo' },
  saisieTdParEnseignant: { champ: 'e04.champs.saisieTd' },
};
