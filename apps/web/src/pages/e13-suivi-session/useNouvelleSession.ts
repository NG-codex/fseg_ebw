import type { ModeCalcul, Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useCreerRattrapage, useCreerSession } from '../../api/sessions';

export type TypeSession = Session['type'];

/**
 * Creation of a session (É-13, list): a normal session is created for a semester (`POST /sessions`, F-76 E); a resit
 * is created from the published normal session of the same semester (`POST /sessions/{id}/rattrapage`, F-32 V).
 */
export function useNouvelleSession(anneeId: string | undefined, sessions: Session[]) {
  const { t } = useTranslation();
  const normale = useCreerSession();
  const rattrapage = useCreerRattrapage();

  /** Field error before sending, or null. */
  const erreur = (type: TypeSession, semestre: number): string | null => {
    if (sessions.some((s) => s.type === type && s.semestre === semestre)) return t('e13.nouvelleSession.existeDeja');
    if (type === 'NORMALE') return null;
    const sn = sessions.find((s) => s.type === 'NORMALE' && s.semestre === semestre);
    if (!sn) return t('e13.nouvelleSession.normaleManquante', { n: semestre });
    if (sn.etat !== 'PUBLIEE' && sn.etat !== 'VERROUILLEE')
      return t('e13.nouvelleSession.normaleNonPubliee', { n: semestre, etat: t(`etatsSession.${sn.etat}`) });
    return null;
  };

  /** Sends the creation; resolves with the created session. */
  const creer = async (type: TypeSession, semestre: 1 | 2, modeCalcul: ModeCalcul = 'PONDERE'): Promise<Session> => {
    if (type === 'NORMALE') return normale.mutateAsync({ anneeId: anneeId!, semestre, type: 'NORMALE', modeCalcul });
    const sn = sessions.find((s) => s.type === 'NORMALE' && s.semestre === semestre)!;
    return rattrapage.mutateAsync(sn);
  };

  return {
    erreur,
    creer,
    pending: normale.isPending || rattrapage.isPending,
    error: normale.error ?? rattrapage.error,
    reset: () => {
      normale.reset();
      rattrapage.reset();
    },
  };
}
