/// <reference types="node" />
// Empreinte des entrées d'une exécution (A1, L14) : SHA-256 d'une sérialisation canonique.
// Clés d'objet triées, valeurs undefined omises, Decimal écrit sous sa forme normalisée sans exposant (« 12.50 » et
// « 12.5 » donnent la même empreinte) ; l'ordre des listes est conservé. Mêmes entrées → même empreinte.
import { createHash } from 'node:crypto';
import { Decimal } from 'decimal.js';

export function serialiserCanonique(valeur: unknown): string {
  if (Decimal.isDecimal(valeur)) return JSON.stringify((valeur as Decimal).toFixed());
  if (Array.isArray(valeur))
    return `[${valeur.map((v) => (v === undefined ? 'null' : serialiserCanonique(v))).join(',')}]`;
  if (valeur !== null && typeof valeur === 'object') {
    const objet = valeur as Record<string, unknown>;
    const champs = Object.keys(objet)
      .filter((k) => objet[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${serialiserCanonique(objet[k])}`);
    return `{${champs.join(',')}}`;
  }
  return JSON.stringify(valeur ?? null);
}

export function empreinte(valeur: unknown): string {
  return createHash('sha256').update(serialiserCanonique(valeur)).digest('hex');
}
