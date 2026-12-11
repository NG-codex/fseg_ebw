#!/usr/bin/env bash
# Périmètre de l'intégration continue : quelles étapes ont du code à contrôler.
# Sortie « clé=valeur » (ajoutée à $GITHUB_OUTPUT par le travail « detection » du workflow) ; résumé lisible
# sur la sortie d'erreur. Une étape sans objet est sautée, jamais en échec : la chaîne est verte dès le socle
# et s'étend d'elle-même quand le code arrive (contrat décrit dans GUIDE-DEVELOPPEMENT.md, « Intégration continue »).
#   api    : apps/api/package.json existe            → tests de l'API sur PostgreSQL jetable
#   web    : apps/web/package.json existe            → (information ; ses tests passent par test:unitaires)
#   images : deploiement/docker/*.Dockerfile existe  → construction et analyse des images Docker
#   e2e    : script racine « test:e2e » déclaré      → bout en bout Playwright sur main et les étiquettes
set -euo pipefail
# shellcheck source=scripts/ci/commun.sh
. "$(dirname "${BASH_SOURCE[0]}")/commun.sh"
cd "$RACINE"

oui_non() { if "$@" >/dev/null 2>&1; then echo true; else echo false; fi; }
script_racine() { grep -qE "\"$1\"[[:space:]]*:" package.json; }

api="$(oui_non test -f apps/api/package.json)"
web="$(oui_non test -f apps/web/package.json)"
images="$(oui_non compgen -G 'deploiement/docker/*.Dockerfile')"
e2e="$(oui_non script_racine 'test:e2e')"

printf 'api=%s\nweb=%s\nimages=%s\ne2e=%s\n' "$api" "$web" "$images" "$e2e"
printf 'Périmètre : api=%s web=%s images=%s e2e=%s\n' "$api" "$web" "$images" "$e2e" >&2
