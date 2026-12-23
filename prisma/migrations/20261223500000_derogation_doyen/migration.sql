-- Dérogation du Doyen (RG-50, DA-64, décision de l'utilisateur du 23/12/2026, à confirmer par la FSEG) : en équipe
-- réduite, un cumul incompatible reste sans effet tant que le responsable de la faculté ne l'a pas validé
-- expressément ; son motif est conservé sur l'affectation. Les affectations existantes ne changent pas.
-- AlterTable
ALTER TABLE "affectation_role" ADD COLUMN "motif_validation" TEXT;
