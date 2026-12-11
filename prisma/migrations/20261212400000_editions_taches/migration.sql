-- Éditions et tâches différées (I1-10, É-17) : format du document (PDF ou Excel), référence unique des documents
-- définitifs (imprimée en pied de page, vérifiable dans É-17), tâche qui produit le fichier ; chemin et empreinte
-- renseignés une fois le fichier produit. Tâche différée : fonction F-xx qui permet de la suivre.
-- CreateEnum
CREATE TYPE "format_edition" AS ENUM ('PDF', 'XLSX');

-- AlterTable
ALTER TABLE "document_edite" ADD COLUMN     "format" "format_edition" NOT NULL DEFAULT 'PDF',
ADD COLUMN     "reference" TEXT,
ADD COLUMN     "tache_id" TEXT,
ALTER COLUMN "fichier_chemin" DROP NOT NULL,
ALTER COLUMN "empreinte" DROP NOT NULL;

-- AlterTable
ALTER TABLE "tache_differee" ADD COLUMN     "fonction" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "document_edite_reference_key" ON "document_edite"("reference");

-- CreateIndex
CREATE INDEX "document_edite_edite_par_id_edite_le_idx" ON "document_edite"("edite_par_id", "edite_le");

