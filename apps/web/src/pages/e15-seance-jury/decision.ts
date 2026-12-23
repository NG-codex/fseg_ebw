import { DecisionCollectiveSchema, type DecisionCollective, type PorteeDecision, type Session } from '@fseg/contrats';

/**
 * A session is open to the jury when its state allows the decisions (PV_PROVISOIRE, DELIBEREE): it only gets there
 * through the provisional report, which the server grants to the sessions of `deliberation.sessions` (RG-10).
 */
export const estDeliberable = (s: Pick<Session, 'actionsPermises'>) => s.actionsPermises.includes('SAISIR_DECISIONS');

/**
 * Scopes offered to the jury (RG-13). SEMESTRE is left out: the engine expects « S1 » or « S2 » as its reference and
 * the route a UUID, so such a decision would never apply. Annual credits are the record of the year: semester-2
 * sessions only (the engine ignores them elsewhere).
 */
export function porteesProposees(session: Pick<Session, 'semestre'>): PorteeDecision[] {
  return session.semestre === 2
    ? ['NOTE_EXAMEN', 'MATIERE', 'UE', 'CREDITS_ANNUELS']
    : ['NOTE_EXAMEN', 'MATIERE', 'UE'];
}

export const surCredits = (portee: PorteeDecision) => portee === 'CREDITS_ANNUELS';
export const surUe = (portee: PorteeDecision) => portee === 'UE';

/** Fields of the form, kept as typed (strings); the shared schema reads them. */
export type ChampsDecision = {
  portee: PorteeDecision;
  /** Matière (exam mark, matière) or UE aimed at; null if none is chosen. */
  referenceId: string | null;
  inferieure: string;
  superieure: string;
  attribution: string;
  dateJury: string;
  motif: string;
};

export type ChampErreur = 'portee' | 'referenceId' | 'inferieure' | 'superieure' | 'attribution' | 'dateJury' | 'motif';

const texte = (v: string) => (v.trim() === '' ? undefined : v.trim());
// Whole credits as numbers; anything else is left as typed, for the schema to refuse it.
const entier = (v: string) => {
  const t = v.trim();
  if (t === '') return undefined;
  return /^\d+$/.test(t) ? Number(t) : t;
};

/**
 * Body of `POST /sessions/{id}/decisions` from the form: bounds and attribution go to the mark or credit fields of
 * the scope. Annual credits aim at the whole session (the engine ignores the reference): the session is sent.
 */
export function corpsDecision(c: ChampsDecision, sessionId: string): Record<string, unknown> {
  const credits = surCredits(c.portee);
  return {
    portee: c.portee,
    referenceId: credits ? sessionId : (c.referenceId ?? undefined),
    ...(credits
      ? {
          creditsInferieur: entier(c.inferieure),
          creditsSuperieur: entier(c.superieure),
          creditsAttribues: entier(c.attribution),
        }
      : {
          borneInferieure: texte(c.inferieure),
          borneSuperieure: texte(c.superieure),
          noteAttribuee: texte(c.attribution),
        }),
    dateJury: texte(c.dateJury),
    motif: c.motif,
  };
}

const CHAMPS: Record<string, ChampErreur> = {
  portee: 'portee',
  referenceId: 'referenceId',
  borneInferieure: 'inferieure',
  creditsInferieur: 'inferieure',
  borneSuperieure: 'superieure',
  creditsSuperieur: 'superieure',
  noteAttribuee: 'attribution',
  creditsAttribues: 'attribution',
  dateJury: 'dateJury',
  motif: 'motif',
};

/** Key shown when the schema answers with its own wording (type of a field), by field of the form. */
const PAR_DEFAUT: Record<ChampErreur, string> = {
  portee: 'e15.erreurs.portee',
  referenceId: 'e15.erreurs.reference',
  inferieure: 'e15.erreurs.valeur',
  superieure: 'e15.erreurs.valeur',
  attribution: 'e15.erreurs.valeur',
  dateJury: 'e15.erreurs.date',
  motif: 'erreurs.motif.tropCourt',
};

export type Validation =
  | { ok: true; decision: Omit<DecisionCollective, 'version'> }
  | { ok: false; erreurs: Partial<Record<ChampErreur, string>> };

/**
 * Checks the form with the shared schema (`DecisionCollectiveSchema`, also applied by the server): one translation
 * key per field in error, the first one found.
 */
export function validerDecision(c: ChampsDecision, sessionId: string): Validation {
  const r = DecisionCollectiveSchema.safeParse(corpsDecision(c, sessionId));
  if (r.success) return { ok: true, decision: r.data };
  const erreurs: Partial<Record<ChampErreur, string>> = {};
  for (const issue of r.error.issues) {
    const champ = CHAMPS[String(issue.path[0])];
    if (!champ || erreurs[champ]) continue;
    erreurs[champ] = issue.message.startsWith('erreurs.') ? issue.message : PAR_DEFAUT[champ];
  }
  return { ok: false, erreurs };
}

/** Non-blocking warning of É-15: the attribution is lower than the lower bound. */
export function attributionSousBorne(c: Pick<ChampsDecision, 'inferieure' | 'attribution'>): boolean {
  const lire = (v: string) => (v.trim() === '' ? Number.NaN : Number(v.trim().replace(',', '.')));
  const [inf, val] = [lire(c.inferieure), lire(c.attribution)];
  return !Number.isNaN(inf) && !Number.isNaN(val) && val < inf;
}
