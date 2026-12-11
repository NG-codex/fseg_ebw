-- Moratoires (É-25) : statut REFUSE, motif, auteur et date du changement de statut, version ; une décision par étudiant.

-- AlterEnum
ALTER TYPE "statut_moratoire" ADD VALUE 'REFUSE';

-- AlterTable
ALTER TABLE "moratoire" ADD COLUMN     "motif_statut" TEXT,
ADD COLUMN     "statut_le" TIMESTAMP(3),
ADD COLUMN     "statut_par_id" TEXT,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- CreateIndex
CREATE UNIQUE INDEX "moratoire_inscription_id_reference_decision_key" ON "moratoire"("inscription_id", "reference_decision");

