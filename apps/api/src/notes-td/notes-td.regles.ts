// Règles pures des notes de TD (I2-03 ; RG-01, RG-51) : lecture d'une note saisie ou importée, condition d'activation
// d'un droit lue dans habilitations.yaml (ex. « jeuRegles.saisieTdParEnseignant = true », Q13).

// Note décimale lue dans une cellule de fichier : nombre, ou texte avec virgule ou point, deux décimales au plus.
// null si vide ; undefined si illisible (négative, plus de deux décimales, texte).
export function lireNote(c: string | number | Date | null | undefined): string | null | undefined {
  if (c === null || c === undefined || c === '') return null;
  if (c instanceof Date) return undefined;
  const t = (typeof c === 'number' ? String(Math.round(c * 1e6) / 1e6) : c).trim().replace(',', '.');
  if (!t) return null;
  return /^\d{1,3}(\.\d{1,2})?$/.test(t) ? t : undefined;
}

// Condition « jeuRegles.<paramètre> = true|false » évaluée sur les paramètres du jeu de règles en vigueur. Toute autre
// forme, ou un jeu absent, est fausse : un droit conditionnel n'est jamais accordé par défaut.
export function conditionRemplie(condition: string, parametres: Record<string, unknown> | null): boolean {
  const m = /^jeuRegles\.(\w+)\s*=\s*(true|false)$/.exec(condition.trim());
  if (!m || !parametres) return false;
  return parametres[m[1]!] === (m[2] === 'true');
}
