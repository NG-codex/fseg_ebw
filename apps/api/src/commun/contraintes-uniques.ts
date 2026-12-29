// Contraintes d'unicité de la base → champ public de l'API (le nom utilisé dans les contrats, packages/contrats).
// Quand une écriture viole une unicité sans que le service l'ait prévenue (deux créations simultanées…), le filtre
// renvoie 409 DOUBLON avec ce champ, que l'interface sait signaler ; jamais un nom de table ni de colonne.
// Une contrainte absente de la table, ou purement technique (`null`), donne un DOUBLON sans `champ`.
// Tenir à jour avec prisma/schema.prisma (@unique, @@unique) et les index uniques écrits à la main dans les
// migrations ; contraintes-uniques.spec.ts vérifie que chaque @unique / @@unique du schéma y figure.

export interface ContrainteUnique {
  table: string;
  colonnes: string[];
  champ: string | null;
}

// Clé : nom de la contrainte (ou de l'index unique) dans PostgreSQL.
export const CONTRAINTES_UNIQUES: Record<string, ContrainteUnique> = {
  // Paramétrage et référentiel
  annee_academique_libelle_key: { table: 'annee_academique', colonnes: ['libelle'], champ: 'libelle' },
  cycle_code_key: { table: 'cycle', colonnes: ['code'], champ: 'code' },
  niveau_code_key: { table: 'niveau', colonnes: ['code'], champ: 'code' },
  filiere_code_key: { table: 'filiere', colonnes: ['code'], champ: 'code' },
  specialite_code_key: { table: 'specialite', colonnes: ['code'], champ: 'code' },
  formation_annee_id_niveau_id_filiere_id_specialite_id_key: {
    table: 'formation',
    colonnes: ['annee_id', 'niveau_id', 'filiere_id', 'specialite_id'],
    champ: 'niveau',
  },
  formation_sans_specialite_c7: {
    table: 'formation',
    colonnes: ['annee_id', 'niveau_id', 'filiere_id'],
    champ: 'niveau',
  },
  ue_formation_id_code_key: { table: 'ue', colonnes: ['formation_id', 'code'], champ: 'code' },
  matiere_ue_id_code_key: { table: 'matiere', colonnes: ['ue_id', 'code'], champ: 'code' },
  jeu_regles_annee_id_version_key: { table: 'jeu_regles', colonnes: ['annee_id', 'version'], champ: null },
  salle_nom_key: { table: 'salle', colonnes: ['nom'], champ: 'nom' },
  etablissement_numero_key: { table: 'etablissement', colonnes: ['numero'], champ: null },
  etablissement_une_en_vigueur: { table: 'etablissement', colonnes: ['en_vigueur'], champ: null },
  traduction_langue_source_cle_source_langue_cible_key: {
    table: 'traduction',
    colonnes: ['langue_source', 'cle_source', 'langue_cible'],
    champ: null,
  },
  // Enseignants et affectations
  enseignant_code_key: { table: 'enseignant', colonnes: ['code'], champ: 'code' },
  enseignant_utilisateur_id_key: { table: 'enseignant', colonnes: ['utilisateur_id'], champ: 'utilisateurId' },
  affectation_responsable_unique: { table: 'affectation_enseignement', colonnes: ['matiere_id'], champ: 'role' },
  // Étudiants, inscriptions, paiements
  etudiant_matricule_key: { table: 'etudiant', colonnes: ['matricule'], champ: 'matricule' },
  compteur_matricule_cle_key: { table: 'compteur_matricule', colonnes: ['cle'], champ: null },
  inscription_etudiant_id_annee_libelle_key: {
    table: 'inscription',
    colonnes: ['etudiant_id', 'annee_libelle'],
    champ: 'etudiantId',
  },
  ligne_programme_inscription_id_matiere_id_key: {
    table: 'ligne_programme',
    colonnes: ['inscription_id', 'matiere_id'],
    champ: 'matiereId',
  },
  paiement_banque_numero_recu_key: { table: 'paiement', colonnes: ['banque', 'numero_recu'], champ: 'numeroRecu' },
  paiement_code_qr_key: { table: 'paiement', colonnes: ['code_qr'], champ: 'codeQr' },
  moratoire_inscription_id_reference_decision_key: {
    table: 'moratoire',
    colonnes: ['inscription_id', 'reference_decision'],
    champ: 'referenceDecision',
  },
  moratoire_reference_key: { table: 'moratoire', colonnes: ['reference'], champ: null },
  // Une lecture par compte et par notification (DA-66).
  notification_lecture_notification_id_utilisateur_id_key: {
    table: 'notification_lecture',
    colonnes: ['notification_id', 'utilisateur_id'],
    champ: null,
  },
  // Numéro de requête attribué par le serveur (É-16).
  requete_numero_key: { table: 'requete', colonnes: ['numero'], champ: null },
  // Une seule demande en attente ou active par inscription et par session (RG-61, index partiel).
  moratoire_inscription_session_actif: {
    table: 'moratoire',
    colonnes: ['inscription_id', 'session_id'],
    champ: 'sessionId',
  },
  retenue_resultats_inscription_id_session_id_key: {
    table: 'retenue_resultats',
    colonnes: ['inscription_id', 'session_id'],
    champ: null,
  },
  // Préinscription
  campagne_preinscription_annee_id_key: { table: 'campagne_preinscription', colonnes: ['annee_id'], champ: 'anneeId' },
  dossier_preinscription_numero_key: { table: 'dossier_preinscription', colonnes: ['numero'], champ: 'numero' },
  dossier_preinscription_reference_externe_key: {
    table: 'dossier_preinscription',
    colonnes: ['reference_externe'],
    champ: 'referenceExterne',
  },
  dossier_preinscription_id_local_key: { table: 'dossier_preinscription', colonnes: ['id_local'], champ: 'idLocal' },
  poste_hors_ligne_code_key: { table: 'poste_hors_ligne', colonnes: ['code'], champ: 'code' },
  // Sessions, épreuves, copies, notes
  session_annee_id_semestre_type_key: {
    table: 'session',
    colonnes: ['annee_id', 'semestre', 'type'],
    champ: 'semestre',
  },
  epreuve_matiere_id_session_id_key: { table: 'epreuve', colonnes: ['matiere_id', 'session_id'], champ: 'matiereId' },
  epreuve_session_id_code_matiere_key: {
    table: 'epreuve',
    colonnes: ['session_id', 'code_matiere'],
    champ: 'codeMatiere',
  },
  copie_epreuve_numero_actif_key: {
    table: 'copie',
    colonnes: ['epreuve_id', 'numero_anonymat'],
    champ: 'numeroAnonymat',
  },
  copie_epreuve_inscription_active_key: {
    table: 'copie',
    colonnes: ['epreuve_id', 'inscription_id'],
    champ: 'matricule',
  },
  saisie_td_matiere_id_key: { table: 'saisie_td', colonnes: ['matiere_id'], champ: 'matiereId' },
  // Versions de notes, calculs, résultats, listes : numérotés par le serveur, une collision vient de deux
  // écritures simultanées et ne concerne aucun champ saisi.
  note_td_inscription_id_matiere_id_version_key: {
    table: 'note_td',
    colonnes: ['inscription_id', 'matiere_id', 'version'],
    champ: null,
  },
  note_examen_copie_id_version_key: { table: 'note_examen', colonnes: ['copie_id', 'version'], champ: null },
  demande_correction_numero_key: { table: 'demande_correction', colonnes: ['numero'], champ: null },
  // Une seule demande de publication en attente par session (index partiel, publication en deux étapes).
  demande_publication_session_en_attente: {
    table: 'demande_publication',
    colonnes: ['session_id'],
    champ: null,
  },
  // Une seule demande de réouverture en attente par session (index partiel, réouverture en deux étapes, RG-14).
  demande_reouverture_session_en_attente: {
    table: 'demande_reouverture',
    colonnes: ['session_id'],
    champ: null,
  },
  execution_calcul_reference_key: { table: 'execution_calcul', colonnes: ['reference'], champ: null },
  execution_calcul_session_id_numero_key: {
    table: 'execution_calcul',
    colonnes: ['session_id', 'numero'],
    champ: null,
  },
  resultat_inscription_id_session_id_niveau_reference_id_exec_key: {
    table: 'resultat',
    colonnes: ['inscription_id', 'session_id', 'niveau', 'reference_id', 'execution_id'],
    champ: null,
  },
  liste_jury_jury_id_numero_key: { table: 'liste_jury', colonnes: ['jury_id', 'numero'], champ: null },
  document_edite_reference_key: { table: 'document_edite', colonnes: ['reference'], champ: null },
  // Comptes, connexions, journal
  utilisateur_identifiant_key: { table: 'utilisateur', colonnes: ['identifiant'], champ: 'identifiant' },
  affectation_role_utilisateur_id_profil_key: {
    table: 'affectation_role',
    colonnes: ['utilisateur_id', 'profil'],
    champ: 'profil',
  },
  session_connexion_empreinte_jeton_key: { table: 'session_connexion', colonnes: ['empreinte_jeton'], champ: null },
  journal_audit_empreinte_key: { table: 'journal_audit', colonnes: ['empreinte'], champ: null },
};

