-- Renvoi en brouillon d'une version soumise de l'identité de l'établissement par le dépôt d'une demande de
-- correction (RG-57, objet ETABLISSEMENT) : la version garde la demande qui l'a renvoyée, montrée sur É-21.
-- AlterTable
ALTER TABLE "etablissement" ADD COLUMN     "renvoi_demande_id" TEXT;

-- AddForeignKey
ALTER TABLE "etablissement" ADD CONSTRAINT "etablissement_renvoi_demande_id_fkey" FOREIGN KEY ("renvoi_demande_id") REFERENCES "demande_correction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
