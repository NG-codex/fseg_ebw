import type { CodeControleEffectifs, CoherenceEpreuve, EtatControleEffectifs } from '@fseg/contrats';
import type { Tone } from '../../components/StatusBadge';

/**
 * Numbers of an épreuve (RG-58), in the order of the chain: registered ≥ allowed to compose ≥ present ≥ copies, and
 * as many linked headers as copies.
 */
export const LIGNES_EFFECTIFS = ['inscrits', 'solvables', 'presents', 'copies', 'enTetes'] as const;
export type LigneEffectif = (typeof LIGNES_EFFECTIFS)[number];

/** The check that bounds each number; the registered students are the reference of the chain. */
export const CONTROLE_DE: Record<LigneEffectif, CodeControleEffectifs | null> = {
  inscrits: null,
  solvables: 'SOLVABLES_INSCRITS',
  presents: 'PRESENTS_SOLVABLES',
  copies: 'COPIES_PRESENTS',
  enTetes: 'EN_TETES_COPIES',
};

/** Tone of the badge of a check, and of the verdict of the épreuve. */
export const TONS_EFFECTIFS: Record<EtatControleEffectifs, Tone> = {
  CONFORME: 'success',
  ALERTE: 'danger',
  EN_ATTENTE: 'info',
};

/** State of one check of the épreuve, or undefined if the server did not send it. */
export const etatControle = (coherence: CoherenceEpreuve, code: CodeControleEffectifs) =>
  coherence.controles.find((c) => c.code === code);

/**
 * Verdict of an épreuve: an alert as soon as one check fails, waiting while the number of students present is
 * missing, otherwise coherent.
 */
export function bilanEffectifs(coherence: CoherenceEpreuve): { etat: EtatControleEffectifs; alertes: number } {
  const alertes = coherence.controles.filter((c) => c.etat === 'ALERTE').length;
  if (alertes > 0) return { etat: 'ALERTE', alertes };
  return { etat: coherence.controles.some((c) => c.etat === 'EN_ATTENTE') ? 'EN_ATTENTE' : 'CONFORME', alertes: 0 };
}

/** True if the examinations officer has to decide: several copies or candidates, or no candidate left. */
export const aTrancher = (coherence: CoherenceEpreuve) =>
  coherence.identification.resolution === 'ARBITRAGE' || coherence.identification.resolution === 'SANS_CANDIDAT';