// « AffectationRole » ou « utilisateurId » → « affectation_role », « utilisateur_id » (règle de nommage DA-25).
const versSnake = (nom: string) => nom.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();

export interface CibleUnicite {
  contrainte?: string; // nom de la contrainte, donné par le pilote (adaptateur pg)
  table?: string; // table ou modèle Prisma
  colonnes?: string[]; // colonnes ou champs Prisma
}

// Champ public d'une violation d'unicité, ou undefined si la contrainte est inconnue, technique ou ambiguë.
export function champDeContrainte(cible: CibleUnicite): string | undefined {
  if (cible.contrainte) {
    const connue = CONTRAINTES_UNIQUES[cible.contrainte];
    if (connue) return connue.champ ?? undefined;
  }
  if (!cible.colonnes?.length) return undefined;
  const colonnes = cible.colonnes.map(versSnake).sort().join(',');
  const table = cible.table ? versSnake(cible.table) : undefined;
  const champs = new Set(
    Object.values(CONTRAINTES_UNIQUES)
      .filter((c) => (!table || c.table === table) && [...c.colonnes].sort().join(',') === colonnes)
      .map((c) => c.champ),
  );
  // Sans table, des colonnes communes à plusieurs contraintes (« code ») ne valent que si elles désignent toutes le
  // même champ.
  const [seul] = champs;
  return champs.size === 1 && seul ? seul : undefined;
}
