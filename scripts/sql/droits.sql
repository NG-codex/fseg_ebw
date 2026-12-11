-- Droits à l'intérieur d'une base (lancé en superutilisateur, connecté à la base concernée, après base.sql).
-- fseg_admin possède le schéma (migrations) ; fseg_app lit et écrit les données, sans créer ni modifier de
-- structure. Les privilèges par défaut couvrent les tables des futures migrations.
-- NB : le retrait de UPDATE/DELETE sur JournalAudit pour fseg_app est fait par la migration (tâche I0-02).
SET client_min_messages = warning;
ALTER SCHEMA public OWNER TO fseg_admin;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO fseg_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES    IN SCHEMA public TO fseg_app;
GRANT USAGE, SELECT, UPDATE           ON ALL SEQUENCES IN SCHEMA public TO fseg_app;
GRANT EXECUTE                         ON ALL FUNCTIONS IN SCHEMA public TO fseg_app;
ALTER DEFAULT PRIVILEGES FOR ROLE fseg_admin IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES    TO fseg_app;
ALTER DEFAULT PRIVILEGES FOR ROLE fseg_admin IN SCHEMA public GRANT USAGE, SELECT, UPDATE           ON SEQUENCES TO fseg_app;
ALTER DEFAULT PRIVILEGES FOR ROLE fseg_admin IN SCHEMA public GRANT EXECUTE                         ON FUNCTIONS TO fseg_app;
