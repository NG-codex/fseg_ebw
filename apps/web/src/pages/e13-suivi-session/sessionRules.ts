import { EtatSessionSchema, type ApercuPublication, type EtatSession, type Session } from '@fseg/contrats';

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

/** States where a session can be published, asked for publication or refused: CALCULEE (normal), DELIBEREE (resit). */
function raisonEtatPublication(session: Pick<Session, 'type' | 'etat' | 'actionsPermises'> | undefined): Raison {
  if (permise(session, 'PUBLIER')) return null;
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
  const etat = raisonEtatPublication(session);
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

/** Reopening (F-36 V): a locked session goes back to DELIBEREE, its acquired courses and units are cancelled. */
export function raisonReouverture(session: Pick<Session, 'etat' | 'actionsPermises'> | undefined): Raison {
  if (permise(session, 'ROUVRIR')) return null;
  if (!session) return { cle: 'e13.raisons.aVenir' };
  return etatRequis(session, 'VERROUILLEE');
}
