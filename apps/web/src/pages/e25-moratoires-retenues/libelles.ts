import type { Moratoire } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';

/** Reference shown for a moratorium: that of the request (RG-61), otherwise that of an older decision of the Dean. */
export const referenceMoratoire = (m: Pick<Moratoire, 'reference' | 'referenceDecision'>) =>
  m.reference ?? m.referenceDecision ?? '—';

/** Label of the session covered by a request: "Session normale, S1" or "Rattrapage, S2". */
export function useLibelleSessionMoratoire() {
  const { t } = useTranslation();
  return (s: { semestre: number; type: 'NORMALE' | 'RATTRAPAGE' }) =>
    t(`e25.sessions.${s.type}`, { semestre: s.semestre });
}

/** Label of a document of the moratorium file, in the language of the user (the French one if no English label). */
export function useLibellePiece() {
  const { i18n } = useTranslation();
  return (p: { libelle: string; libelleEn: string | null }) =>
    i18n.language.startsWith('en') && p.libelleEn ? p.libelleEn : p.libelle;
}
