import type { Paiement, SituationFinanciere } from '@fseg/contrats';
import { etatPaiement } from './libelles';

type NaturePaiement = Paiement['nature'];

/**
 * Preview shown in the receipt form before saving (mockup V21): tranche credited, new total and effect of the receipt.
 * It only reads the thresholds and totals sent by the server; the server recomputes everything when saving (RG-08,
 * RG-09, RG-42), so this preview never decides anything.
 */
export type EffetRecu =
  | { cle: 'autorise'; semestre: number }
  | { cle: 'fraisManquants'; semestre: number }
  | { cle: 'nonAutorise'; reste: number }
  | { cle: 'fraisMedicaux' }
  | { cle: 'arriereSolde'; annee: string }
  | { cle: 'arriereReste'; annee: string; reste: number };

export type ApercuRecu = {
  /** Tranche proposed: last valid tranche of the year + 1 (É-07, receipt form). */
  tranche: number;
  /** University fees already paid on the credited year. */
  dejaPaye: number;
  /** University fees paid on the credited year once the receipt is saved. */
  nouveauTotal: number;
  /** Annual university fees of the credited year. */
  droits: number;
  effet: EffetRecu;
  /** The effect is favourable (green) or still leaves something to pay (orange). */
  favorable: boolean;
};

/** Year a receipt can be credited to: the inscription viewed, or an earlier one with arrears (RG-42). */
export type AnneeImputation = {
  inscriptionId: string;
  annee: string;
  droits: number;
  paye: number;
  paiements: Paiement[];
  /** Amounts the server accepts for the next receipt (RG-08); empty: settled, or a wrong receipt to cancel first. */
  montantsRecu: number[];
};

const paiementsDe = (situation: SituationFinanciere, inscriptionId: string) =>
  situation.paiements.filter((p) => p.inscriptionId === inscriptionId);

/** Year of the inscription viewed. */
export function anneeCourante(situation: SituationFinanciere): AnneeImputation {
  return {
    inscriptionId: situation.inscriptionId,
    annee: situation.annee,
    droits: situation.droits.total,
    paye: situation.droits.paye,
    paiements: paiementsDe(situation, situation.inscriptionId),
    montantsRecu: situation.droits.montantsRecu,
  };
}

/** Years offered in "Année d'imputation": the inscription itself, then earlier ones, while they still owe fees. */
export function anneesImputation(situation: SituationFinanciere): AnneeImputation[] {
  const arrieres = situation.historique
    .filter((a) => a.inscriptionId !== situation.inscriptionId && a.annee < situation.annee && a.solde > 0)
    .map((a) => ({
      inscriptionId: a.inscriptionId,
      annee: a.annee,
      droits: a.droitsDus,
      paye: a.paye,
      paiements: paiementsDe(situation, a.inscriptionId),
      montantsRecu: a.montantsRecu,
    }));
  return situation.droits.solde > 0 ? [anneeCourante(situation), ...arrieres] : arrieres;
}

/** Something is still owed by receipt: fees of the year, arrears (RG-42) or medical fees (RG-52). */
export function recuAttendu(situation: SituationFinanciere): boolean {
  return anneesImputation(situation).length > 0 || situation.fraisAnnee.montantRecu !== null;
}

/** Next tranche of the university fees of a year: the first one without a receipt, cancelled receipts ignored. */
export function trancheSuivante(paiements: Paiement[]): number {
  const payees = paiements
    .filter((p) => p.nature === 'DROITS_UNIVERSITAIRES' && etatPaiement(p) !== 'ANNULE')
    .map((p) => p.tranche);
  let tranche = 1;
  while (payees.includes(tranche)) tranche++;
  return tranche;
}

const seuil = (situation: SituationFinanciere, semestre: number) =>
  (semestre === 1 ? situation.autorisations.semestre1 : situation.autorisations.semestre2).seuil;

export function apercuRecu(
  situation: SituationFinanciere,
  annee: AnneeImputation,
  nature: NaturePaiement,
  montant: number,
): ApercuRecu {
  const valeur = Number.isFinite(montant) && montant > 0 ? montant : 0;
  const droitsUniversitaires = nature === 'DROITS_UNIVERSITAIRES';
  const nouveauTotal = annee.paye + (droitsUniversitaires ? valeur : 0);
  const base = {
    tranche: droitsUniversitaires ? trancheSuivante(annee.paiements) : 1,
    dejaPaye: annee.paye,
    nouveauTotal,
    droits: annee.droits,
  };

  if (!droitsUniversitaires) return { ...base, effet: { cle: 'fraisMedicaux' }, favorable: true };

  if (annee.inscriptionId !== situation.inscriptionId) {
    const reste = annee.droits - nouveauTotal;
    return reste > 0
      ? { ...base, effet: { cle: 'arriereReste', annee: annee.annee, reste }, favorable: false }
      : { ...base, effet: { cle: 'arriereSolde', annee: annee.annee }, favorable: true };
  }

  const fraisPayes = situation.fraisAnnee.statut !== 'NON_PAYES';
  for (const semestre of [2, 1]) {
    if (nouveauTotal >= seuil(situation, semestre))
      return fraisPayes
        ? { ...base, effet: { cle: 'autorise', semestre }, favorable: true }
        : { ...base, effet: { cle: 'fraisManquants', semestre }, favorable: false };
  }
  return { ...base, effet: { cle: 'nonAutorise', reste: seuil(situation, 1) - nouveauTotal }, favorable: false };
}
