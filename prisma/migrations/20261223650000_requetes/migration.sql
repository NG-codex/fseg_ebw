-- Requêtes des étudiants (É-16, F-37 à F-39, RG-15) : numéro REQ-AAAA-NNNN et version (invariant 10).
ALTER TABLE "requete" ADD COLUMN "numero" TEXT;
ALTER TABLE "requete" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
CREATE UNIQUE INDEX "requete_numero_key" ON "requete"("numero");
