// Correspondance des colonnes du fichier avec les champs attendus (É-05, étape 2) : proposée par reconnaissance
// des en-têtes (sans accents, ni casse, ni ponctuation), modifiable par l'utilisateur, mémorisée pour le prochain
// import du même type. Une colonne « DATE » sans autre précision se rattache au reçu qui la précède dans le fichier.

export interface ChampAttendu {
  champ: string;
  obligatoire: boolean;
  alias: string[]; // en-têtes reconnus, déjà normalisés
  dateDe?: string; // pour une colonne « DATE » : champ de reçu auquel elle se rattache
}

export type Correspondance = Record<number, string>; // indice de colonne → champ

export function normaliser(entete: string): string {
  return entete
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

export function proposerCorrespondance(entetes: string[], champs: ChampAttendu[]): Correspondance {
  const resultat: Correspondance = {};
  const pris = new Set<string>();
  let dernierRecu: string | null = null;
  entetes.forEach((entete, i) => {
    const n = normaliser(entete);
    if (!n) return;
    if (n === 'DATE' && dernierRecu) {
      const champDate = champs.find((c) => c.dateDe === dernierRecu)?.champ;
      if (champDate && !pris.has(champDate)) {
        resultat[i] = champDate;
        pris.add(champDate);
      }
      return;
    }
    const champ = champs.find((c) => !pris.has(c.champ) && c.alias.includes(n));
    if (!champ) return;
    resultat[i] = champ.champ;
    pris.add(champ.champ);
    if (champs.some((c) => c.dateDe === champ.champ)) dernierRecu = champ.champ;
  });
  return resultat;
}

// Champs obligatoires qu'aucune colonne n'alimente (un des groupes alternatifs suffit : ex. noms et prénoms réunis
// dans une colonne, ou séparés).
export function champsManquants(
  correspondance: Correspondance,
  champs: ChampAttendu[],
  alternatives: string[][] = [],
): string[] {
  const presents = new Set(Object.values(correspondance));
  const manquants = champs.filter((c) => c.obligatoire && !presents.has(c.champ)).map((c) => c.champ);
  const satisfaits = alternatives.filter((groupe) => groupe.every((c) => presents.has(c)));
  if (!alternatives.length || satisfaits.length) return manquants;
  return [...manquants, alternatives.map((g) => g.join('+')).join(' | ')];
}
