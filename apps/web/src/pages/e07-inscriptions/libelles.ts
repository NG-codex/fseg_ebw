import type { Paiement } from '@fseg/contrats';
import type { TFunction } from 'i18next';

/*
 * Display helpers shared by the inscription screens (É-07, É-08, É-25). Names and matricules are data: never
 * translated (invariant 15).
 */

type Nom = { noms: string; prenoms: string };

/** "ABENA Jean". */
export function nomComplet(e: Nom): string {
  return `${e.noms} ${e.prenoms}`.trim();
}

/** "25EM0098A — ABENA Jean": search option, and the field once a student is chosen. */
export function libelleEtudiant(e: Nom & { matricule: string }): string {
  return `${e.matricule} — ${nomComplet(e)}`;
}

/** "ATANGANA M." (narrow list columns, mockup V23). */
export function nomAbrege(e: Nom): string {
  const initiale = e.prenoms.trim().charAt(0);
  return initiale ? `${e.noms} ${initiale}.` : e.noms;
}

/** ISO date (YYYY-MM-DD) of a local day. */
export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** State shown for a receipt: valid, cancellation requested (still counts), cancelled (invariant 1). */
export type EtatPaiement = 'VALIDE' | 'ANNULATION_DEMANDEE' | 'ANNULE';

export function etatPaiement(p: Pick<Paiement, 'statut' | 'annulationEnAttente'>): EtatPaiement {
  if (p.statut === 'ANNULE') return 'ANNULE';
  return p.annulationEnAttente ? 'ANNULATION_DEMANDEE' : 'VALIDE';
}

/** "1re tranche (semestre 1)", "3e tranche", "Frais médicaux": what a payment pays (É-07, receipts table). */
export function libelleTranche(t: TFunction, p: Pick<Paiement, 'nature' | 'tranche'>): string {
  if (p.nature === 'FRAIS_MEDICAUX') return t('e07.recus.fraisMedicaux');
  const tranche = t('e07.tranche.libelle', { count: p.tranche, ordinal: true });
  return p.tranche <= 2 ? t('e07.recus.trancheSemestre', { tranche, semestre: p.tranche }) : tranche;
}
