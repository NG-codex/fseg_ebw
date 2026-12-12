#!/bin/sh
# Démarrage du conteneur de l'API : migrations du dépôt appliquées avec le rôle fseg_admin (DATABASE_URL), puis
# l'API avec le rôle applicatif fseg_app (DATABASE_URL_APP). Un échec de migration arrête le conteneur.
set -e
: "${DATABASE_URL:?DATABASE_URL (rôle fseg_admin, migrations) manquante}"
: "${DATABASE_URL_APP:?DATABASE_URL_APP (rôle fseg_app) manquante}"
cd /app
node node_modules/prisma/build/index.js migrate deploy
exec node apps/api/dist/main.js
