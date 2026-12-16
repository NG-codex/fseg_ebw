import type { MenuEntry } from './menu';

/** Text without accents nor case, to compare what is typed with labels ("Évaluations" ~ "evaluation"). */
export const normaliser = (texte: string) =>
  texte
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

/** Screens of the menu (children included) whose translated label contains every typed word. */
export function ecransTrouves(menu: readonly MenuEntry[], saisie: string, libelle: (e: MenuEntry) => string) {
  const mots = normaliser(saisie).split(/\s+/).filter(Boolean);
  if (mots.length === 0) return [];
  const tous = menu.flatMap((e) => [e, ...(e.children ?? [])]);
  return tous.filter((e) => {
    const texte = normaliser(libelle(e));
    return mots.every((m) => texte.includes(m));
  });
}
