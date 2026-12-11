-- Reçus de paiement (É-07, I1-09) : certification par le service financier (auteur de la saisie), motif d'un
-- dépassement des droits annuels (RG-08), circuit d'annulation demande → validation ou refus (F-13), version.
-- AlterTable
ALTER TABLE "paiement" ADD COLUMN     "annulation_demandee_le" TIMESTAMP(3),
ADD COLUMN     "annulation_refusee_le" TIMESTAMP(3),
ADD COLUMN     "annulation_refusee_par_id" TEXT,
ADD COLUMN     "annulation_validee_le" TIMESTAMP(3),
ADD COLUMN     "certifie_saisi_par_id" TEXT,
ADD COLUMN     "motif_depassement" TEXT,
ADD COLUMN     "motif_refus_annulation" TEXT,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

