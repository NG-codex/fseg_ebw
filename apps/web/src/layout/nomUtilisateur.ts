import type { Moi } from '@fseg/contrats';

type Personne = Pick<Moi, 'nom' | 'prenoms'>;

/** "NDONGO" → "Ndongo", each part of a compound name included ("MBA-ONDO" → "Mba-Ondo"). */
function titleCase(text: string) {
  return text
    .toLocaleLowerCase()
    .replace(/(^|[\s'-])(\p{L})/gu, (_, sep: string, letter: string) => sep + letter.toLocaleUpperCase());
}

/** Short form of the header (mockup V03): initial of the first given name and surname, "M. Ndongo". */
export function nomCourt({ nom, prenoms }: Personne): string {
  const initiale = prenoms.trim().charAt(0).toLocaleUpperCase();
  return initiale ? `${initiale}. ${titleCase(nom.trim())}` : titleCase(nom.trim());
}

/** Two letters of the badge: given name then surname ("MN"). */
export function initiales({ nom, prenoms }: Personne): string {
  return `${prenoms.trim().charAt(0)}${nom.trim().charAt(0)}`.toLocaleUpperCase();
}
