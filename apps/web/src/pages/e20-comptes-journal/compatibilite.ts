import type { HabilitationsVue } from '@fseg/contrats';

/**
 * Compatibility of the profiles held by one account (RG-50), computed from `GET /habilitations` only: no profile
 * code is written here (invariant 11). A line of the form is a profile or a composite profile; a composite stands
 * for the member profiles ticked on its line (`choix`, DA-64), or all of them when no choice is given. The server
 * checks again (409 `PROFILS_INCOMPATIBLES`, `REGLE_METIER` derogation) and puts the profiles of an incompatible
 * cumul on hold until the Dean validates them (`cumulsAValider`).
 */
export type Cumul = { profil: string; autre: string };

/** Member profiles ticked on each composite line, by code of the line (lines of a simple profile are ignored). */
export type Choix = Readonly<Record<string, readonly string[]>>;

export type EtatProfil = {
  /** Incompatible pairs between this line and the other ticked lines (or inside a composite). */
  incompatibleAvec: Cumul[];
  /** STRICTE mode and an incompatible pair: the box is disabled (refused by the server). */
  bloque: boolean;
  /** Conditional cumuls between this line and the other ticked lines, with their condition. */
  conditions: (Cumul & { condition: string })[];
};

/**
 * Profiles a line stands for: the members of a composite profile (those ticked on its line when `choix` names it),
 * otherwise the profile itself.
 */
export function membres(h: HabilitationsVue, code: string, choix: Choix = {}): string[] {
  const compose = h.profilsComposes.find((c) => c.code === code);
  if (!compose) return [code];
  const coches = choix[code];
  return coches ? compose.profils.filter((m) => coches.includes(m)) : compose.profils;
}

/** The pair waits for the validation of the Dean in the current mode (separation.approbation_rf, DA-64). */
export const aValiderParDoyen = (h: HabilitationsVue, c: Cumul) =>
  h.cumulsAValider.some(([a, b]) => (a === c.profil && b === c.autre) || (a === c.autre && b === c.profil));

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
export function incompatiblesInternes(h: HabilitationsVue, code: string, choix: Choix = {}): Cumul[] {
  const propres = membres(h, code, choix);
  if (propres.length < 2) return [];
  return incompatibles(h, propres, new Set(propres)).filter((c) => c.profil < c.autre);
}

/** State of one line against the other ticked lines (`selection` = codes of the ticked lines). */
export function etatProfil(
  h: HabilitationsVue,
  code: string,
  selection: readonly string[],
  choix: Choix = {},
): EtatProfil {
  const propres = membres(h, code, choix);
  const autres = new Set(
    selection.filter((c) => c !== code).flatMap((c) => membres(h, c, choix).filter((m) => !propres.includes(m))),
  );
  const incompatibleAvec = [...incompatibles(h, propres, autres), ...incompatiblesInternes(h, code, choix)];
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
export function derogationRequise(
  h: HabilitationsVue,
  lignes: readonly LigneEnvoi[],
  index: number,
  choix: Choix = {},
): boolean {
  const ligne = lignes[index];
  if (!ligne?.coche || !ligne.envoye) return false;
  const propres = membres(h, ligne.code, choix);
  const autres = new Set(
    lignes
      .filter((l, j) => j !== index && l.coche && (!l.envoye || j < index))
      .flatMap((l) => membres(h, l.code, choix).filter((m) => !propres.includes(m))),
  );
  return conditionnels(h, propres, autres).length > 0;
}

/**
 * Incompatible pairs the form is about to create (EQUIPE_REDUITE mode): both profiles ticked (a profile held and
 * kept counts), at least one of them on a line sent. Each pair once, `doyen` when it waits for the Dean (DA-64).
 * The form warns before saving; saving stays allowed.
 */
export function cumulsIncompatibles(
  h: HabilitationsVue,
  lignes: readonly LigneEnvoi[],
  choix: Choix = {},
): (Cumul & { doyen: boolean })[] {
  const coches = lignes.filter((l) => l.coche);
  const tenus = new Set(coches.flatMap((l) => membres(h, l.code, choix)));
  const envoyes = new Set(coches.filter((l) => l.envoye).flatMap((l) => membres(h, l.code, choix)));
  return h.incompatibilites
    .filter(([a, b]) => tenus.has(a) && tenus.has(b) && (envoyes.has(a) || envoyes.has(b)))
    .map(([profil, autre]) => ({ profil, autre, doyen: aValiderParDoyen(h, { profil, autre }) }));
}
