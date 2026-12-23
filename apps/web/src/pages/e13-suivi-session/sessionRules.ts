import { EtatSessionSchema, type EtatSession, type Session } from '@fseg/contrats';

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

/**
 * Publication (F-40 V): a normal session once calculated (no deliberation, RG-10), a resit once deliberated.
 */
export function raisonPublication(session: Pick<Session, 'type' | 'etat' | 'actionsPermises'> | undefined): Raison {
  if (permise(session, 'PUBLIER')) return null;
  if (!session) return { cle: 'e13.raisons.aVenir' };
  return {
    cle: 'e13.raisons.etatRequis',
    params: { requis: session.type === 'NORMALE' ? 'CALCULEE' : 'DELIBEREE', actuel: session.etat },
  };
}

/**
 * Provisional report and locking: declared in the state table but not yet served by the server (later increments).
 * Shown as on the mockup, disabled with this reason.
 */
export const RAISON_A_VENIR: Raison = { cle: 'e13.raisons.aVenir' };
