// Outils de forme partagés par le calcul, les résultats et le PV des notes : aucune règle de calcul ici (les valeurs
// viennent du moteur) ; seulement la mise en forme des décimaux, des noms et des pourcentages d'affichage.
import { Decimal } from '@fseg/calcul';
import type { Prisma } from '../generated/prisma/client.js';

type Decimalisable = Prisma.Decimal | Decimal | string | number;

// Note ou moyenne sur 20, à deux décimales (« 11.50 ») ; null si absente.
export function note(v: Decimalisable | null | undefined): string | null {
  return v == null ? null : new Decimal(v.toString()).toFixed(2);
}

// Crédits ou autre décimal, sous sa forme la plus courte (« 6 », « 4.5 ») ; null si absent.
export function nombre(v: Decimalisable | null | undefined): string | null {
  return v == null ? null : new Decimal(v.toString()).toString();
}

// Pourcentage d'affichage (taux de réussite), à deux décimales ; null sans effectif.
export function pourcentage(n: number, total: number): string | null {
  if (total === 0) return null;
  return new Decimal(n).times(100).div(total).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

export function nomComplet(e: { noms: string; prenoms: string }): string {
  return `${e.noms} ${e.prenoms}`.trim();
}

// Sortie du moteur rangée en JSON : les Decimal deviennent des chaînes exactes.
export function versJson(valeur: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(valeur)) as Prisma.InputJsonValue;
}
