-- CreateEnum
CREATE TYPE "langue" AS ENUM ('FR', 'EN');

-- CreateEnum
CREATE TYPE "role_enseignant" AS ENUM ('RESPONSABLE', 'CO_INTERVENANT', 'CHARGE_TD');

-- CreateEnum
CREATE TYPE "statut_affectation" AS ENUM ('PROPOSEE', 'VALIDEE', 'CLOTUREE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "origine_traduction" AS ENUM ('GLOSSAIRE', 'MOTEUR', 'SAISIE');

-- CreateEnum
CREATE TYPE "disposition_entete" AS ENUM ('TEXTE_LOGO_TEXTE', 'LOGO_TEXTE_LOGO');

-- CreateEnum
CREATE TYPE "portee_jury" AS ENUM ('NIVEAU', 'CYCLE');

-- CreateEnum
CREATE TYPE "nature_liste_jury" AS ENUM ('INITIALE', 'ADDITIVE_APRES_REQUETES', 'ADDITIVE_APRES_REGULARISATION', 'RECTIFICATIVE');

-- CreateEnum
CREATE TYPE "statut_liste_jury" AS ENUM ('BROUILLON', 'SIGNEE');

-- CreateEnum
CREATE TYPE "statut_annee" AS ENUM ('OUVERTE', 'CLOTUREE');

-- CreateEnum
CREATE TYPE "type_session" AS ENUM ('NORMALE', 'RATTRAPAGE');

-- CreateEnum
CREATE TYPE "etat_session" AS ENUM ('OUVERTE', 'SAISIE', 'CONTROLEE', 'ANONYMAT_LEVE', 'CALCULEE', 'PV_PROVISOIRE', 'DELIBEREE', 'PUBLIEE', 'VERROUILLEE');

-- CreateEnum
CREATE TYPE "statut_inscription" AS ENUM ('NOUVEAU', 'REDOUBLANT', 'PASSAGE_CONDITIONNEL');

-- CreateEnum
CREATE TYPE "type_ligne_programme" AS ENUM ('COURANTE', 'REPRISE', 'DETTE');

-- CreateEnum
CREATE TYPE "niveau_acquis" AS ENUM ('MATIERE', 'UE');

-- CreateEnum
CREATE TYPE "origine_acquis" AS ENUM ('CALCUL', 'HISTORIQUE');

-- CreateEnum
CREATE TYPE "origine_etudiant" AS ENUM ('PREINSCRIPTION', 'IMPORT', 'SECOURS');

-- CreateEnum
CREATE TYPE "mode_td" AS ENUM ('PRESENCE_ET_CC', 'CC_SEUL');

-- CreateEnum
CREATE TYPE "statut_moratoire" AS ENUM ('ACTIF', 'REGULARISE', 'EXPIRE', 'ANNULE');

-- CreateEnum
CREATE TYPE "statut_rattachement" AS ENUM ('RATTACHEE', 'MATRICULE_INCONNU');

-- CreateEnum
CREATE TYPE "motif_retenue" AS ENUM ('NON_PAYE', 'MORATOIRE');

-- CreateEnum
CREATE TYPE "nature_paiement" AS ENUM ('DROITS_UNIVERSITAIRES', 'FRAIS_MEDICAUX');

-- CreateEnum
CREATE TYPE "statut_frais_medicaux" AS ENUM ('PAYES_PREINSCRIPTION', 'PAYES', 'NON_PAYES');

-- CreateEnum
CREATE TYPE "canal_preinscription" AS ENUM ('GUICHET', 'FICHE_NUMERIQUE', 'API_UNIVERSITE', 'HORS_LIGNE');

-- CreateEnum
CREATE TYPE "statut_dossier" AS ENUM ('IMPORTE', 'BROUILLON', 'SOUMIS', 'INCOMPLET', 'EN_COMMISSION', 'VALIDE', 'REJETE');

-- CreateEnum
CREATE TYPE "statut_correction" AS ENUM ('DEMANDEE', 'VALIDEE', 'REJETEE');

-- CreateEnum
CREATE TYPE "statut_paiement" AS ENUM ('VALIDE', 'ANNULE');

-- CreateEnum
CREATE TYPE "statut_presence" AS ENUM ('PRESENT', 'ABSENT');

-- CreateEnum
CREATE TYPE "statut_resultat" AS ENUM ('VALIDE', 'NON_VALIDE', 'ABSENT', 'INCOMPLET');

-- CreateEnum
CREATE TYPE "niveau_resultat" AS ENUM ('MATIERE', 'UE', 'SEMESTRE', 'ANNEE');

-- CreateEnum
CREATE TYPE "type_decision" AS ENUM ('COLLECTIVE', 'INDIVIDUELLE');

-- CreateEnum
CREATE TYPE "portee_decision" AS ENUM ('NOTE_EXAMEN', 'MATIERE', 'UE', 'SEMESTRE', 'CREDITS_ANNUELS');

-- CreateEnum
CREATE TYPE "statut_decision" AS ENUM ('ACTIVE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "statut_requete" AS ENUM ('RECUE', 'EN_COURS', 'FONDEE', 'NON_FONDEE');

-- CreateEnum
CREATE TYPE "type_import" AS ENUM ('ETUDIANTS', 'NOTES_TD', 'MAQUETTE', 'ACQUIS_HISTORIQUES', 'PARAMETRAGE');

-- CreateEnum
CREATE TYPE "statut_import" AS ENUM ('ANALYSE', 'VALIDE', 'ABANDONNE');

-- CreateEnum
CREATE TYPE "type_document" AS ENUM ('LISTE_ETUDIANTS', 'LISTE_PAIEMENTS', 'LISTE_AUTORISES', 'NOTES_TD', 'LISTE_ANONYMATS', 'LISTE_NOTES_ANONYMAT', 'RESULTATS_MATIERE', 'ADMIS_RATTRAPAGE', 'PV_UE', 'PV_RECAPITULATIF', 'PV_SYNTHESE_SEMESTRIELLE', 'PV_SYNTHESE_GENERALE', 'PV_RECAPITULATIF_CYCLE', 'LISTE_JURY', 'LISTE_ADMIS', 'LISTE_REDOUBLANTS', 'LISTE_DETTES', 'LISTE_RESULTATS_RETENUS', 'LISTE_MORATOIRES', 'FICHE_PREINSCRIPTION', 'LISTE_DOSSIERS_PREINSCRIPTION', 'LISTE_PREINSCRITS', 'PROGRAMME_ETUDIANT', 'CLASSEMENT', 'RELEVE_NOTES', 'PROFIL_ACADEMIQUE', 'LISTE_MATIERES', 'GRILLE_MODULES', 'STATISTIQUES', 'SYNTHESE_PILOTAGE');

-- CreateEnum
CREATE TYPE "statut_compte" AS ENUM ('ACTIF', 'DESACTIVE', 'SUPPRIME');

-- CreateEnum
CREATE TYPE "statut_tache" AS ENUM ('EN_ATTENTE', 'EN_COURS', 'TERMINEE', 'ECHOUEE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "origine_saisie" AS ENUM ('SAISIE', 'LECTURE_CONFIRMEE', 'LECTURE_CORRIGEE');

-- CreateEnum
CREATE TYPE "usage_lecture" AS ENUM ('DOSSIER_CANDIDAT', 'EN_TETES', 'FICHE_REPORT');

-- CreateEnum
CREATE TYPE "statut_lot_lecture" AS ENUM ('LECTURE_EN_COURS', 'A_VERIFIER', 'CONFIRME', 'ABANDONNE');

-- CreateTable
CREATE TABLE "etablissement" (
    "id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "nom_universite_fr" TEXT NOT NULL,
    "nom_universite_en" TEXT NOT NULL,
    "nom_faculte_fr" TEXT NOT NULL,
    "nom_faculte_en" TEXT NOT NULL,
    "sigle_universite" TEXT NOT NULL,
    "sigle_faculte" TEXT NOT NULL,
    "langue_saisie" "langue" NOT NULL DEFAULT 'FR',
    "lignes_entete_fr" JSONB NOT NULL,
    "lignes_entete_en" JSONB NOT NULL,
    "origine_traductions" JSONB NOT NULL,
    "disposition" "disposition_entete" NOT NULL DEFAULT 'TEXTE_LOGO_TEXTE',
    "logo_centre_chemin" TEXT,
    "logo_centre_second_chemin" TEXT,
    "coordonnees_entete" TEXT,
    "logo_gauche_chemin" TEXT,
    "logo_droit_chemin" TEXT,
    "adresse" TEXT,
    "contacts" TEXT,
    "signataires" JSONB NOT NULL,
    "lignes_pied_fr" JSONB NOT NULL,
    "lignes_pied_en" JSONB NOT NULL,
    "mentions_pied_par_type" JSONB NOT NULL,
    "elements_pied" JSONB NOT NULL,
    "date_effet" TIMESTAMP(3) NOT NULL,
    "en_vigueur" BOOLEAN NOT NULL DEFAULT false,
    "valide_par_id" TEXT,
    "cree_par_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "etablissement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "traduction" (
    "id" TEXT NOT NULL,
    "langue_source" "langue" NOT NULL,
    "texte_source" TEXT NOT NULL,
    "cle_source" TEXT NOT NULL,
    "langue_cible" "langue" NOT NULL,
    "texte_cible" TEXT NOT NULL,
    "origine" "origine_traduction" NOT NULL,
    "verifiee" BOOLEAN NOT NULL DEFAULT false,
    "modifie_par_id" TEXT,
    "modifie_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "traduction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "annee_academique" (
    "id" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "date_debut" TIMESTAMP(3) NOT NULL,
    "date_fin" TIMESTAMP(3) NOT NULL,
    "statut" "statut_annee" NOT NULL DEFAULT 'OUVERTE',
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "annee_academique_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jeu_regles" (
    "id" TEXT NOT NULL,
    "annee_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "parametres" JSONB NOT NULL,
    "date_effet" TIMESTAMP(3) NOT NULL,
    "fige" BOOLEAN NOT NULL DEFAULT false,
    "valide_par_id" TEXT,
    "cree_par_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "jeu_regles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cycle" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "libelle_en" TEXT,

    CONSTRAINT "cycle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "niveau" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "libelle_en" TEXT,
    "ordre" INTEGER NOT NULL,
    "cycle_id" TEXT NOT NULL,

    CONSTRAINT "niveau_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "filiere" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "libelle_en" TEXT,

    CONSTRAINT "filiere_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "specialite" (
    "id" TEXT NOT NULL,
    "filiere_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "libelle_en" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "specialite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "formation" (
    "id" TEXT NOT NULL,
    "annee_id" TEXT NOT NULL,
    "niveau_id" TEXT NOT NULL,
    "filiere_id" TEXT NOT NULL,
    "specialite_id" TEXT,

    CONSTRAINT "formation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ue" (
    "id" TEXT NOT NULL,
    "formation_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "intitule" TEXT NOT NULL,
    "intitule_en" TEXT,
    "semestre" INTEGER NOT NULL,
    "credits" DECIMAL(5,2) NOT NULL,

    CONSTRAINT "ue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "matiere" (
    "id" TEXT NOT NULL,
    "ue_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "intitule" TEXT NOT NULL,
    "intitule_en" TEXT,
    "credits" DECIMAL(5,2) NOT NULL,
    "coefficient" DECIMAL(5,2),
    "avec_td" BOOLEAN NOT NULL DEFAULT true,
    "mode_td" "mode_td" NOT NULL DEFAULT 'PRESENCE_ET_CC',
    "poids_ee" INTEGER NOT NULL DEFAULT 70,
    "poids_td" INTEGER NOT NULL DEFAULT 30,
    "poids_tpe" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "matiere_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enseignant" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "courriel" TEXT,
    "telephone" TEXT,
    "nom" TEXT NOT NULL,
    "prenoms" TEXT NOT NULL,
    "grade" TEXT,
    "departement" TEXT,
    "contact" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "utilisateur_id" TEXT,

    CONSTRAINT "enseignant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "affectation_enseignement" (
    "id" TEXT NOT NULL,
    "matiere_id" TEXT NOT NULL,
    "enseignant_id" TEXT NOT NULL,
    "role" "role_enseignant" NOT NULL,
    "groupe_td" TEXT,
    "volume_horaire" DECIMAL(6,2),
    "date_debut" TIMESTAMP(3) NOT NULL,
    "date_fin" TIMESTAMP(3),
    "statut" "statut_affectation" NOT NULL DEFAULT 'PROPOSEE',
    "motif" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "cree_par_id" TEXT NOT NULL,
    "valide_par_id" TEXT,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "affectation_enseignement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salle" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "capacite" INTEGER NOT NULL,

    CONSTRAINT "salle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "etudiant" (
    "id" TEXT NOT NULL,
    "matricule" TEXT NOT NULL,
    "noms" TEXT NOT NULL,
    "prenoms" TEXT NOT NULL,
    "date_naissance" TIMESTAMP(3) NOT NULL,
    "lieu_naissance" TEXT NOT NULL,
    "sexe" TEXT NOT NULL,
    "nationalite" TEXT NOT NULL,
    "region" TEXT,
    "departement" TEXT,
    "nature_bac" TEXT,
    "annee_bac" INTEGER,
    "mention_bac" TEXT,
    "telephone" TEXT,
    "email" TEXT,
    "photo_chemin" TEXT,
    "origine" "origine_etudiant" NOT NULL DEFAULT 'PREINSCRIPTION',
    "confirme_par_import" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "bloque" BOOLEAN NOT NULL DEFAULT false,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifie_le" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "etudiant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blocage_etudiant" (
    "id" TEXT NOT NULL,
    "etudiant_id" TEXT NOT NULL,
    "motif" TEXT NOT NULL,
    "reference_decision" TEXT,
    "bloque_par_id" TEXT NOT NULL,
    "bloque_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valide_par_id" TEXT,
    "levee" BOOLEAN NOT NULL DEFAULT false,
    "motif_levee" TEXT,
    "leve_par_id" TEXT,
    "leve_le" TIMESTAMP(3),

    CONSTRAINT "blocage_etudiant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inscription" (
    "frais_medicaux" "statut_frais_medicaux" NOT NULL DEFAULT 'NON_PAYES',
    "id" TEXT NOT NULL,
    "etudiant_id" TEXT NOT NULL,
    "formation_id" TEXT NOT NULL,
    "annee_libelle" TEXT NOT NULL,
    "statut" "statut_inscription" NOT NULL DEFAULT 'NOUVEAU',
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "programme_valide_par_id" TEXT,
    "programme_valide_le" TIMESTAMP(3),

    CONSTRAINT "inscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ligne_programme" (
    "id" TEXT NOT NULL,
    "inscription_id" TEXT NOT NULL,
    "matiere_id" TEXT NOT NULL,
    "type" "type_ligne_programme" NOT NULL,
    "dispensee" BOOLEAN NOT NULL DEFAULT false,
    "acquis_id" TEXT,
    "note_td_reportee" DECIMAL(5,2),
    "motif" TEXT,
    "annulee" BOOLEAN NOT NULL DEFAULT false,
    "cree_par_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ligne_programme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "acquis" (
    "id" TEXT NOT NULL,
    "etudiant_id" TEXT NOT NULL,
    "niveau" "niveau_acquis" NOT NULL,
    "code" TEXT NOT NULL,
    "matiere_id" TEXT,
    "ue_id" TEXT,
    "annee_libelle" TEXT NOT NULL,
    "note_finale" DECIMAL(5,2),
    "note_td" DECIMAL(5,2),
    "credits_acquis" DECIMAL(5,2),
    "origine" "origine_acquis" NOT NULL,
    "resultat_id" TEXT,
    "lot_import_id" TEXT,
    "reference_pv" TEXT,
    "valide_par_id" TEXT,
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "motif_annulation" TEXT,
    "cree_par_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "acquis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "paiement" (
    "id" TEXT NOT NULL,
    "inscription_id" TEXT NOT NULL,
    "nature" "nature_paiement" NOT NULL DEFAULT 'DROITS_UNIVERSITAIRES',
    "tranche" INTEGER NOT NULL,
    "montant" INTEGER NOT NULL,
    "date_paiement" TIMESTAMP(3) NOT NULL,
    "numero_recu" TEXT NOT NULL,
    "banque" TEXT NOT NULL,
    "statut" "statut_paiement" NOT NULL DEFAULT 'VALIDE',
    "code_qr" TEXT,
    "certifie_le" TIMESTAMP(3),
    "certifie_par_nom" TEXT,
    "motif_annulation" TEXT,
    "annule_par_id" TEXT,
    "valide_annulation_par_id" TEXT,
    "saisi_par_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "paiement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "annee_id" TEXT NOT NULL,
    "semestre" INTEGER NOT NULL,
    "type" "type_session" NOT NULL,
    "etat" "etat_session" NOT NULL DEFAULT 'OUVERTE',
    "version" INTEGER NOT NULL DEFAULT 1,
    "date_limite_requetes" TIMESTAMP(3),
    "reference_elements_deliberation" TEXT,
    "elements_deliberation_chemin" TEXT,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "note_td" (
    "id" TEXT NOT NULL,
    "inscription_id" TEXT NOT NULL,
    "matiere_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "presence_participation" DECIMAL(4,2) NOT NULL,
    "controle_continu" DECIMAL(4,2) NOT NULL,
    "total" DECIMAL(5,2) NOT NULL,
    "motif" TEXT,
    "validee" BOOLEAN NOT NULL DEFAULT false,
    "validee_par_id" TEXT,
    "auteur_id" TEXT NOT NULL,
    "lot_import_id" TEXT,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "note_td_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "epreuve" (
    "id" TEXT NOT NULL,
    "matiere_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "date" TIMESTAMP(3),
    "salle_id" TEXT,
    "notes_validees" BOOLEAN NOT NULL DEFAULT false,
    "anonymat_leve" BOOLEAN NOT NULL DEFAULT false,
    "associations_pointees_par_id" TEXT,
    "associations_pointees_le" TIMESTAMP(3),
    "notes_pointees_par_id" TEXT,
    "notes_pointees_le" TIMESTAMP(3),
    "reference_fiche_report" TEXT,

    CONSTRAINT "epreuve_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "copie" (
    "id" TEXT NOT NULL,
    "epreuve_id" TEXT NOT NULL,
    "inscription_id" TEXT,
    "numero_anonymat" TEXT NOT NULL,
    "matricule_saisi" TEXT NOT NULL,
    "origine" "origine_saisie" NOT NULL DEFAULT 'SAISIE',
    "champ_lu_id" TEXT,
    "rattachement" "statut_rattachement" NOT NULL DEFAULT 'RATTACHEE',
    "compose_sans_autorisation" BOOLEAN NOT NULL DEFAULT false,
    "annulee" BOOLEAN NOT NULL DEFAULT false,
    "motif_annulation" TEXT,
    "cree_par_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "copie_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "note_examen" (
    "id" TEXT NOT NULL,
    "copie_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "presence" "statut_presence" NOT NULL DEFAULT 'PRESENT',
    "note" DECIMAL(4,2),
    "motif" TEXT,
    "origine" "origine_saisie" NOT NULL DEFAULT 'SAISIE',
    "champ_lu_id" TEXT,
    "auteur_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "note_examen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "execution_calcul" (
    "id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "jeu_regles_id" TEXT NOT NULL,
    "empreinte_entrees" TEXT NOT NULL,
    "anomalies" JSONB NOT NULL,
    "lance_par_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "execution_calcul_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resultat" (
    "id" TEXT NOT NULL,
    "inscription_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "execution_id" TEXT NOT NULL,
    "niveau" "niveau_resultat" NOT NULL,
    "reference_id" TEXT NOT NULL,
    "note_td" DECIMAL(5,2),
    "note_examen" DECIMAL(5,2),
    "note_calculee" DECIMAL(5,2),
    "note_deliberee" DECIMAL(5,2),
    "decision_id" TEXT,
    "statut" "statut_resultat" NOT NULL,
    "credits_acquis" DECIMAL(5,2),
    "lettre" TEXT,
    "points" DECIMAL(3,2),
    "mention" TEXT,
    "mgp" DECIMAL(3,2),

    CONSTRAINT "resultat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "decision_jury" (
    "id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "type" "type_decision" NOT NULL,
    "portee" "portee_decision" NOT NULL,
    "reference_id" TEXT NOT NULL,
    "borne_inferieure" DECIMAL(4,2),
    "borne_superieure" DECIMAL(4,2),
    "note_attribuee" DECIMAL(4,2),
    "credits_attribues" INTEGER,
    "inscription_id" TEXT,
    "motif" TEXT NOT NULL,
    "date_jury" TIMESTAMP(3) NOT NULL,
    "ordre" INTEGER NOT NULL,
    "statut" "statut_decision" NOT NULL DEFAULT 'ACTIVE',
    "saisie_par_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "decision_jury_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jury" (
    "id" TEXT NOT NULL,
    "annee_id" TEXT NOT NULL,
    "portee" "portee_jury" NOT NULL,
    "cycle_id" TEXT NOT NULL,
    "niveau_id" TEXT,
    "formation_ids" JSONB NOT NULL,
    "intitule" TEXT NOT NULL,
    "date_jury" TIMESTAMP(3) NOT NULL,
    "date_session_examen" TIMESTAMP(3) NOT NULL,
    "president_nom" TEXT,
    "cree_par_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "jury_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "liste_jury" (
    "id" TEXT NOT NULL,
    "jury_id" TEXT NOT NULL,
    "nature" "nature_liste_jury" NOT NULL,
    "numero" INTEGER NOT NULL,
    "date_liste" TIMESTAMP(3) NOT NULL,
    "liste_precedente_id" TEXT,
    "contenu" JSONB NOT NULL,
    "statut" "statut_liste_jury" NOT NULL DEFAULT 'BROUILLON',
    "document_id" TEXT,
    "motif" TEXT,
    "cree_par_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "liste_jury_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "requete" (
    "id" TEXT NOT NULL,
    "inscription_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "matiere_id" TEXT NOT NULL,
    "motif" TEXT NOT NULL,
    "piece_jointe_chemin" TEXT,
    "statut" "statut_requete" NOT NULL DEFAULT 'RECUE',
    "decision_motif" TEXT,
    "nouvelle_note" DECIMAL(4,2),
    "recue_par_id" TEXT NOT NULL,
    "traitee_par_id" TEXT,
    "recue_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "traitee_le" TIMESTAMP(3),

    CONSTRAINT "requete_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "utilisateur" (
    "id" TEXT NOT NULL,
    "identifiant" TEXT NOT NULL,
    "nom_complet" TEXT NOT NULL,
    "courriel" TEXT,
    "telephone" TEXT,
    "mot_de_passe_hash" TEXT NOT NULL,
    "statut" "statut_compte" NOT NULL DEFAULT 'ACTIF',
    "statut_motif" TEXT,
    "statut_le" TIMESTAMP(3),
    "statut_par_id" TEXT,
    "derniere_connexion" TIMESTAMP(3),
    "echecs_connexion" INTEGER NOT NULL DEFAULT 0,
    "bloque_jusqua" TIMESTAMP(3),
    "doit_changer_mot_de_passe" BOOLEAN NOT NULL DEFAULT true,
    "langue" "langue" NOT NULL DEFAULT 'FR',
    "secret_totp" TEXT,
    "totp_actif" BOOLEAN NOT NULL DEFAULT false,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "utilisateur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "affectation_role" (
    "id" TEXT NOT NULL,
    "utilisateur_id" TEXT NOT NULL,
    "profil" TEXT NOT NULL,
    "perimetre" JSONB,
    "derogation" TEXT,
    "valide_du" TIMESTAMP(3),
    "valide_au" TIMESTAMP(3),
    "valide_par_id" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "affectation_role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_audit" (
    "id" BIGSERIAL NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "utilisateur_id" TEXT,
    "action" TEXT NOT NULL,
    "objet" TEXT NOT NULL,
    "objet_id" TEXT NOT NULL,
    "ancienne_valeur" JSONB,
    "nouvelle_valeur" JSONB,
    "motif" TEXT,
    "adresse_ip" TEXT,
    "poste" TEXT,
    "empreinte_precedente" CHAR(64) NOT NULL,
    "empreinte" CHAR(64) NOT NULL,

    CONSTRAINT "journal_audit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lot_import" (
    "id" TEXT NOT NULL,
    "type" "type_import" NOT NULL,
    "fichier_chemin" TEXT NOT NULL,
    "nom_fichier" TEXT NOT NULL,
    "mapping_colonnes" JSONB NOT NULL,
    "statut" "statut_import" NOT NULL DEFAULT 'ANALYSE',
    "lignes_acceptees" INTEGER NOT NULL DEFAULT 0,
    "lignes_rejetees" INTEGER NOT NULL DEFAULT 0,
    "rapport" JSONB NOT NULL,
    "annee_id" TEXT,
    "version_modele" TEXT,
    "empreinte_fichier" TEXT,
    "auteur_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valide_le" TIMESTAMP(3),

    CONSTRAINT "lot_import_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_edite" (
    "id" TEXT NOT NULL,
    "type" "type_document" NOT NULL,
    "parametres" JSONB NOT NULL,
    "definitif" BOOLEAN NOT NULL DEFAULT false,
    "langue" "langue",
    "execution_id" TEXT,
    "etablissement_id" TEXT NOT NULL,
    "fichier_chemin" TEXT NOT NULL,
    "empreinte" TEXT NOT NULL,
    "remplace_par_id" TEXT,
    "edite_par_id" TEXT NOT NULL,
    "edite_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_edite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tache_differee" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "parametres" JSONB NOT NULL,
    "statut" "statut_tache" NOT NULL DEFAULT 'EN_ATTENTE',
    "priorite" INTEGER NOT NULL DEFAULT 5,
    "tentatives" INTEGER NOT NULL DEFAULT 0,
    "avancement" INTEGER NOT NULL DEFAULT 0,
    "resultat" JSONB,
    "erreur" TEXT,
    "demande_par_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "debute_le" TIMESTAMP(3),
    "termine_le" TIMESTAMP(3),

    CONSTRAINT "tache_differee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "moratoire" (
    "id" TEXT NOT NULL,
    "inscription_id" TEXT NOT NULL,
    "reference_decision" TEXT NOT NULL,
    "date_decision" TIMESTAMP(3) NOT NULL,
    "echeance" TIMESTAMP(3) NOT NULL,
    "montant_differe" INTEGER,
    "semestres" INTEGER[],
    "motif" TEXT,
    "statut" "statut_moratoire" NOT NULL DEFAULT 'ACTIF',
    "saisi_par_id" TEXT NOT NULL,
    "valide_par_id" TEXT,
    "valide_le" TIMESTAMP(3),
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "moratoire_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retenue_resultats" (
    "id" TEXT NOT NULL,
    "inscription_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "motif" "motif_retenue" NOT NULL,
    "montant_du" INTEGER,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "levee_le" TIMESTAMP(3),
    "levee_par_id" TEXT,
    "motif_levee" TEXT,

    CONSTRAINT "retenue_resultats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campagne_preinscription" (
    "id" TEXT NOT NULL,
    "annee_id" TEXT NOT NULL,
    "date_ouverture" TIMESTAMP(3) NOT NULL,
    "date_fermeture" TIMESTAMP(3) NOT NULL,
    "niveaux_ouverts" JSONB NOT NULL,
    "pieces_exigees" JSONB NOT NULL,
    "format_matricule" TEXT NOT NULL,
    "ouverte" BOOLEAN NOT NULL DEFAULT false,
    "cree_par_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campagne_preinscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dossier_preinscription" (
    "reference_externe" TEXT,
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "campagne_id" TEXT NOT NULL,
    "canal" "canal_preinscription" NOT NULL DEFAULT 'FICHE_NUMERIQUE',
    "id_local" TEXT,
    "numero_depot" TEXT,
    "poste_id" TEXT,
    "site_saisie" TEXT,
    "saisi_le" TIMESTAMP(3),
    "conflit_synchro" TEXT,
    "rendez_vous_le" TIMESTAMP(3),
    "rendez_vous_lieu" TEXT,
    "fiche_remise_le" TIMESTAMP(3),
    "fiche_remise_par_id" TEXT,
    "noms" TEXT NOT NULL,
    "prenoms" TEXT NOT NULL,
    "date_naissance" TIMESTAMP(3) NOT NULL,
    "lieu_naissance" TEXT NOT NULL,
    "sexe" TEXT NOT NULL,
    "nationalite" TEXT NOT NULL,
    "region" TEXT,
    "departement" TEXT,
    "telephone" TEXT,
    "email" TEXT,
    "nature_bac" TEXT,
    "annee_bac" INTEGER,
    "mention_bac" TEXT,
    "diplome_acces" TEXT,
    "niveau_demande_id" TEXT NOT NULL,
    "filiere_demandee_id" TEXT NOT NULL,
    "specialite_demandee_id" TEXT,
    "statut" "statut_dossier" NOT NULL DEFAULT 'BROUILLON',
    "motif_statut" TEXT,
    "doublon_possible_avec_id" TEXT,
    "etudiant_id" TEXT,
    "saisi_par_id" TEXT NOT NULL,
    "valide_par_id" TEXT,
    "valide_le" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifie_le" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dossier_preinscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "piece_dossier" (
    "id" TEXT NOT NULL,
    "dossier_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "fichier_chemin" TEXT NOT NULL,
    "empreinte" TEXT NOT NULL,
    "conforme" BOOLEAN,
    "remarque" TEXT,
    "numero_recu" TEXT,
    "banque" TEXT,
    "montant" INTEGER,
    "date_paiement" TIMESTAMP(3),
    "depose_par_id" TEXT NOT NULL,
    "depose_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "annulee" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "piece_dossier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compteur_matricule" (
    "id" TEXT NOT NULL,
    "cle" TEXT NOT NULL,
    "dernier" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "compteur_matricule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "correction_identite" (
    "id" TEXT NOT NULL,
    "etudiant_id" TEXT NOT NULL,
    "champ" TEXT NOT NULL,
    "ancienne_valeur" TEXT NOT NULL,
    "nouvelle_valeur" TEXT NOT NULL,
    "motif" TEXT NOT NULL,
    "justificatif_chemin" TEXT,
    "statut" "statut_correction" NOT NULL DEFAULT 'DEMANDEE',
    "demande_par_id" TEXT NOT NULL,
    "traite_par_id" TEXT,
    "traite_le" TIMESTAMP(3),
    "motif_rejet" TEXT,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "correction_identite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "poste_hors_ligne" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "agents" TEXT[],
    "enrole_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "enrole_par_id" TEXT NOT NULL,
    "valide_jusqua" TIMESTAMP(3) NOT NULL,
    "revoque_le" TIMESTAMP(3),
    "motif_revocation" TEXT,
    "derniere_synchro" TIMESTAMP(3),

    CONSTRAINT "poste_hors_ligne_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lot_synchronisation" (
    "id" TEXT NOT NULL,
    "poste_id" TEXT NOT NULL,
    "agent_id" TEXT NOT NULL,
    "debut" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fin" TIMESTAMP(3),
    "recus" INTEGER NOT NULL DEFAULT 0,
    "acceptes" INTEGER NOT NULL DEFAULT 0,
    "en_conflit" INTEGER NOT NULL DEFAULT 0,
    "refuses" INTEGER NOT NULL DEFAULT 0,
    "rapport" JSONB NOT NULL,

    CONSTRAINT "lot_synchronisation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lot_lecture" (
    "id" TEXT NOT NULL,
    "usage" "usage_lecture" NOT NULL,
    "epreuve_id" TEXT,
    "dossier_id" TEXT,
    "fichier_chemin" TEXT NOT NULL,
    "empreinte" TEXT NOT NULL,
    "statut" "statut_lot_lecture" NOT NULL DEFAULT 'LECTURE_EN_COURS',
    "pages" INTEGER NOT NULL,
    "auteur_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lot_lecture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "champ_lu" (
    "id" TEXT NOT NULL,
    "lot_id" TEXT NOT NULL,
    "page" INTEGER NOT NULL,
    "zone" JSONB NOT NULL,
    "cible" TEXT NOT NULL,
    "valeur_proposee" TEXT,
    "confiance" DECIMAL(4,3) NOT NULL,
    "alerte" TEXT,
    "valeur_retenue" TEXT,
    "confirme_par_id" TEXT,
    "confirme_le" TIMESTAMP(3),

    CONSTRAINT "champ_lu_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "etablissement_version_key" ON "etablissement"("version");

-- CreateIndex
CREATE UNIQUE INDEX "traduction_langue_source_cle_source_langue_cible_key" ON "traduction"("langue_source", "cle_source", "langue_cible");

-- CreateIndex
CREATE UNIQUE INDEX "annee_academique_libelle_key" ON "annee_academique"("libelle");

-- CreateIndex
CREATE UNIQUE INDEX "jeu_regles_annee_id_version_key" ON "jeu_regles"("annee_id", "version");

-- CreateIndex
CREATE UNIQUE INDEX "cycle_code_key" ON "cycle"("code");

-- CreateIndex
CREATE UNIQUE INDEX "niveau_code_key" ON "niveau"("code");

-- CreateIndex
CREATE UNIQUE INDEX "filiere_code_key" ON "filiere"("code");

-- CreateIndex
CREATE UNIQUE INDEX "specialite_code_key" ON "specialite"("code");

-- CreateIndex
CREATE UNIQUE INDEX "formation_annee_id_niveau_id_filiere_id_specialite_id_key" ON "formation"("annee_id", "niveau_id", "filiere_id", "specialite_id");

-- CreateIndex
CREATE UNIQUE INDEX "ue_formation_id_code_key" ON "ue"("formation_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "matiere_ue_id_code_key" ON "matiere"("ue_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "enseignant_code_key" ON "enseignant"("code");

-- CreateIndex
CREATE UNIQUE INDEX "enseignant_utilisateur_id_key" ON "enseignant"("utilisateur_id");

-- CreateIndex
CREATE INDEX "affectation_enseignement_enseignant_id_idx" ON "affectation_enseignement"("enseignant_id");

-- CreateIndex
CREATE INDEX "affectation_enseignement_matiere_id_idx" ON "affectation_enseignement"("matiere_id");

-- CreateIndex
CREATE UNIQUE INDEX "salle_nom_key" ON "salle"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "etudiant_matricule_key" ON "etudiant"("matricule");

-- CreateIndex
CREATE UNIQUE INDEX "inscription_etudiant_id_annee_libelle_key" ON "inscription"("etudiant_id", "annee_libelle");

-- CreateIndex
CREATE UNIQUE INDEX "ligne_programme_inscription_id_matiere_id_key" ON "ligne_programme"("inscription_id", "matiere_id");

-- CreateIndex
CREATE INDEX "acquis_etudiant_id_niveau_code_idx" ON "acquis"("etudiant_id", "niveau", "code");

-- CreateIndex
CREATE UNIQUE INDEX "paiement_code_qr_key" ON "paiement"("code_qr");

-- CreateIndex
CREATE UNIQUE INDEX "paiement_banque_numero_recu_key" ON "paiement"("banque", "numero_recu");

-- CreateIndex
CREATE UNIQUE INDEX "session_annee_id_semestre_type_key" ON "session"("annee_id", "semestre", "type");

-- CreateIndex
CREATE UNIQUE INDEX "note_td_inscription_id_matiere_id_version_key" ON "note_td"("inscription_id", "matiere_id", "version");

-- CreateIndex
CREATE UNIQUE INDEX "epreuve_matiere_id_session_id_key" ON "epreuve"("matiere_id", "session_id");

-- CreateIndex
CREATE UNIQUE INDEX "copie_epreuve_id_numero_anonymat_key" ON "copie"("epreuve_id", "numero_anonymat");

-- CreateIndex
CREATE UNIQUE INDEX "copie_epreuve_id_inscription_id_key" ON "copie"("epreuve_id", "inscription_id");

-- CreateIndex
CREATE UNIQUE INDEX "note_examen_copie_id_version_key" ON "note_examen"("copie_id", "version");

-- CreateIndex
CREATE UNIQUE INDEX "resultat_inscription_id_session_id_niveau_reference_id_exec_key" ON "resultat"("inscription_id", "session_id", "niveau", "reference_id", "execution_id");

-- CreateIndex
CREATE UNIQUE INDEX "liste_jury_jury_id_numero_key" ON "liste_jury"("jury_id", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "utilisateur_identifiant_key" ON "utilisateur"("identifiant");

-- CreateIndex
CREATE UNIQUE INDEX "affectation_role_utilisateur_id_profil_key" ON "affectation_role"("utilisateur_id", "profil");

-- CreateIndex
CREATE UNIQUE INDEX "journal_audit_empreinte_key" ON "journal_audit"("empreinte");

-- CreateIndex
CREATE INDEX "journal_audit_objet_objet_id_idx" ON "journal_audit"("objet", "objet_id");

-- CreateIndex
CREATE INDEX "journal_audit_utilisateur_id_date_idx" ON "journal_audit"("utilisateur_id", "date");

-- CreateIndex
CREATE INDEX "tache_differee_statut_priorite_cree_le_idx" ON "tache_differee"("statut", "priorite", "cree_le");

-- CreateIndex
CREATE UNIQUE INDEX "retenue_resultats_inscription_id_session_id_key" ON "retenue_resultats"("inscription_id", "session_id");

-- CreateIndex
CREATE UNIQUE INDEX "campagne_preinscription_annee_id_key" ON "campagne_preinscription"("annee_id");

-- CreateIndex
CREATE UNIQUE INDEX "dossier_preinscription_reference_externe_key" ON "dossier_preinscription"("reference_externe");

-- CreateIndex
CREATE UNIQUE INDEX "dossier_preinscription_numero_key" ON "dossier_preinscription"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "dossier_preinscription_id_local_key" ON "dossier_preinscription"("id_local");

-- CreateIndex
CREATE UNIQUE INDEX "compteur_matricule_cle_key" ON "compteur_matricule"("cle");

-- CreateIndex
CREATE UNIQUE INDEX "poste_hors_ligne_code_key" ON "poste_hors_ligne"("code");

-- AddForeignKey
ALTER TABLE "jeu_regles" ADD CONSTRAINT "jeu_regles_annee_id_fkey" FOREIGN KEY ("annee_id") REFERENCES "annee_academique"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "niveau" ADD CONSTRAINT "niveau_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "cycle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "specialite" ADD CONSTRAINT "specialite_filiere_id_fkey" FOREIGN KEY ("filiere_id") REFERENCES "filiere"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "formation" ADD CONSTRAINT "formation_annee_id_fkey" FOREIGN KEY ("annee_id") REFERENCES "annee_academique"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "formation" ADD CONSTRAINT "formation_niveau_id_fkey" FOREIGN KEY ("niveau_id") REFERENCES "niveau"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "formation" ADD CONSTRAINT "formation_filiere_id_fkey" FOREIGN KEY ("filiere_id") REFERENCES "filiere"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "formation" ADD CONSTRAINT "formation_specialite_id_fkey" FOREIGN KEY ("specialite_id") REFERENCES "specialite"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ue" ADD CONSTRAINT "ue_formation_id_fkey" FOREIGN KEY ("formation_id") REFERENCES "formation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matiere" ADD CONSTRAINT "matiere_ue_id_fkey" FOREIGN KEY ("ue_id") REFERENCES "ue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affectation_enseignement" ADD CONSTRAINT "affectation_enseignement_matiere_id_fkey" FOREIGN KEY ("matiere_id") REFERENCES "matiere"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affectation_enseignement" ADD CONSTRAINT "affectation_enseignement_enseignant_id_fkey" FOREIGN KEY ("enseignant_id") REFERENCES "enseignant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blocage_etudiant" ADD CONSTRAINT "blocage_etudiant_etudiant_id_fkey" FOREIGN KEY ("etudiant_id") REFERENCES "etudiant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscription" ADD CONSTRAINT "inscription_etudiant_id_fkey" FOREIGN KEY ("etudiant_id") REFERENCES "etudiant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscription" ADD CONSTRAINT "inscription_formation_id_fkey" FOREIGN KEY ("formation_id") REFERENCES "formation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ligne_programme" ADD CONSTRAINT "ligne_programme_inscription_id_fkey" FOREIGN KEY ("inscription_id") REFERENCES "inscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ligne_programme" ADD CONSTRAINT "ligne_programme_matiere_id_fkey" FOREIGN KEY ("matiere_id") REFERENCES "matiere"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ligne_programme" ADD CONSTRAINT "ligne_programme_acquis_id_fkey" FOREIGN KEY ("acquis_id") REFERENCES "acquis"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acquis" ADD CONSTRAINT "acquis_etudiant_id_fkey" FOREIGN KEY ("etudiant_id") REFERENCES "etudiant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acquis" ADD CONSTRAINT "acquis_matiere_id_fkey" FOREIGN KEY ("matiere_id") REFERENCES "matiere"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acquis" ADD CONSTRAINT "acquis_ue_id_fkey" FOREIGN KEY ("ue_id") REFERENCES "ue"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "paiement" ADD CONSTRAINT "paiement_inscription_id_fkey" FOREIGN KEY ("inscription_id") REFERENCES "inscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_annee_id_fkey" FOREIGN KEY ("annee_id") REFERENCES "annee_academique"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "note_td" ADD CONSTRAINT "note_td_inscription_id_fkey" FOREIGN KEY ("inscription_id") REFERENCES "inscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "note_td" ADD CONSTRAINT "note_td_matiere_id_fkey" FOREIGN KEY ("matiere_id") REFERENCES "matiere"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "epreuve" ADD CONSTRAINT "epreuve_matiere_id_fkey" FOREIGN KEY ("matiere_id") REFERENCES "matiere"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "epreuve" ADD CONSTRAINT "epreuve_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "epreuve" ADD CONSTRAINT "epreuve_salle_id_fkey" FOREIGN KEY ("salle_id") REFERENCES "salle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "copie" ADD CONSTRAINT "copie_epreuve_id_fkey" FOREIGN KEY ("epreuve_id") REFERENCES "epreuve"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "copie" ADD CONSTRAINT "copie_inscription_id_fkey" FOREIGN KEY ("inscription_id") REFERENCES "inscription"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "note_examen" ADD CONSTRAINT "note_examen_copie_id_fkey" FOREIGN KEY ("copie_id") REFERENCES "copie"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "execution_calcul" ADD CONSTRAINT "execution_calcul_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "execution_calcul" ADD CONSTRAINT "execution_calcul_jeu_regles_id_fkey" FOREIGN KEY ("jeu_regles_id") REFERENCES "jeu_regles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resultat" ADD CONSTRAINT "resultat_inscription_id_fkey" FOREIGN KEY ("inscription_id") REFERENCES "inscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resultat" ADD CONSTRAINT "resultat_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resultat" ADD CONSTRAINT "resultat_execution_id_fkey" FOREIGN KEY ("execution_id") REFERENCES "execution_calcul"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resultat" ADD CONSTRAINT "resultat_decision_id_fkey" FOREIGN KEY ("decision_id") REFERENCES "decision_jury"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "decision_jury" ADD CONSTRAINT "decision_jury_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "decision_jury" ADD CONSTRAINT "decision_jury_inscription_id_fkey" FOREIGN KEY ("inscription_id") REFERENCES "inscription"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jury" ADD CONSTRAINT "jury_annee_id_fkey" FOREIGN KEY ("annee_id") REFERENCES "annee_academique"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "liste_jury" ADD CONSTRAINT "liste_jury_jury_id_fkey" FOREIGN KEY ("jury_id") REFERENCES "jury"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requete" ADD CONSTRAINT "requete_inscription_id_fkey" FOREIGN KEY ("inscription_id") REFERENCES "inscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requete" ADD CONSTRAINT "requete_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affectation_role" ADD CONSTRAINT "affectation_role_utilisateur_id_fkey" FOREIGN KEY ("utilisateur_id") REFERENCES "utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_edite" ADD CONSTRAINT "document_edite_etablissement_id_fkey" FOREIGN KEY ("etablissement_id") REFERENCES "etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moratoire" ADD CONSTRAINT "moratoire_inscription_id_fkey" FOREIGN KEY ("inscription_id") REFERENCES "inscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retenue_resultats" ADD CONSTRAINT "retenue_resultats_inscription_id_fkey" FOREIGN KEY ("inscription_id") REFERENCES "inscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campagne_preinscription" ADD CONSTRAINT "campagne_preinscription_annee_id_fkey" FOREIGN KEY ("annee_id") REFERENCES "annee_academique"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dossier_preinscription" ADD CONSTRAINT "dossier_preinscription_campagne_id_fkey" FOREIGN KEY ("campagne_id") REFERENCES "campagne_preinscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dossier_preinscription" ADD CONSTRAINT "dossier_preinscription_poste_id_fkey" FOREIGN KEY ("poste_id") REFERENCES "poste_hors_ligne"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dossier_preinscription" ADD CONSTRAINT "dossier_preinscription_etudiant_id_fkey" FOREIGN KEY ("etudiant_id") REFERENCES "etudiant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "piece_dossier" ADD CONSTRAINT "piece_dossier_dossier_id_fkey" FOREIGN KEY ("dossier_id") REFERENCES "dossier_preinscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "correction_identite" ADD CONSTRAINT "correction_identite_etudiant_id_fkey" FOREIGN KEY ("etudiant_id") REFERENCES "etudiant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lot_synchronisation" ADD CONSTRAINT "lot_synchronisation_poste_id_fkey" FOREIGN KEY ("poste_id") REFERENCES "poste_hors_ligne"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "champ_lu" ADD CONSTRAINT "champ_lu_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "lot_lecture"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ───────── Contraintes et droits ajoutés à la main (dossier de conception, partie 60-integrite) ─────────

-- C1 : le montant d'un paiement est strictement positif (F-12).
ALTER TABLE "paiement" ADD CONSTRAINT "paiement_montant_positif" CHECK ("montant" > 0);

-- Le rôle applicatif fseg_app est créé par deploiement/postgresql/installer.sh. Ses privilèges par défaut
-- (ALTER DEFAULT PRIVILEGES FOR ROLE fseg_admin) lui donnent SELECT, INSERT, UPDATE et DELETE sur chaque
-- table créée par les migrations : on retire ici ce qu'il ne doit jamais avoir.

-- C9 : journal d'audit en ajout seul pour l'application (invariant 2).
REVOKE UPDATE, DELETE, TRUNCATE ON "journal_audit" FROM fseg_app;

-- C10 : aucune suppression physique des notes, copies, paiements, décisions du jury, acquis, lignes de
-- programme et dossiers de préinscription (invariant 1) : une correction est une nouvelle version.
REVOKE DELETE, TRUNCATE ON "note_td", "copie", "paiement", "decision_jury", "acquis", "ligne_programme",
  "dossier_preinscription" FROM fseg_app;
