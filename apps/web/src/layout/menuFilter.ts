import { hasAnyRight, hasRight, type Droits } from '../droits/droits';
import { MENU, type MenuEntry } from './menu';

/**
 * True if the entry is shown for these rights: no function (any account), a right E or V on one of its functions
 * (a working screen), or read-only rights and its key in `menuLecture` (lighter menu, DA-79). Without
 * `menuLecture`, every entry the account can open is shown.
 */
function montree(entry: MenuEntry, droits: Droits | undefined, menuLecture: readonly string[] | undefined): boolean {
  if (entry.fonctions.length === 0) return true;
  if (!hasAnyRight(droits, entry.fonctions)) return false;
  if (!menuLecture) return true;
  const travail = entry.fonctions.some((f) => hasRight(droits, f, 'E') || hasRight(droits, f, 'V'));
  return travail || menuLecture.includes(entry.key);
}

/**
 * Entries visible for the given rights and delivered phase (`phaseLivree` of `GET /moi`). `menuLecture`
 * (`GET /moi`) lightens the menu: the side menu passes it, the quick search (Ctrl K) does not, so that a screen
 * left out of the menu can still be found.
 */
export function visibleMenu(
  droits: Droits | undefined,
  phaseLivree: number,
  menu: readonly MenuEntry[] = MENU,
  menuLecture?: readonly string[],
): MenuEntry[] {
  return menu.flatMap((entry): MenuEntry[] => {
    if (entry.phase > phaseLivree) return [];
    if (entry.children) {
      const children = entry.children.filter((c) => c.phase <= phaseLivree && montree(c, droits, menuLecture));
      if (children.length === 0) return [];
      return [{ ...entry, path: children[0]!.path, children }];
    }
    return montree(entry, droits, menuLecture) ? [entry] : [];
  });
}

/**
 * Key of the active entry (or sub-entry) for the current path: the most specific match wins. A single-segment
 * `activeOn` pattern ("/notes") matches the end of the path (`/sessions/:id/epreuves/:id/notes`) and beats a
 * prefix ("/sessions").
 */
export function activeKey(menu: readonly MenuEntry[], path: string): string | undefined {
  let best: { key: string; score: number } | undefined;
  // A child that shares its parent's address wins (depth bonus): "Notes de TD", not "Évaluations".
  const visit = (entry: MenuEntry, profondeur: number) => {
    for (const p of [entry.path, ...(entry.activeOn ?? [])]) {
      let score = -1;
      if (p === '/') score = path === '/' ? 1 : -1;
      else if (path === p || path.startsWith(`${p}/`)) score = p.length;
      if (p.split('/').length === 2 && path.endsWith(p) && path !== p) score = Math.max(score, 1000 + p.length);
      if (score >= 0) score += profondeur / 10;
      if (score > (best?.score ?? -1)) best = { key: entry.key, score };
    }
    entry.children?.forEach((child) => visit(child, profondeur + 1));
  };
  menu.forEach((entry) => visit(entry, 0));
  return best?.key;
}

/** Group of the side menu: an optional heading (translation key) and its entries, in the order of the menu. */
export type SectionMenu = { titre?: string; entrees: MenuEntry[] };

/**
 * Groups the visible entries under their headings: consecutive top-level entries of the same `section` share one
 * heading ("Scolarité", "Examens"); a top-level entry with children and no section becomes a heading of its own
 * ("Paramétrage") with its children as entries; the others ("Tableau de bord") have no heading.
 */
export function sectionsMenu(menu: readonly MenuEntry[]): SectionMenu[] {
  const sections: SectionMenu[] = [];
  for (const entry of menu) {
    if (entry.children && !entry.section) {
      sections.push({ titre: `menu.${entry.key}`, entrees: [...entry.children] });
      continue;
    }
    const titre = entry.section ? `menu.sections.${entry.section}` : undefined;
    const derniere = sections.at(-1);
    if (derniere && derniere.titre === titre && titre !== undefined) derniere.entrees.push(entry);
    else sections.push({ titre, entrees: [entry] });
  }
  return sections;
}
