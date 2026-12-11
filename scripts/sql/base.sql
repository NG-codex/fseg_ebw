-- Création d'une base de l'application et droits de connexion (bases fseg et fseg_test).
-- Variable psql : db. Lancé en superutilisateur, base postgres, après roles.sql.
SET client_min_messages = warning;
SELECT format('CREATE DATABASE %I OWNER fseg_admin ENCODING ''UTF8'' TEMPLATE template0', :'db')
  WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = :'db')\gexec
SELECT format('ALTER DATABASE %I OWNER TO fseg_admin', :'db')\gexec
SELECT format('REVOKE ALL ON DATABASE %I FROM PUBLIC', :'db')\gexec
SELECT format('GRANT CONNECT, TEMPORARY ON DATABASE %I TO fseg_app', :'db')\gexec
