-- Circuit de l'examen (I2-02, I2-04 à I2-06) : historique des états de session (frise d'É-13), épreuve par code
-- de matière (toutes formations confondues), plages de numéros, fins de saisie (RG-53), contrôle de l'épreuve,
-- référence du pointage des associations, version ; copie : annulation et rattachement motivés, version.
-- Les unicités RG-18 de la copie deviennent des index uniques PARTIELS (copies non annulées) : une association
-- annulée par le responsable des examens libère le numéro et l'étudiant, sans suppression (invariant 1).
-- DropIndex
DROP INDEX "copie_epreuve_id_inscription_id_key";

-- DropIndex
DROP INDEX "copie_epreuve_id_numero_anonymat_key";

-- AlterTable
ALTER TABLE "copie" ADD COLUMN     "annulee_le" TIMESTAMP(3),
ADD COLUMN     "annulee_par_id" TEXT,
ADD COLUMN     "motif_rattachement" TEXT,
ADD COLUMN     "rattachee_le" TIMESTAMP(3),
ADD COLUMN     "rattachee_par_id" TEXT,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "epreuve" ADD COLUMN     "code_matiere" TEXT NOT NULL,
ADD COLUMN     "en_tetes_termines_le" TIMESTAMP(3),
ADD COLUMN     "en_tetes_termines_par_id" TEXT,
ADD COLUMN     "intervalles" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "notes_terminees_le" TIMESTAMP(3),
ADD COLUMN     "notes_terminees_par_id" TEXT,
ADD COLUMN     "notes_validees_le" TIMESTAMP(3),
ADD COLUMN     "notes_validees_par_id" TEXT,
ADD COLUMN     "reference_pointage_associations" TEXT,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "historique_etat_session" (
    "id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "etat_avant" "etat_session",
    "etat" "etat_session" NOT NULL,
    "action" TEXT NOT NULL,
    "motif" TEXT,
    "par_id" TEXT NOT NULL,
    "le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historique_etat_session_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "historique_etat_session_session_id_le_idx" ON "historique_etat_session"("session_id", "le");

-- CreateIndex
CREATE INDEX "copie_epreuve_id_numero_anonymat_idx" ON "copie"("epreuve_id", "numero_anonymat");

-- CreateIndex
CREATE INDEX "copie_epreuve_id_inscription_id_idx" ON "copie"("epreuve_id", "inscription_id");

-- CreateIndex
CREATE UNIQUE INDEX "epreuve_session_id_code_matiere_key" ON "epreuve"("session_id", "code_matiere");

-- AddForeignKey
ALTER TABLE "historique_etat_session" ADD CONSTRAINT "historique_etat_session_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- RG-18 : (épreuve, n° d'anonymat) et (épreuve, inscription) uniques parmi les copies non annulées.
CREATE UNIQUE INDEX "copie_epreuve_numero_actif_key" ON "copie"("epreuve_id", "numero_anonymat") WHERE NOT "annulee";
CREATE UNIQUE INDEX "copie_epreuve_inscription_active_key" ON "copie"("epreuve_id", "inscription_id")
  WHERE NOT "annulee" AND "inscription_id" IS NOT NULL;

-- C10 (invariant 1) : une note d'examen n'est jamais modifiée ni supprimée (une correction est une nouvelle
-- version) ; l'historique des états d'une session est en ajout seul.
REVOKE UPDATE, DELETE, TRUNCATE ON "note_examen", "historique_etat_session" FROM fseg_app;
