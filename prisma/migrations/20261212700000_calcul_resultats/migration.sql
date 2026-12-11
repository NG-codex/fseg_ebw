-- Calcul de la session et résultats (I2-07, I2-08) : exécution numérotée avec sa référence imprimable, empreintes
-- des entrées et des sorties, sorties du moteur conservées (statistiques, classement, admis au rattrapage, acquis
-- à créer) ; résultats complétés (TPE, examen délibéré, crédits, origine de l'acquisition, « (R) », mention anglaise).
-- La table execution_calcul est vide avant cette migration (calcul non routé jusqu'ici).

-- CreateEnum
CREATE TYPE "acquisition" AS ENUM ('NOTE', 'COMPENSATION', 'DISPENSE', 'DECISION_JURY');

-- AlterTable
ALTER TABLE "execution_calcul" ADD COLUMN     "acquis_a_creer" JSONB NOT NULL,
ADD COLUMN     "admis_rattrapage" JSONB NOT NULL,
ADD COLUMN     "classement" JSONB NOT NULL,
ADD COLUMN     "empreinte_sorties" TEXT NOT NULL,
ADD COLUMN     "numero" INTEGER NOT NULL,
ADD COLUMN     "reference" TEXT NOT NULL,
ADD COLUMN     "statistiques" JSONB NOT NULL;

-- AlterTable
ALTER TABLE "resultat" ADD COLUMN     "acquisition" "acquisition",
ADD COLUMN     "credits" DECIMAL(5,2),
ADD COLUMN     "credits_calcules" DECIMAL(5,2),
ADD COLUMN     "dispensee" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "mention_en" TEXT,
ADD COLUMN     "mention_rattrapage" TEXT,
ADD COLUMN     "note_examen_deliberee" DECIMAL(5,2),
ADD COLUMN     "note_tpe" DECIMAL(5,2),
ADD COLUMN     "type_ligne" "type_ligne_programme",
ADD COLUMN     "ue_id" TEXT,
ALTER COLUMN "statut" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "execution_calcul_reference_key" ON "execution_calcul"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "execution_calcul_session_id_numero_key" ON "execution_calcul"("session_id", "numero");

-- CreateIndex
CREATE INDEX "resultat_execution_id_niveau_reference_id_idx" ON "resultat"("execution_id", "niveau", "reference_id");


-- Exécutions et résultats en ajout seul : un recalcul crée une nouvelle exécution, l'ancienne est conservée.
REVOKE UPDATE, DELETE, TRUNCATE ON "execution_calcul", "resultat" FROM fseg_app;
