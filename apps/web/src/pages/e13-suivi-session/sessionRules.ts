import {
  EtatSessionSchema,
  type ApercuPublication,
  type ApercuReouverture,
  type EtatSession,
  type Session,
} from '@fseg/contrats';

/**
 * Session life cycle as seen by the screens (regles-de-gestion.md § 5, « États de session »; invariant 5). The server
 * is authoritative: it sends the actions allowed in the current state (`actionsPermises`); these functions only
 * decide whether an action is shown enabled, or disabled with its reason.
 */

/** States in the order of the time line (É-13). */
export const ORDRE_ETATS: readonly EtatSession[] = EtatSessionSchema.options;

export const rangEtat = (etat: EtatSession) => ORDRE_ETATS.indexOf(etat);

/** Reason why an action is disabled: translation key and its parameters; null = the action is allowed. */
export type Raison = { cle: string; params?: Record<string, string> } | null;

/** States skipped by a normal session: no deliberation, CALCULEE → PUBLIEE (RG-10). */
export function etatSansObjet(type: Session['type'], etat: EtatSession) {
  return type === 'NORMALE' && (etat === 'PV_PROVISOIRE' || etat === 'DELIBEREE');
}

export type EtapeFrise = {
  etat: EtatSession;
  statut: 'fait' | 'courant' | 'aVenir' | 'sansObjet';
  /** Last time the state was reached, and by whom (null when not reached). */
  date: string | null;
  par: string | null;
};

/**
 * Steps of the time line: past states with date and author, current state highlighted, states to come. Without a
 * session (screen preview), every state is to come.
 */
export function etapesFrise(session: Pick<Session, 'type' | 'etat' | 'frise'> | undefined): EtapeFrise[] {
  const courant = session ? rangEtat(session.etat) : -1;
  return ORDRE_ETATS.map((etat, rang) => {
    const passage = session?.frise.find((f) => f.etat === etat);
    const date = passage?.date ?? null;
    const par = passage?.par ?? null;
    if (session && etatSansObjet(session.type, etat)) return { etat, statut: 'sansObjet', date: null, par: null };
    if (rang < courant) return { etat, statut: 'fait', date, par };
    if (rang === courant) return { etat, statut: 'courant', date, par };
    return { etat, statut: 'aVenir', date: null, par: null };
  });
}

/** Action of the state table allowed now (the server checks again). */
export const permise = (session: Pick<Session, 'actionsPermises'> | undefined, action: string) =>
  !!session?.actionsPermises.includes(action);

/** Calculation (F-27 E): ANONYMAT_LEVE, or CALCULEE for a new calculation that replaces the previous one. */
export function raisonCalcul(session: Pick<Session, 'etat' | 'actionsPermises'> | undefined): Raison {
  if (permise(session, 'CALCULER')) return null;
  if (!session || rangEtat(session.etat) < rangEtat('ANONYMAT_LEVE')) return { cle: 'e13.raisons.calculAvantLevee' };
  return { cle: 'e13.raisons.calculApres', params: { actuel: session.etat } };
}

/** Resit creation (F-32 V): from the published normal session (design file § 7.2), if students are admitted. */
export function raisonRattrapage(
  session: Pick<Session, 'etat' | 'actionsPermises'> | undefined,
  etudiantsAdmis: number | undefined,
): Raison {
  if (!permise(session, 'CREER_RATTRAPAGE')) return { cle: 'e13.raisons.rattrapageApresPublication' };
  if (etudiantsAdmis === 0) return { cle: 'e13.raisons.aucunAdmis' };
  return null;
}

/** Session state required by an action, and the current state, when the state table does not allow it now. */
function etatRequis(session: Pick<Session, 'etat'>, requis: EtatSession): Raison {
  return { cle: 'e13.raisons.etatRequis', params: { requis, actuel: session.etat } };
}

/**
 * States where a session can be published, asked for publication or refused: CALCULEE (normal session, RG-10),
 * DELIBEREE only (resit: never before the provisional report and the deliberation of the jury). The server sends the
 * actions of the session's own cycle in `actionsPermises`.
 */
function raisonEtatPublication(
  session: Pick<Session, 'type' | 'etat' | 'actionsPermises'> | undefined,
  action: 'PUBLIER' | 'DEMANDER_PUBLICATION' = 'PUBLIER',
): Raison {
  if (permise(session, action)) return null;
  if (!session) return { cle: 'e13.raisons.aVenir' };
  return etatRequis(session, session.type === 'NORMALE' ? 'CALCULEE' : 'DELIBEREE');
}

