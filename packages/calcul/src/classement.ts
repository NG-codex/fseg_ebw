// Classement par ordre de mérite (RG-17) : fonction pure.
// Moyenne décroissante ; les ex aequo partagent le même rang et sont listés par ordre alphabétique ; les rangs
// suivants sont sautés (1, 2, 2, 4). En ordre CROISSANT, la liste est inversée (mérite croissant, demande A5) mais
// chacun garde son rang de mérite. Les inscriptions sans moyenne ne sont pas classées.
import type { Decimal } from 'decimal.js';
import type { LigneClassement, ReglesCalcul } from './types.js';

export interface EntreeClassement {
  inscriptionId: string;
  nom: string;
  moyenne: Decimal | null;
}

const parNom = (a: EntreeClassement, b: EntreeClassement): number =>
  a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }) || a.inscriptionId.localeCompare(b.inscriptionId);

export function classer(
  lignes: readonly EntreeClassement[],
  ordre: ReglesCalcul['classement']['ordre'],
): LigneClassement[] {
  const classables = lignes.filter((l): l is EntreeClassement & { moyenne: Decimal } => l.moyenne !== null);
  const merite = [...classables].sort((a, b) => b.moyenne.comparedTo(a.moyenne) || parNom(a, b));
  const classes: LigneClassement[] = [];
  merite.forEach((l, i) => {
    const precedent = classes[i - 1];
    const rang = precedent !== undefined && precedent.moyenne.eq(l.moyenne) ? precedent.rang : i + 1;
    classes.push({ inscriptionId: l.inscriptionId, nom: l.nom, moyenne: l.moyenne, rang });
  });
  if (ordre === 'CROISSANT') classes.sort((a, b) => a.moyenne.comparedTo(b.moyenne) || parNom(a, b));
  return classes;
}
