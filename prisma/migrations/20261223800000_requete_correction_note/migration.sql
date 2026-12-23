-- Requête fondée (RG-15, É-16) : la décision crée une nouvelle version de la note d'examen et relance le calcul de la
-- session dans la même transaction ; la requête garde la version de note créée et l'exécution du recalcul.
ALTER TABLE "requete" ADD COLUMN "note_examen_id" TEXT;
ALTER TABLE "requete" ADD COLUMN "execution_id" TEXT;
