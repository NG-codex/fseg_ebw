-- Mode de calcul de la note finale de matière (RG-65, décision de l'utilisateur du 23/12/2026, à confirmer par la
-- FSEG) : choisi par le responsable des examens pour toute la session, PONDERE (maquette, RG-02) par défaut ;
-- les sessions existantes restent pondérées.
-- CreateEnum
CREATE TYPE "mode_calcul" AS ENUM ('PONDERE', 'SIMPLE');

-- AlterTable
ALTER TABLE "session" ADD COLUMN     "mode_calcul" "mode_calcul" NOT NULL DEFAULT 'PONDERE';
