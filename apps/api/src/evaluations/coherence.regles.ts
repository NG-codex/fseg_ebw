// Cohérence des effectifs d'une épreuve (RG-58) : cinq nombres comptés sur la même épreuve, quatre contrôles, et
// l'identification par élimination de la copie dont l'étudiant n'est pas connu. Fonctions pures : aucune lecture de
// la base, les nombres sont fournis par coherence.service.ts.
//   inscrits  (NBI) : inscrits attendus à l'épreuve, ceux de la feuille de présence ;
//   solvables (NES) : parmi eux, autorisés à composer (RG-08, RG-09, RG-29) ;
//   presents  (NEP) : nombre de présents relevé sur la feuille d'émargement (RG-56), null tant qu'il n'est pas saisi ;
//   copies    (NC)  : copies enregistrées, non annulées ;
//   enTetes   (NE)  : copies dont l'en-tête désigne un étudiant (rattachées).
// Attendu : solvables ≤ inscrits, présents ≤ solvables, copies ≤ présents, en-têtes = copies.

export interface EffectifsEpreuve {
  inscrits: number;
  solvables: number;
  presents: number | null;
  copies: number;
  enTetes: number;
}

export const CODES_CONTROLE = [
  'SOLVABLES_INSCRITS',
  'PRESENTS_SOLVABLES',
  'COPIES_PRESENTS',
  'EN_TETES_COPIES',
] as const;
export type CodeControle = (typeof CODES_CONTROLE)[number];
export type EtatControle = 'CONFORME' | 'ALERTE' | 'EN_ATTENTE';

export interface ControleEffectifs {
  code: CodeControle;
  etat: EtatControle;
  // Dépassement constaté (0 si conforme) ; null tant que le nombre de présents n'est pas saisi.
  ecart: number | null;
}

const controle = (code: CodeControle, ecart: number | null): ControleEffectifs => ({
  code,
  etat: ecart === null ? 'EN_ATTENTE' : ecart > 0 ? 'ALERTE' : 'CONFORME',
  ecart,
});

const depassement = (nombre: number, plafond: number) => Math.max(0, nombre - plafond);

// Les quatre contrôles, dans l'ordre de la chaîne. Un contrôle qui a besoin du nombre de présents reste EN_ATTENTE
// tant que ce nombre n'est pas saisi : il n'alerte ni ne rassure.
export function controlerEffectifs(e: EffectifsEpreuve): ControleEffectifs[] {
  return [
    controle('SOLVABLES_INSCRITS', depassement(e.solvables, e.inscrits)),
    controle('PRESENTS_SOLVABLES', e.presents === null ? null : depassement(e.presents, e.solvables)),
    controle('COPIES_PRESENTS', e.presents === null ? null : depassement(e.copies, e.presents)),
    controle('EN_TETES_COPIES', Math.abs(e.copies - e.enTetes)),
  ];
}

// Ce que l'application peut dire de l'étudiant d'une copie non identifiée :
//   AUCUNE        : rien à identifier, ou seulement des en-têtes qui restent à saisir ;
//   PROPOSITION   : une seule copie à identifier et un seul inscrit attendu sans en-tête : c'est lui qui est proposé ;
//   ARBITRAGE     : plusieurs copies ou plusieurs candidats : le responsable des examens tranche ;
//   SANS_CANDIDAT : tous les inscrits attendus ont déjà leur en-tête : la copie n'est à aucun d'eux, il tranche aussi.
export type ResolutionEnTetes = 'AUCUNE' | 'PROPOSITION' | 'ARBITRAGE' | 'SANS_CANDIDAT';

export interface IdentificationEpreuve {
  copiesNonRattachees: number; // copies − en-têtes : copies enregistrées sans étudiant
  enTetesRestants: number | null; // présents dont la copie n'est pas encore enregistrée ; null sans nombre de présents
  candidats: number; // inscrits attendus sans en-tête rattaché
  resolution: ResolutionEnTetes;
}

// `candidats` : nombre d'inscrits attendus qui n'ont pas d'en-tête rattaché (compté sur les inscriptions, pas par
// différence : une copie peut être rattachée à un étudiant qui n'est plus attendu).
export function identifier(e: EffectifsEpreuve, candidats: number): IdentificationEpreuve {
  const copiesNonRattachees = Math.max(0, e.copies - e.enTetes);
  const enTetesRestants = e.presents === null ? null : Math.max(0, e.presents - e.copies);
  const aIdentifier = copiesNonRattachees + (enTetesRestants ?? 0);
  // Plus de copies que de présents : l'une d'elles est en trop, l'élimination ne prouve plus rien.
  const copiesEnTrop = e.presents !== null && e.copies > e.presents;
  let resolution: ResolutionEnTetes;
  if (aIdentifier === 0) resolution = 'AUCUNE';
  else if (candidats === 0) resolution = 'SANS_CANDIDAT';
  else if (aIdentifier === 1 && candidats === 1 && !copiesEnTrop) resolution = 'PROPOSITION';
  else resolution = copiesNonRattachees === 0 ? 'AUCUNE' : 'ARBITRAGE';
  return { copiesNonRattachees, enTetesRestants, candidats, resolution };
}
