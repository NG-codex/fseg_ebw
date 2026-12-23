-- Pièce jointe d'une demande de moratoire (É-25, F-61) : PDF ou image du dossier, consultée par le responsable de la
-- faculté avant sa décision. Jamais supprimée physiquement (invariant 1, contrôle C10).
-- CreateTable
CREATE TABLE "piece_jointe_moratoire" (
    "id" TEXT NOT NULL,
    "moratoire_id" TEXT NOT NULL,
    "nom_fichier" TEXT NOT NULL,
    "type_mime" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "fichier_chemin" TEXT NOT NULL,
    "empreinte" TEXT NOT NULL,
    "depose_par_id" TEXT NOT NULL,
    "depose_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "piece_jointe_moratoire_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "piece_jointe_moratoire_moratoire_id_idx" ON "piece_jointe_moratoire"("moratoire_id");

-- AddForeignKey
ALTER TABLE "piece_jointe_moratoire" ADD CONSTRAINT "piece_jointe_moratoire_moratoire_id_fkey" FOREIGN KEY ("moratoire_id") REFERENCES "moratoire"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Invariant 1 (C10) : aucune suppression par le rôle applicatif.
REVOKE DELETE, TRUNCATE ON "piece_jointe_moratoire" FROM fseg_app;
