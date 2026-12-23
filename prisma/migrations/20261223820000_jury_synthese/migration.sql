-- Jury de synthèse et listes signées (RG-44, W-09, DA-75) ; éléments de délibération signés (W-07 étape 4).
ALTER TABLE "jury" ADD COLUMN "session_id" TEXT;
ALTER TABLE "jury" ADD CONSTRAINT "jury_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "session"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "liste_jury" ADD COLUMN "valide_par_id" TEXT,
ADD COLUMN "valide_le" TIMESTAMP(3),
ADD COLUMN "motif_validation" TEXT,
ADD COLUMN "signee_par_id" TEXT,
ADD COLUMN "signee_le" TIMESTAMP(3);

ALTER TABLE "session" ADD COLUMN "elements_deliberation_empreinte" TEXT,
ADD COLUMN "elements_deliberation_depose_le" TIMESTAMP(3),
ADD COLUMN "elements_deliberation_depose_par_id" TEXT;

-- Invariant 1 (contrôle C10) : un jury et ses listes ne sont jamais supprimés physiquement.
REVOKE DELETE, TRUNCATE ON "jury", "liste_jury" FROM fseg_app;

-- RG-44 : une liste signée (PDF déposé) est figée ; une erreur se corrige par une liste rectificative.
CREATE FUNCTION liste_jury_figee() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.statut = 'SIGNEE' THEN
    RAISE EXCEPTION 'liste du jury % signée : figée (RG-44)', OLD.id USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER liste_jury_figee BEFORE UPDATE ON "liste_jury" FOR EACH ROW EXECUTE FUNCTION liste_jury_figee();
