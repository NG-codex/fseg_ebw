-- Rôles de l'application (dossier de conception § 4 et parties/95-exploitation.md P1, DA-21).
--   fseg_admin : propriétaire des bases, joue les migrations (CREATEDB : base fantôme de « prisma migrate dev ») ;
--   fseg_app   : rôle de l'API en exécution (lecture et écriture des données, aucune structure).
-- Variables psql : pw_admin, pw_app. Lancé en superutilisateur, base postgres.
-- Source unique pour le poste de développement (envsetting.sh) et la base jetable de l'intégration continue
-- (scripts/ci/preparer-base-test.sh) : les deux environnements ont les mêmes rôles et les mêmes droits.
SET client_min_messages = warning;
SELECT 'CREATE ROLE fseg_admin LOGIN CREATEDB' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'fseg_admin')\gexec
SELECT 'CREATE ROLE fseg_app LOGIN'            WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'fseg_app')\gexec
ALTER ROLE fseg_admin LOGIN CREATEDB NOSUPERUSER PASSWORD :'pw_admin';
ALTER ROLE fseg_app   LOGIN NOCREATEDB NOSUPERUSER PASSWORD :'pw_app';
