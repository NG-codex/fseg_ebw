// Erreurs de l'API au format uniforme { code, message, champ?, params?, correlation, categorie, reessayable }
// (dossier § 3.5, partie 70). Le code est stable, jamais traduit ; le message vient du catalogue, clé
// `erreurs.api.<CODE>` par défaut ou une clé plus précise (`erreurs.jeuRegles.grilleOrdre`…). Aucun texte n'est
// écrit ici (invariant 15).
import type { CategorieErreur } from '@fseg/contrats';

// Catégorie d'une erreur : tirée du statut HTTP, ici seulement (partie 70, « Format des erreurs »).
export function categorieDe(statut: number): CategorieErreur {
  if (statut >= 500) return 'technique';
  switch (statut) {
    case 401:
      return 'authentification';
    case 403:
      return 'autorisation';
    case 404:
      return 'introuvable';
    case 409:
      return 'conflit';
    case 422:
      return 'regle_metier';
    case 429:
      return 'technique'; // limite de tentatives : patienter puis réessayer, rien à corriger dans la saisie
    default:
      return 'validation'; // 400, 405, 406, 413, 415 et tout autre 4xx : la requête elle-même est à revoir
  }
}

// Codes pour lesquels la même requête, renvoyée telle quelle un peu plus tard, peut réussir. VERSION_PERIMEE n'en
// est pas : il faut d'abord recharger la donnée (nouvelle version), puis refaire la modification.
const CODES_REESSAYABLES = new Set(['CONFLIT_CONCURRENT', 'SERVICE_INDISPONIBLE', 'TROP_DE_TENTATIVES']);
export const estReessayable = (code: string): boolean => CODES_REESSAYABLES.has(code);

export interface OptionsErreur {
  champ?: string;
  params?: Record<string, unknown>;
  cle?: string; // clé du message, si elle diffère de erreurs.api.<CODE>
  details?: unknown; // pour les journaux techniques uniquement, jamais renvoyé au client
}

export class ErreurApi extends Error {
  constructor(
    readonly statut: number,
    readonly code: string,
    readonly options: OptionsErreur = {},
  ) {
    super(code);
  }

  get cle(): string {
    return this.options.cle ?? `erreurs.api.${this.code}`;
  }
}

export const erreurs = {
  validation: (o: OptionsErreur = {}) => new ErreurApi(400, 'VALIDATION', o),
  nonAuthentifie: () => new ErreurApi(401, 'NON_AUTHENTIFIE'),
  identifiantsInvalides: () => new ErreurApi(401, 'IDENTIFIANTS_INVALIDES'),
  compteInactif: () => new ErreurApi(403, 'COMPTE_INACTIF'),
  // Compte actif sans profil en cours de validité (UC-09, point 10.1-a) : même code, message qui dit pourquoi.
  compteSansProfil: () =>
    new ErreurApi(403, 'COMPTE_INACTIF', { cle: 'erreurs.compte.sansProfilActif', params: { raison: 'AUCUN_PROFIL' } }),
  droitInsuffisant: (params?: Record<string, unknown>) => new ErreurApi(403, 'DROIT_INSUFFISANT', { params }),
  introuvable: (params?: Record<string, unknown>) => new ErreurApi(404, 'INTROUVABLE', { params }),
  versionPerimee: () => new ErreurApi(409, 'VERSION_PERIMEE'),
  etatInvalide: (params?: Record<string, unknown>) => new ErreurApi(409, 'ETAT_INVALIDE', { params }),
  etatSessionInvalide: (params?: Record<string, unknown>) => new ErreurApi(409, 'ETAT_SESSION_INVALIDE', { params }),
  doublon: (champ?: string, cle?: string, params?: Record<string, unknown>) =>
    new ErreurApi(409, 'DOUBLON', { champ, cle, params }),
  // RG-40 : un seul responsable validé en cours par matière (contrat de l'interface § 1.1).
  responsableExistant: (params: Record<string, unknown>) =>
    new ErreurApi(409, 'RESPONSABLE_EXISTANT', {
      champ: 'role',
      cle: 'erreurs.affectation.responsableExistant',
      params,
    }),
  regleMetier: (cle: string, params?: Record<string, unknown>, champ?: string) =>
    new ErreurApi(422, 'REGLE_METIER', { cle, params, champ }),
  tropDeTentatives: (params?: Record<string, unknown>) => new ErreurApi(429, 'TROP_DE_TENTATIVES', { params }),
  // Comptes (É-20, RG-46)
  identifiantDejaUtilise: () => new ErreurApi(409, 'IDENTIFIANT_DEJA_UTILISE', { champ: 'identifiant' }),
  profilsIncompatibles: (cle: string, params: Record<string, unknown>) =>
    new ErreurApi(409, 'PROFILS_INCOMPATIBLES', { cle, params, champ: 'profil' }),
  dernierAdministrateur: () => new ErreurApi(409, 'DERNIER_ADMINISTRATEUR'),
  propreCompte: () => new ErreurApi(409, 'PROPRE_COMPTE'),
  // Erreurs techniques reconnues par le filtre (base occupée ou injoignable, référence disparue) : jamais un bug.
  conflitConcurrent: (details?: unknown) => new ErreurApi(409, 'CONFLIT_CONCURRENT', { details }),
  referenceInvalide: (details?: unknown) => new ErreurApi(409, 'REFERENCE_INVALIDE', { details }),
  serviceIndisponible: (details?: unknown) => new ErreurApi(503, 'SERVICE_INDISPONIBLE', { details }),
};
