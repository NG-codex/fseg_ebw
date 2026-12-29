import { useLayoutEffect, type RefObject } from 'react';

/**
 * Right offsets of the columns kept in view on the right of a table wider than its card (`meta.figee`): the last one
 * sticks to the edge, each previous one to the left of the next. The widths come from the header cells, measured
 * again whenever the table is resized; each cell reads its offset from the `--figee-<rank>` variable of the table.
 */
export function useColonnesFigees(ref: RefObject<HTMLTableElement | null>, nombre: number): void {
  useLayoutEffect(() => {
    const table = ref.current;
    if (!table || nombre === 0) return;
    const placer = () => {
      const entetes = [...table.querySelectorAll<HTMLTableCellElement>('thead th[data-figee]')];
      let droite = 0;
      for (let i = entetes.length - 1; i >= 0; i -= 1) {
        table.style.setProperty(`--figee-${i}`, `${droite}px`);
        droite += entetes[i]!.getBoundingClientRect().width;
      }
    };
    placer();
    if (typeof ResizeObserver === 'undefined') return;
    const observateur = new ResizeObserver(placer);
    observateur.observe(table);
    return () => observateur.disconnect();
  });
}
