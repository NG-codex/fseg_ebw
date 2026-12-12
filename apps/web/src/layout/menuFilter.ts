import { hasAnyRight, type Droits } from '../droits/droits';
import { MENU, type MenuEntry } from './menu';

/** Entries visible for the given rights and delivered phase (`phaseLivree` of `GET /moi`). */
export function visibleMenu(
  droits: Droits | undefined,
  phaseLivree: number,
  menu: readonly MenuEntry[] = MENU,
): MenuEntry[] {
  return menu.flatMap((entry): MenuEntry[] => {
    if (entry.phase > phaseLivree) return [];
    if (entry.children) {
      const children = entry.children.filter((c) => c.phase <= phaseLivree && hasAnyRight(droits, c.fonctions));
      if (children.length === 0) return [];
      return [{ ...entry, path: children[0]!.path, children }];
    }
    if (entry.fonctions.length > 0 && !hasAnyRight(droits, entry.fonctions)) return [];
    return [entry];
  });
}

/**
 * Key of the active entry (or sub-entry) for the current path: the most specific match wins. A single-segment
 * `activeOn` pattern ("/notes") matches the end of the path (`/sessions/:id/epreuves/:id/notes`) and beats a
 * prefix ("/sessions").
 */
export function activeKey(menu: readonly MenuEntry[], path: string): string | undefined {
  let best: { key: string; score: number } | undefined;
  const visit = (entry: MenuEntry) => {
    for (const p of [entry.path, ...(entry.activeOn ?? [])]) {
      let score = -1;
      if (p === '/') score = path === '/' ? 1 : -1;
      else if (path === p || path.startsWith(`${p}/`)) score = p.length;
      if (p.split('/').length === 2 && path.endsWith(p) && path !== p) score = Math.max(score, 1000 + p.length);
      if (score > (best?.score ?? -1)) best = { key: entry.key, score };
    }
    entry.children?.forEach(visit);
  };
  menu.forEach(visit);
  return best?.key;
}
