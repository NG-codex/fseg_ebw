-- Notes de TD (I2-03, É-09, RG-01, RG-51, RG-53) : cellule vide = non saisie (colonnes de note facultatives, la
-- note de TD n'est calculée que pour une ligne complète) ; état de la saisie par matière (fin de saisie, validation
-- par le responsable des examens) ; matière du lot d'import NOTES_TD ; contrainte C6 (partie 60) : notes de 0 à 20,
-- les bornes du jeu de règles (8, 12, 20 en CC_SEUL) étant contrôlées par l'application.
-- AlterTable
ALTER TABLE "lot_import" ADD COLUMN     "matiere_id" TEXT;

-- AlterTable
ALTER TABLE "note_td" ALTER COLUMN "presence_participation" DROP NOT NULL,
ALTER COLUMN "controle_continu" DROP NOT NULL,
ALTER COLUMN "total" DROP NOT NULL;

-- CreateTable
CREATE TABLE "saisie_td" (
    "id" TEXT NOT NULL,
    "matiere_id" TEXT NOT NULL,
    "terminee_le" TIMESTAMP(3),
    "terminee_par_id" TEXT,
    "validee_le" TIMESTAMP(3),
    "validee_par_id" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "saisie_td_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "saisie_td_matiere_id_key" ON "saisie_td"("matiere_id");

-- CreateIndex
CREATE INDEX "note_td_matiere_id_idx" ON "note_td"("matiere_id");

-- AddForeignKey
ALTER TABLE "saisie_td" ADD CONSTRAINT "saisie_td_matiere_id_fkey" FOREIGN KEY ("matiere_id") REFERENCES "matiere"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- C6 : notes de TD entre 0 et 20 (les bornes du jeu de règles sont contrôlées à la saisie et à l'import).
ALTER TABLE "note_td" ADD CONSTRAINT "note_td_c6" CHECK (
  ("presence_participation" IS NULL OR "presence_participation" BETWEEN 0 AND 20)
  AND ("controle_continu" IS NULL OR "controle_continu" BETWEEN 0 AND 20)
  AND ("total" IS NULL OR "total" BETWEEN 0 AND 20)
);

-- Invariant 1 : l'état de saisie d'une matière n'est jamais supprimé.
REVOKE DELETE, TRUNCATE ON "saisie_td" FROM fseg_app;
