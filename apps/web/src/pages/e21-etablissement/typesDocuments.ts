import type { TypeDocument } from '@fseg/contrats';

/** Documents that carry signatures (minutes, jury lists, transcripts), in the order of the spec and of V05. */
export const TYPES_SIGNATAIRES: TypeDocument[] = [
  'PV_UE',
  'PV_RECAPITULATIF',
  'PV_SYNTHESE_SEMESTRIELLE',
  'PV_SYNTHESE_GENERALE',
  'PV_RECAPITULATIF_CYCLE',
  'LISTE_JURY',
  'LISTE_ADMIS',
  'RELEVE_NOTES',
];

/** Documents that may carry a footer notice of their own (V04 "Footer" tab). */
export const TYPES_MENTIONS: TypeDocument[] = [
  'PV_UE',
  'PV_SYNTHESE_SEMESTRIELLE',
  'PV_SYNTHESE_GENERALE',
  'PV_RECAPITULATIF_CYCLE',
  'RELEVE_NOTES',
  'PROFIL_ACADEMIQUE',
  'LISTE_JURY',
  'LISTE_ADMIS',
  'LISTE_ETUDIANTS',
  'FICHE_PREINSCRIPTION',
];
