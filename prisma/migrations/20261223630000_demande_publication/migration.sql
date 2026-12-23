-- Publication en deux étapes (W-07 étapes 6 et 7, DA-63) : le responsable des examens demande la publication
-- (F-40 E), le responsable de la faculté la valide en publiant ou la refuse avec un motif (F-40 V). La demande est
-- close, jamais supprimée.
-- CreateEnum
CREATE TYPE "statut_demande_publication" AS ENUM ('EN_ATTENTE', 'VALIDEE', 'REFUSEE');

-- CreateTable
CREATE TABLE "demande_publication" (
    "id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "statut" "statut_demande_publication" NOT NULL DEFAULT 'EN_ATTENTE',
    "motif" TEXT NOT NULL,
    "demande_par_id" TEXT NOT NULL,
    "demande_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decision_par_id" TEXT,
    "decision_le" TIMESTAMP(3),
    "motif_decision" TEXT,

    CONSTRAINT "demande_publication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "demande_publication_session_id_idx" ON "demande_publication"("session_id");

-- Aucune suppression physique (invariant 1) : une demande refusée ou validée est close, jamais effacée.
REVOKE DELETE, TRUNCATE ON "demande_publication" FROM fseg_app;

-- Une seule demande en attente par session.
CREATE UNIQUE INDEX "demande_publication_session_en_attente" ON "demande_publication"("session_id") WHERE "statut" = 'EN_ATTENTE';
