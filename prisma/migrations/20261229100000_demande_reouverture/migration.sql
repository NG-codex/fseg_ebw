-- Réouverture d'une session verrouillée en deux étapes (RG-14, quatre yeux) : le responsable des examens la demande
-- avec un motif (F-78 E), le responsable de la faculté rouvre la session ou refuse avec un motif (F-78 V).

-- CreateTable
CREATE TABLE "demande_reouverture" (
    "id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "statut" "statut_demande_publication" NOT NULL DEFAULT 'EN_ATTENTE',
    "motif" TEXT NOT NULL,
    "demande_par_id" TEXT NOT NULL,
    "demande_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decision_par_id" TEXT,
    "decision_le" TIMESTAMP(3),
    "motif_decision" TEXT,

    CONSTRAINT "demande_reouverture_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "demande_reouverture_session_id_idx" ON "demande_reouverture"("session_id");

-- Aucune suppression physique (invariant 1) : une demande refusée ou validée est close, jamais effacée.
REVOKE DELETE, TRUNCATE ON "demande_reouverture" FROM fseg_app;

-- Une seule demande en attente par session.
CREATE UNIQUE INDEX "demande_reouverture_session_en_attente" ON "demande_reouverture"("session_id") WHERE "statut" = 'EN_ATTENTE';
