// Erreurs de l'API au format uniforme { code, message, champ?, params?, correlation } (dossier § 3.5, partie 70).
// Le code est stable, jamais traduit ; le message vient du catalogue, clé `erreurs.api.<CODE>` par défaut ou une
// clé plus précise (`erreurs.jeuRegles.grilleOrdre`…). Aucun texte n'est écrit ici (invariant 15).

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
};
