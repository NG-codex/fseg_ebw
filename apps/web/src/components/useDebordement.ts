import { useLayoutEffect, useState, type RefObject } from 'react';

/** True when a child of the element is wider than the element (a table wider than its card). */
function deborde(element: HTMLElement) {
  return Array.from(element.children).some((enfant) => enfant.scrollWidth > element.clientWidth + 1);
}

/**
 * Follows whether the content of an element is wider than the element: measured at once, then again whenever the
 * element or its content is resized or replaced (window resized, menu folded, rows loaded).
 */
export function useDebordement(ref: RefObject<HTMLElement | null>) {
  const [valeur, setValeur] = useState(false);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const mesurer = () => setValeur(deborde(element));
    mesurer();
    const taille = new ResizeObserver(mesurer);
    const suivre = () => {
      taille.disconnect();
      taille.observe(element);
      Array.from(element.children).forEach((enfant) => taille.observe(enfant));
      mesurer();
    };
    suivre();
    const contenu = new MutationObserver(suivre);
    contenu.observe(element, { childList: true });
    return () => {
      taille.disconnect();
      contenu.disconnect();
    };
  }, [ref]);
  return valeur;
}
