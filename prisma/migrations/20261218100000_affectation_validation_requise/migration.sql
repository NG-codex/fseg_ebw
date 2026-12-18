-- Cumul incompatible soumis à la validation du responsable de la faculté (separation.approbation_rf, partie 86).
ALTER TABLE "affectation_role" ADD COLUMN "validation_requise" BOOLEAN NOT NULL DEFAULT false;
