-- Comptes : nom et prénoms séparés (contrat de l'interface, É-27) ; sessions de connexion (É-01, DA-29).

-- Nom complet → nom (les prénoms restent vides pour les comptes déjà créés ; corrigeables dans É-20).
ALTER TABLE "utilisateur" ADD COLUMN "nom" TEXT, ADD COLUMN "prenoms" TEXT NOT NULL DEFAULT '';
UPDATE "utilisateur" SET "nom" = "nom_complet";
ALTER TABLE "utilisateur" ALTER COLUMN "nom" SET NOT NULL;
ALTER TABLE "utilisateur" DROP COLUMN "nom_complet";

-- CreateTable
CREATE TABLE "session_connexion" (
    "id" TEXT NOT NULL,
    "utilisateur_id" TEXT NOT NULL,
    "empreinte_jeton" CHAR(64) NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "derniere_activite" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fermee_le" TIMESTAMP(3),
    "motif_fermeture" TEXT,
    "adresse_ip" TEXT,

    CONSTRAINT "session_connexion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "session_connexion_empreinte_jeton_key" ON "session_connexion"("empreinte_jeton");

-- CreateIndex
CREATE INDEX "session_connexion_utilisateur_id_idx" ON "session_connexion"("utilisateur_id");

-- AddForeignKey
ALTER TABLE "session_connexion" ADD CONSTRAINT "session_connexion_utilisateur_id_fkey" FOREIGN KEY ("utilisateur_id") REFERENCES "utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
