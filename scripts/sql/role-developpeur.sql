-- Poste de développement seulement (envsetting.sh) : rôle de connexion du développeur par le socket local
-- (authentification « peer », sans mot de passe), membre de fseg_admin pour inspecter et administrer les bases
-- de développement avec psql. Variable psql : me (nom du compte du système). Lancé en superutilisateur.
SET client_min_messages = warning;
SELECT format('CREATE ROLE %I LOGIN', :'me') WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = :'me')\gexec
SELECT format('GRANT fseg_admin TO %I', :'me')\gexec
