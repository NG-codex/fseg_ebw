-- Nombre de présents à l'épreuve comparé aux copies (RG-56, É-10, É-12) : un écart bloque la fin de saisie des
-- en-têtes et le contrôle (décision du chef de produit du 18/12/2026).
ALTER TABLE "epreuve" ADD COLUMN "nombre_presents" INTEGER,
ADD COLUMN "reference_presents" TEXT,
ADD COLUMN "presents_saisis_par_id" TEXT,
ADD COLUMN "presents_saisis_le" TIMESTAMP(3);
