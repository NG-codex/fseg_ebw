import { PARAMETRES_PROVISOIRES, type JeuReglesVue } from '@fseg/contrats';

/** Versions from the most recent. */
export function versionsTriees(jeux: JeuReglesVue[]): JeuReglesVue[] {
  return [...jeux].sort((a, b) => b.numero - a.numero);
}

/**
 * Version shown by É-04: the one named in the address, otherwise the draft or pending version, otherwise the version in
 * force (frozen or not), otherwise the most recent.
 */
export function versionAffichee(jeux: JeuReglesVue[], id: string | null): JeuReglesVue | undefined {
  const triees = versionsTriees(jeux);
  return (
    triees.find((j) => j.id === id) ??
    triees.find((j) => j.statut === 'BROUILLON' || j.statut === 'EN_ATTENTE') ??
    triees.find((j) => j.statut === 'EN_VIGUEUR' || j.statut === 'FIGEE') ??
    triees[0]
  );
}

/** PROVISOIRE parameters and their question, by dotted path: `{ "absenceExamen": "Q4-bis" }`. */
export const A_CONFIRMER: Record<string, string> = Object.fromEntries(
  PARAMETRES_PROVISOIRES.map((p) => [p.chemin, p.question]),
);

/** Questions still open for the given parameters (`aConfirmer` keys starting with one of them), e.g. ["Q4-bis"]. */
export function questionsOuvertes(aConfirmer: Record<string, string>, cles: string[]): string[] {
  return [
    ...new Set(
      Object.entries(aConfirmer)
        .filter(([cle]) => cles.some((c) => cle === c || cle.startsWith(`${c}.`)))
        .map(([, q]) => q),
    ),
  ];
}