/**
 * Request for publication (F-40 E, W-07 step 6): in the publication states (a normal session once calculated, RG-10,
 * a resit once deliberated), when no request is pending yet. The server checks both again.
 */
export function raisonDemandePublication(
  session: Pick<Session, 'type' | 'etat' | 'actionsPermises'> | undefined,
  apercu: Pick<ApercuPublication, 'demande'> | undefined,
): Raison {
  const etat = raisonEtatPublication(session, 'DEMANDER_PUBLICATION');
  if (etat) return etat;
  if (apercu?.demande) return { cle: 'e13.raisons.demandeEnAttente', params: { date: apercu.demande.demandeLe } };
  return null;
}

/**
 * Publication and refusal (F-40 V, W-07 step 7): in the publication states, on a pending request only (the server
 * answers 409 otherwise). Until the preview is read, the request is unknown: the action stays disabled.
 */
export function raisonPublication(
  session: Pick<Session, 'type' | 'etat' | 'actionsPermises'> | undefined,
  apercu: Pick<ApercuPublication, 'demande'> | undefined,
): Raison {
  const etat = raisonEtatPublication(session);
  if (etat) return etat;
  if (!apercu?.demande) return { cle: 'e13.raisons.demandeAbsente' };
  return null;
}

/** Locking (F-36 V, RG-26): a published session. The deadline for requests is not checked yet (no date on the session). */
export function raisonVerrouillage(session: Pick<Session, 'etat' | 'actionsPermises'> | undefined): Raison {
  if (permise(session, 'VERROUILLER')) return null;
  if (!session) return { cle: 'e13.raisons.aVenir' };
  return etatRequis(session, 'PUBLIEE');
}

type SessionReouverture = Pick<Session, 'etat' | 'annee' | 'actionsPermises'>;

/** Locked session of an open year: the states and the year where a reopening can be asked for, accepted or refused. */
function raisonEtatReouverture(session: SessionReouverture | undefined, apercu: ApercuLu): Raison {
  if (!session) return { cle: 'e13.raisons.aVenir' };
  if (session.etat !== 'VERROUILLEE') return etatRequis(session, 'VERROUILLEE');
  if (apercu?.anneeCloturee) return { cle: 'e13.raisons.anneeCloturee', params: { annee: session.annee } };
  return null;
}

type ApercuLu = Pick<ApercuReouverture, 'demande' | 'anneeCloturee'> | undefined;

/** State a reopened session goes back to (server preview; until read, the default cycle: RG-10). */
export function etatApresReouverture(
  session: Pick<Session, 'type'> | undefined,
  apercu: Pick<ApercuReouverture, 'vers'> | undefined,
): EtatSession {
  return apercu?.vers ?? (session?.type === 'NORMALE' ? 'CALCULEE' : 'DELIBEREE');
}

/**
 * Request for reopening (F-78 E, RG-14): a locked session of an open year (8.5-a), when no request is pending yet.
 * The server checks all of it again.
 */
export function raisonDemandeReouverture(session: SessionReouverture | undefined, apercu: ApercuLu): Raison {
  const etat = raisonEtatReouverture(session, apercu);
  if (etat) return etat;
  if (!permise(session, 'DEMANDER_REOUVERTURE')) return etatRequis(session!, 'VERROUILLEE');
  if (apercu?.demande) return { cle: 'e13.raisons.reouvertureEnAttente', params: { date: apercu.demande.demandeLe } };
  return null;
}

/**
 * Reopening (F-78 V): the dean accepts the pending request (never his own, checked by the server); the session goes
 * back to DELIBEREE (resit) or CALCULEE (normal session) and its acquired courses and units are cancelled. Disabled
 * in a closed year, or while the preview is read.
 */
export function raisonReouverture(session: SessionReouverture | undefined, apercu: ApercuLu): Raison {
  const etat = raisonEtatReouverture(session, apercu);
  if (etat) return etat;
  if (!permise(session, 'ROUVRIR')) return etatRequis(session!, 'VERROUILLEE');
  if (!apercu?.demande) return { cle: 'e13.raisons.reouvertureAbsente' };
  return null;
}

/** Refusal of the pending reopening request (F-78 V): a locked session with a pending request, even in a closed year. */
export function raisonRefusReouverture(session: SessionReouverture | undefined, apercu: ApercuLu): Raison {
  if (!session) return { cle: 'e13.raisons.aVenir' };
  if (session.etat !== 'VERROUILLEE') return etatRequis(session, 'VERROUILLEE');
  if (!apercu?.demande) return { cle: 'e13.raisons.reouvertureAbsente' };
  return null;
}
