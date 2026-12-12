import type { HabilitationsVue } from '@fseg/contrats';

/**
 * Compatibility of the profiles held by one account (RG-50), computed from `GET /habilitations` only: no profile
 * code is written here (invariant 11). A line of the form is a profile or a composite profile; a composite stands
 * for its member profiles. The server checks again (409 `PROFILS_INCOMPATIBLES`, `REGLE_METIER` derogation).
 */
export type Cumul = { profil: string; autre: string };

export type EtatProfil = {
  /** Incompatible pairs between this line and the other ticked lines (or inside a composite). */
  incompatibleAvec: Cumul[];
  /** STRICTE mode and an incompatible pair: the box is disabled (refused by the server). */
  bloque: boolean;
  /** Conditional cumuls between this line and the other ticked lines, with their condition. */
  conditions: (Cumul & { condition: string })[];
};

/** Profiles a line stands for: the members of a composite profile, otherwise the profile itself. */
export function membres(h: HabilitationsVue, code: string): string[] {
  return h.profilsComposes.find((c) => c.code === code)?.profils ?? [code];
}

const autreDe = (paire: readonly [string, string], code: string) =>
  paire[0] === code ? paire[1] : paire[1] === code ? paire[0] : null;

function incompatibles(h: HabilitationsVue, propres: string[], autres: ReadonlySet<string>): Cumul[] {
  return propres.flatMap((m) =>
    h.incompatibilites.flatMap((p) => {
      const autre = autreDe(p, m);
      return autre && autres.has(autre) ? [{ profil: m, autre }] : [];
    }),
  );
}

function conditionnels(h: HabilitationsVue, propres: string[], autres: ReadonlySet<string>) {
  return propres.flatMap((m) =>
    h.sousCondition.flatMap((s) => {
      const autre = autreDe(s.profils, m);
      return autre && autres.has(autre) ? [{ profil: m, autre, condition: s.condition }] : [];
    }),
  );
}

/** Pairs of a composite profile that are incompatible with each other (refused in STRICTE mode). */
export function incompatiblesInternes(h: HabilitationsVue, code: string): Cumul[] {
  const propres = membres(h, code);
  if (propres.length < 2) return [];
  return incompatibles(h, propres, new Set(propres)).filter((c) => c.profil < c.autre);
}

/** State of one line against the other ticked lines (`selection` = codes of the ticked lines). */
export function etatProfil(h: HabilitationsVue, code: string, selection: readonly string[]): EtatProfil {
  const propres = membres(h, code);
  const autres = new Set(
    selection.filter((c) => c !== code).flatMap((c) => membres(h, c).filter((m) => !propres.includes(m))),
  );
  const incompatibleAvec = [...incompatibles(h, propres, autres), ...incompatiblesInternes(h, code)];
  return {
    incompatibleAvec,
    bloque: h.modeSeparation === 'STRICTE' && incompatibleAvec.length > 0,
    conditions: conditionnels(h, propres, autres),
  };
}

/** A line of the form as the server will see it: ticked, and sent (new or changed) or kept as is. */
export type LigneEnvoi = { code: string; coche: boolean; envoye: boolean };

/**
 * The server asks a derogation motif on a profile it attributes when a conditional cumul links it to a profile
 * already held: one kept as is, or one sent before it. The cumuls inside a composite profile are exempt (RG-50).
 */
export function derogationRequise(h: HabilitationsVue, lignes: readonly LigneEnvoi[], index: number): boolean {
  const ligne = lignes[index];
  if (!ligne?.coche || !ligne.envoye) return false;
  const propres = membres(h, ligne.code);
  const autres = new Set(
    lignes
      .filter((l, j) => j !== index && l.coche && (!l.envoye || j < index))
      .flatMap((l) => membres(h, l.code).filter((m) => !propres.includes(m))),
  );
  return conditionnels(h, propres, autres).length > 0;
}
