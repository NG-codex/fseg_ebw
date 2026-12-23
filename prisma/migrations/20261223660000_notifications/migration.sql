-- Notifications dans l'application (circuit OSE / OSN / RE, DA-64) : notification et lecture par compte.
-- CreateTable
CREATE TABLE "notification" (
    "id" TEXT NOT NULL,
    "destinataire_id" TEXT,
    "fonction" TEXT,
    "niveau" TEXT,
    "type" TEXT NOT NULL,
    "cle" TEXT NOT NULL,
    "params" JSONB NOT NULL DEFAULT '{}',
    "lien" TEXT,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cree_par_id" TEXT,

    CONSTRAINT "notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_lecture" (
    "id" TEXT NOT NULL,
    "notification_id" TEXT NOT NULL,
    "utilisateur_id" TEXT NOT NULL,
    "lu_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_lecture_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notification_destinataire_id_idx" ON "notification"("destinataire_id");

-- CreateIndex
CREATE INDEX "notification_fonction_niveau_idx" ON "notification"("fonction", "niveau");

-- CreateIndex
CREATE UNIQUE INDEX "notification_lecture_notification_id_utilisateur_id_key" ON "notification_lecture"("notification_id", "utilisateur_id");

-- AddForeignKey
ALTER TABLE "notification_lecture" ADD CONSTRAINT "notification_lecture_notification_id_fkey" FOREIGN KEY ("notification_id") REFERENCES "notification"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

