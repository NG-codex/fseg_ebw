-- Étudiants (É-06) : coordonnées, saisie de secours et sa validation ; recherche sans accents (unaccent).
CREATE EXTENSION IF NOT EXISTS unaccent;

-- AlterTable
ALTER TABLE "etudiant" ADD COLUMN     "adresse" TEXT,
ADD COLUMN     "motif_secours" TEXT,
ADD COLUMN     "personne_a_prevenir" TEXT,
ADD COLUMN     "secours_valide_le" TIMESTAMP(3),
ADD COLUMN     "secours_valide_par_id" TEXT,
ADD COLUMN     "telephone_prevenir" TEXT;

