-- AlterTable
ALTER TABLE "moratoire" ADD COLUMN     "montant_a_atteindre" INTEGER,
ADD COLUMN     "motif_validation" TEXT,
ADD COLUMN     "pieces" JSONB,
ADD COLUMN     "reference" TEXT,
ADD COLUMN     "session_id" TEXT,
ALTER COLUMN "reference_decision" DROP NOT NULL,
ALTER COLUMN "date_decision" DROP NOT NULL;

-- CreateTable
CREATE TABLE "piece_moratoire" (
    "id" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "libelle_en" TEXT,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "cree_par_id" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "piece_moratoire_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "moratoire_reference_key" ON "moratoire"("reference");

-- AddForeignKey
ALTER TABLE "moratoire" ADD CONSTRAINT "moratoire_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "session"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Moratoires saisis avant le nouveau circuit (RG-61) : une référence automatique est attribuée à chacun, dans l'ordre
-- de saisie ; un moratoire qui ne couvre qu'un semestre est rattaché à la session normale de ce semestre si elle
-- existe. Les autres gardent leurs semestres (écart documenté dans le journal du 23/12/2026).
UPDATE "moratoire" m SET "reference" = r.reference
FROM (
  SELECT id,
    COALESCE((SELECT NULLIF(TRIM("sigle_faculte"), '') FROM "etablissement" WHERE "en_vigueur" LIMIT 1), 'FSEG')
      || '-MOR-' || EXTRACT(YEAR FROM "cree_le")::int || '-'
      || LPAD(ROW_NUMBER() OVER (PARTITION BY EXTRACT(YEAR FROM "cree_le") ORDER BY "cree_le", id)::text, 4, '0') AS reference
  FROM "moratoire"
) r
WHERE m.id = r.id;

UPDATE "moratoire" m SET "session_id" = s.id
FROM "inscription" i, "formation" f, "session" s
WHERE i.id = m."inscription_id" AND f.id = i."formation_id" AND s."annee_id" = f."annee_id"
  AND s."type" = 'NORMALE' AND cardinality(m."semestres") = 1 AND s."semestre" = m."semestres"[1];

-- Une seule demande en cours ou active par inscription et par session (RG-61).
CREATE UNIQUE INDEX "moratoire_inscription_session_actif" ON "moratoire"("inscription_id", "session_id") WHERE "statut" = 'ACTIF' AND "session_id" IS NOT NULL;

-- Invariant 1 : une pièce n'est jamais supprimée (désactivée).
REVOKE DELETE, TRUNCATE ON "piece_moratoire" FROM fseg_app;
