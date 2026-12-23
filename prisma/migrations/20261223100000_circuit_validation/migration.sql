-- Circuit de validation d'une épreuve (RG-59, RG-60) : levée d'anonymat datée, motivée, avec les alertes du moment.
ALTER TABLE "epreuve" ADD COLUMN "anonymat_leve_le" TIMESTAMP(3);
ALTER TABLE "epreuve" ADD COLUMN "anonymat_leve_par_id" TEXT;
ALTER TABLE "epreuve" ADD COLUMN "motif_levee" TEXT;
ALTER TABLE "epreuve" ADD COLUMN "alertes_levee" JSONB NOT NULL DEFAULT '[]';
