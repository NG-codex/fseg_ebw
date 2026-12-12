-- Maquette (É-03), règles d'évaluation (É-04), enseignants et affectations (É-19) : année en préparation, circuit du jeu de règles, versions, contraintes C4, C5, C7 et responsable unique (RG-40).
-- CreateEnum
CREATE TYPE "statut_jeu_regles" AS ENUM ('BROUILLON', 'EN_ATTENTE', 'VALIDE');

-- AlterEnum
ALTER TYPE "statut_annee" ADD VALUE 'EN_PREPARATION';

-- AlterTable
ALTER TABLE "annee_academique" ADD COLUMN     "cloture_le" TIMESTAMP(3),
ADD COLUMN     "cloture_par_id" TEXT,
ADD COLUMN     "motif_cloture" TEXT,
ADD COLUMN     "valide_le" TIMESTAMP(3),
ADD COLUMN     "valide_par_id" TEXT,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "enseignant" ADD COLUMN     "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "formation" ADD COLUMN     "maquette_validee_le" TIMESTAMP(3),
ADD COLUMN     "maquette_validee_par_id" TEXT,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "jeu_regles" ADD COLUMN     "revision" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "soumis_le" TIMESTAMP(3),
ADD COLUMN     "soumis_par_id" TEXT,
ADD COLUMN     "statut" "statut_jeu_regles" NOT NULL DEFAULT 'BROUILLON',
ADD COLUMN     "valide_le" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "matiere" ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "ue" ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;


-- Jeux de règles déjà validés (jeu de données de développement) : statut VALIDE.
UPDATE "jeu_regles" SET "statut" = 'VALIDE', "valide_le" = "cree_le" WHERE "valide_par_id" IS NOT NULL;

-- C4 (RG-02) : pondération de la matière, chaque poids entre 0 et 100, somme = 100.
ALTER TABLE "matiere" ADD CONSTRAINT "matiere_poids_c4" CHECK (
  "poids_ee" BETWEEN 0 AND 100 AND "poids_td" BETWEEN 0 AND 100 AND "poids_tpe" BETWEEN 0 AND 100
  AND "poids_ee" + "poids_td" + "poids_tpe" = 100
);

-- C5 (RG-05) : crédits strictement positifs, pour la matière et pour l'UE.
ALTER TABLE "matiere" ADD CONSTRAINT "matiere_credits_c5" CHECK ("credits" > 0);
ALTER TABLE "ue" ADD CONSTRAINT "ue_credits_c5" CHECK ("credits" > 0);
ALTER TABLE "ue" ADD CONSTRAINT "ue_semestre" CHECK ("semestre" IN (1, 2));

-- C7 (RG-32) : une seule formation sans spécialité par (année, niveau, filière) ; l'unicité à quatre colonnes
-- ne la garantit pas, PostgreSQL acceptant plusieurs NULL.
CREATE UNIQUE INDEX "formation_sans_specialite_c7" ON "formation" ("annee_id", "niveau_id", "filiere_id")
  WHERE "specialite_id" IS NULL;

-- RG-40 : un seul responsable validé en cours (sans date de fin) par matière.
CREATE UNIQUE INDEX "affectation_responsable_unique" ON "affectation_enseignement" ("matiere_id")
  WHERE "role" = 'RESPONSABLE' AND "statut" = 'VALIDEE' AND "date_fin" IS NULL;
