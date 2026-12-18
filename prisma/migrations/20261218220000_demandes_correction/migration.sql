-- Demandes de correction (RG-57, É-30 ; décision du chef de produit du 18/12/2026) : en-tête de copie, note
-- d'examen, note de TD, maquette et identité de l'établissement, déposées par un compte et traitées par un autre.
-- Les privilèges de fseg_app sur la nouvelle table viennent des privilèges par défaut (scripts/sql/droits.sql).
-- CreateEnum
CREATE TYPE "objet_demande_correction" AS ENUM ('EN_TETE', 'NOTE_EXAMEN', 'NOTE_TD', 'MAQUETTE', 'ETABLISSEMENT');

-- CreateEnum
CREATE TYPE "statut_demande_correction" AS ENUM ('EN_ATTENTE', 'APPLIQUEE', 'TRAITEE', 'REFUSEE', 'ANNULEE');

-- CreateTable
CREATE TABLE "demande_correction" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "objet" "objet_demande_correction" NOT NULL,
    "session_id" TEXT,
    "epreuve_id" TEXT,
    "copie_id" TEXT,
    "matiere_id" TEXT,
    "inscription_id" TEXT,
    "cible" TEXT,
    "valeur_actuelle" JSONB,
    "valeur_proposee" JSONB NOT NULL,
    "motif" TEXT NOT NULL,
    "piece_reference" TEXT,
    "statut" "statut_demande_correction" NOT NULL DEFAULT 'EN_ATTENTE',
    "recalcul_requis" BOOLEAN NOT NULL DEFAULT false,
    "demande_par_id" TEXT NOT NULL,
    "demande_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "traite_par_id" TEXT,
    "traite_le" TIMESTAMP(3),
    "motif_decision" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "demande_correction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "demande_correction_numero_key" ON "demande_correction"("numero");

-- CreateIndex
CREATE INDEX "demande_correction_statut_objet_idx" ON "demande_correction"("statut", "objet");

-- CreateIndex
CREATE INDEX "demande_correction_demande_par_id_idx" ON "demande_correction"("demande_par_id");

-- CreateIndex
CREATE INDEX "demande_correction_epreuve_id_idx" ON "demande_correction"("epreuve_id");

-- CreateIndex
CREATE INDEX "demande_correction_matiere_id_idx" ON "demande_correction"("matiere_id");

-- AddForeignKey
ALTER TABLE "demande_correction" ADD CONSTRAINT "demande_correction_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "session"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "demande_correction" ADD CONSTRAINT "demande_correction_epreuve_id_fkey" FOREIGN KEY ("epreuve_id") REFERENCES "epreuve"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "demande_correction" ADD CONSTRAINT "demande_correction_copie_id_fkey" FOREIGN KEY ("copie_id") REFERENCES "copie"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "demande_correction" ADD CONSTRAINT "demande_correction_matiere_id_fkey" FOREIGN KEY ("matiere_id") REFERENCES "matiere"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "demande_correction" ADD CONSTRAINT "demande_correction_inscription_id_fkey" FOREIGN KEY ("inscription_id") REFERENCES "inscription"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- C10 : une demande n'est jamais supprimée (invariant 1) ; annulation et refus sont des statuts motivés.
REVOKE DELETE, TRUNCATE ON "demande_correction" FROM fseg_app;
