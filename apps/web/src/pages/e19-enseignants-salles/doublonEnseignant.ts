/** Name without accents, case or extra spaces, to compare two identities (RG-36 style duplicate check). */
export function normaliserNom(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

/** Teacher with the same name and first names, other than the one being edited (duplicate check of the form, V48). */
export function trouverDoublon<T extends { id: string; nom: string; prenoms: string }>(
  enseignants: T[],
  saisie: { nom: string; prenoms: string },
  idModifie?: string,
): T | undefined {
  const nom = normaliserNom(saisie.nom);
  const prenoms = normaliserNom(saisie.prenoms);
  if (!nom || !prenoms) return undefined;
  return enseignants.find(
    (e) => e.id !== idModifie && normaliserNom(e.nom) === nom && normaliserNom(e.prenoms) === prenoms,
  );
}

/** Search without accents in the list (name, grade, department, matière codes). */
export function correspondRecherche(texte: string, champs: (string | null | undefined)[]): boolean {
  const cherche = normaliserNom(texte);
  if (!cherche) return true;
  return champs.some((c) => c && normaliserNom(c).includes(cherche));
}
