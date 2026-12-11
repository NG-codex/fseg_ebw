// Messages de l'API dans la langue de l'utilisateur (invariant 15, DA-16) : mêmes catalogues que l'interface
// (packages/contrats/src/i18n/fr.json et en.json). Le code d'erreur reste stable ; seul le message est traduit.
import { createRequire } from 'node:module';

export type Langue = 'FR' | 'EN';
type Catalogue = Record<string, unknown>;

const charger = createRequire(import.meta.url);
const CATALOGUES: Record<Langue, Catalogue> = {
  FR: charger('@fseg/contrats/i18n/fr.json') as Catalogue,
  EN: charger('@fseg/contrats/i18n/en.json') as Catalogue,
};

function chercher(catalogue: Catalogue, cle: string): string | undefined {
  const valeur = cle.split('.').reduce<unknown>((o, k) => (o as Catalogue | undefined)?.[k], catalogue);
  return typeof valeur === 'string' ? valeur : undefined;
}

export function existeCle(cle: string): boolean {
  return chercher(CATALOGUES.FR, cle) !== undefined && chercher(CATALOGUES.EN, cle) !== undefined;
}

// Texte de la clé dans la langue demandée, à défaut en français, à défaut la clé elle-même ; « {{nom}} » est
// remplacé par params.nom.
export function traduire(cle: string, langue: Langue, params: Record<string, unknown> = {}): string {
  const texte = chercher(CATALOGUES[langue], cle) ?? chercher(CATALOGUES.FR, cle) ?? cle;
  return texte.replace(/\{\{(\w+)\}\}/g, (tout, nom: string) => (nom in params ? String(params[nom]) : tout));
}

// Première langue reconnue de l'en-tête Accept-Language (« en-GB,en;q=0.9,fr;q=0.8 » → EN).
export function langueDepuisEntete(entete: string | undefined, parDefaut: Langue): Langue {
  for (const morceau of (entete ?? '').split(',')) {
    const code = morceau.trim().slice(0, 2).toLowerCase();
    if (code === 'fr') return 'FR';
    if (code === 'en') return 'EN';
  }
  return parDefaut;
}
