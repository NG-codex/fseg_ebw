import type { EtatSession } from '@fseg/contrats';
import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useEpreuves, useSessionExamen } from '../../api/evaluations';
import { useMaquette } from '../../api/referentiel';
import { useContextSelection } from '../../components/useContextSelection';

/** Session states allowing each action (regles-de-gestion.md § 5, « États de session »). */
export const ETATS_PERMIS = {
  /** Copy headers: OUVERTE, SAISIE. */
  enTetes: ['OUVERTE', 'SAISIE'],
  /** Exam marks: SAISIE (OUVERTE switches to SAISIE automatically at the first mark). */
  notes: ['OUVERTE', 'SAISIE'],
  /** Double check (RG-31): SAISIE, CONTROLEE. */
  pointage: ['SAISIE', 'CONTROLEE'],
  /** Mark épreuves checked: SAISIE. */
  controle: ['SAISIE'],
  /** Send a checked épreuve back to entry: before the anonymity is lifted. */
  renvoi: ['SAISIE', 'CONTROLEE'],
  /** Lift anonymity: CONTROLEE. */
  levee: ['CONTROLEE'],
  /** Lift the anonymity of one checked épreuve (`POST /epreuves/{id}/lever-anonymat`): SAISIE, CONTROLEE. */
  leveeEpreuve: ['SAISIE', 'CONTROLEE'],
} as const satisfies Record<string, readonly EtatSession[]>;

/** True if the session state allows the action. */
export function etatPermis(etat: EtatSession | undefined, permis: readonly EtatSession[]) {
  return !!etat && permis.includes(etat);
}

/**
 * Épreuve of the screen: given by the address (`/sessions/:sessionId/epreuves/:epreuveId/…`, direct link from the
 * session follow-up) or by the context selector (matière and session, `/evaluations/…`). An épreuve carries the code
 * of its matière, not its id: the matière chosen in the selector is matched by its code (maquette of the formation).
 */
export function useEpreuveCourante() {
  const params = useParams<{ sessionId?: string; epreuveId?: string }>();
  const { selection } = useContextSelection();
  const lienDirect = !!params.epreuveId;
  const sessionId = params.sessionId ?? selection.session;
  const epreuves = useEpreuves(sessionId);
  const session = useSessionExamen(sessionId);
  const { data: maquette } = useMaquette(lienDirect ? undefined : selection.formation);
  const codeMatiere = useMemo(
    () => maquette?.ues.flatMap((u) => u.matieres).find((m) => m.id === selection.matiere)?.code ?? null,
    [maquette, selection.matiere],
  );
  const liste = useMemo(() => epreuves.data ?? [], [epreuves.data]);
  const epreuve = lienDirect
    ? liste.find((e) => e.id === params.epreuveId)
    : codeMatiere
      ? liste.find((e) => e.codeMatiere === codeMatiere)
      : undefined;
  return {
    lienDirect,
    sessionId,
    session: session.data,
    epreuves: liste,
    epreuve,
    /** Code of the matière of each id of the maquette (status of the matières in the selector). */
    codeDe: (matiereId: string) =>
      maquette?.ues.flatMap((u) => u.matieres).find((m) => m.id === matiereId)?.code ?? null,
    /** The selector is not complete yet (matière and session). */
    attenteSelection: !lienDirect && (!selection.matiere || !sessionId),
    loading: epreuves.isLoading || session.isLoading,
    error: epreuves.error ?? session.error,
    recharger: () => Promise.all([epreuves.refetch(), session.refetch()]),
  };
}
