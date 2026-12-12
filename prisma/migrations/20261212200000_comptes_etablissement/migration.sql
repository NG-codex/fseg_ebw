-- Comptes et identité de l'établissement (I1-04, I1-05) : version des comptes (invariant 10), date de validation
-- des profils, circuit des versions de l'établissement (brouillon, soumise, validée), contrainte C8.

-- CreateEnum
CREATE TYPE "disposition_pied" AS ENUM ('DEUX_COLONNES', 'CENTREE');

-- CreateEnum
CREATE TYPE "statut_etablissement" AS ENUM ('BROUILLON', 'SOUMISE', 'VALIDEE');

-- AlterTable
ALTER TABLE "affectation_role" ADD COLUMN     "valide_le" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "utilisateur" ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- L'ancienne colonne « version » de l'établissement était le numéro de la version de l'identité : elle devient
-- « numero » ; « version » sert désormais au contrôle de concurrence, comme pour les autres entités.
ALTER TABLE "etablissement" RENAME COLUMN "version" TO "numero";
ALTER INDEX "etablissement_version_key" RENAME TO "etablissement_numero_key";
ALTER TABLE "etablissement" ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "disposition_pied" "disposition_pied" NOT NULL DEFAULT 'DEUX_COLONNES',
ADD COLUMN     "soumise_le" TIMESTAMP(3),
ADD COLUMN     "statut" "statut_etablissement" NOT NULL DEFAULT 'BROUILLON',
ADD COLUMN     "valide_le" TIMESTAMP(3);

-- Versions déjà validées (jeu de données) : statut VALIDEE ; éléments automatiques du pied au nouveau format
-- { élément: { actif, position } }.
UPDATE "etablissement" SET "statut" = 'VALIDEE', "valide_le" = "cree_le" WHERE "valide_par_id" IS NOT NULL;
UPDATE "etablissement" SET "elements_pied" = jsonb_build_object(
  'pagination', jsonb_build_object('actif', COALESCE(("elements_pied"->>'pagination')::boolean, true), 'position', 'DROITE'),
  'dateEdition', jsonb_build_object('actif', COALESCE(("elements_pied"->>'dateEdition')::boolean, true), 'position', 'GAUCHE'),
  'referenceCalcul', jsonb_build_object('actif', COALESCE(("elements_pied"->>'referenceCalcul')::boolean, true), 'position', 'GAUCHE'),
  'versionEntete', jsonb_build_object('actif', COALESCE(("elements_pied"->>'versionEntete')::boolean, false), 'position', 'CENTRE'),
  'empreinte', jsonb_build_object('actif', COALESCE(("elements_pied"->>'empreinte')::boolean, false), 'position', 'DROITE')
) WHERE jsonb_typeof("elements_pied"->'pagination') IS DISTINCT FROM 'object';

-- C8 (partie 60) : une seule version de l'établissement en vigueur.
CREATE UNIQUE INDEX "etablissement_une_en_vigueur" ON "etablissement" ("en_vigueur") WHERE "en_vigueur";
