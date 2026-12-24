// Autorisation à composer (RG-08, RG-09, RG-24, RG-29, RG-52) : fonction pure, sans base de données.
// Autorisé au semestre s si
//   (a) la somme des paiements VALIDES de droits universitaires atteint le seuil du semestre (RG-08 : S1 ;
//       RG-09 : S2, cumul), seuils propres aux redoublants si RG-24 le prévoit ;
//   (b) et les frais de l'année sont payés (RG-52) : bordereau de préinscription (nouvel étudiant) ou frais
//       médicaux (ancien), c'est-à-dire `fraisMedicaux ≠ NON_PAYES` ;
// ou si un moratoire ACTIF, validé, non échu, couvre le semestre (RG-29).
// Les montants sont des FCFA entiers (pas des notes : `number` exact) ; aucun seuil n'est écrit ici (invariant 7).

export type StatutFraisAnnee = 'PAYES_PREINSCRIPTION' | 'PAYES' | 'NON_PAYES';
export type StatutMoratoireCalcul = 'ACTIF' | 'REGULARISE' | 'EXPIRE' | 'ANNULE' | 'REFUSE';
export type MotifNonAutorisation = 'DROITS' | 'PREINSCRIPTION' | 'FRAIS_MEDICAUX';

export interface ReglesAutorisation {
  droitsUniversitaires: { semestre1Min: number; semestre2Min: number; total: number; cumul: boolean };
  redoublement: { droits: 'IDENTIQUES' | { semestre1Min: number; semestre2Min: number } };
}

export interface EntreeAutorisation {
  semestre: 1 | 2;
  statutInscription: 'NOUVEAU' | 'REDOUBLANT' | 'PASSAGE_CONDITIONNEL';
  nouvelEtudiant: boolean; // première année à la faculté : frais payés avec la préinscription (RG-52)
  fraisMedicaux: StatutFraisAnnee;
  paiements: { nature: 'DROITS_UNIVERSITAIRES' | 'FRAIS_MEDICAUX'; montant: number; statut: 'VALIDE' | 'ANNULE' }[];
  moratoires: { id: string; semestres: number[]; statut: StatutMoratoireCalcul; valide: boolean; echeance: Date }[];
  dateReference: Date; // date du calcul : un moratoire échu à cette date est sans effet
}

export interface ResultatAutorisation {
  autorise: boolean;
  totalDroits: number;
  seuil: number;
  resteAPayer: number;
  // Conditions non remplies, même si un moratoire autorise à composer (la liste des non autorisés en donne le motif).
  motifs: MotifNonAutorisation[];
  parMoratoire: string | null; // moratoire qui autorise, s'il y en a un
}

function seuilDuSemestre(e: EntreeAutorisation, r: ReglesAutorisation): number {
  const propres = r.redoublement.droits;
  const seuils = e.statutInscription !== 'NOUVEAU' && propres !== 'IDENTIQUES' ? propres : r.droitsUniversitaires;
  return e.semestre === 1 ? seuils.semestre1Min : seuils.semestre2Min;
}

export function autorisationComposer(e: EntreeAutorisation, r: ReglesAutorisation): ResultatAutorisation {
  const totalDroits = e.paiements
    .filter((p) => p.statut === 'VALIDE' && p.nature === 'DROITS_UNIVERSITAIRES')
    .reduce((s, p) => s + p.montant, 0);
  const seuil = seuilDuSemestre(e, r);
  const motifs: MotifNonAutorisation[] = [];
  if (totalDroits < seuil) motifs.push('DROITS');
  if (e.fraisMedicaux === 'NON_PAYES') motifs.push(e.nouvelEtudiant ? 'PREINSCRIPTION' : 'FRAIS_MEDICAUX');

  const moratoire = e.moratoires.find(
    (m) => m.statut === 'ACTIF' && m.valide && m.semestres.includes(e.semestre) && m.echeance >= e.dateReference,
  );
  return {
    autorise: motifs.length === 0 || moratoire !== undefined,
    totalDroits,
    seuil,
    resteAPayer: Math.max(0, seuil - totalDroits),
    motifs,
    parMoratoire: moratoire?.id ?? null,
  };
}

// RG-08 : montants permis pour le prochain reçu de droits universitaires d'une année, selon ce qui est déjà payé.
// Rien de payé : la première tranche ou la totalité ; première tranche payée : la seconde. Droits soldés, ou somme
// payée qui ne correspond à aucune tranche (reçu erroné à annuler d'abord) : aucun montant.
export function montantsRecuDroits(droits: { semestre1Min: number; total: number }, dejaPaye: number): number[] {
  const { semestre1Min: premiere, total } = droits;
  const deuxTranches = premiere > 0 && premiere < total;
  if (dejaPaye === 0) return deuxTranches ? [premiere, total] : [total];
  return deuxTranches && dejaPaye === premiere ? [total - premiere] : [];
}
