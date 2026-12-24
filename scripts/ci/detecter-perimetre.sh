#!/usr/bin/env bash
# Périmètre de l'intégration continue : quelles étapes ont du code à contrôler.
# Sortie « clé=valeur » (ajoutée à $GITHUB_OUTPUT par le travail « detection » du workflow) ; résumé lisible
# sur la sortie d'erreur. Une étape sans objet est sautée, jamais en échec : la chaîne est verte dès le socle
# et s'étend d'elle-même quand le code arrive (contrat décrit dans GUIDE-DEVELOPPEMENT.md, « Intégration continue »).
#   api    : apps/api/package.json existe            → tests de l'API sur PostgreSQL jetable
#   web    : apps/web/package.json existe            → (information ; ses tests passent par test:unitaires)
#   images : deploiement/docker/*.Dockerfile existe  → construction et analyse des images Docker
#   parcours : parcours de bout en bout à jouer (e2e/selection.mjs, DA-81), séparés par des espaces : ceux que la
#              branche concerne si BASE est donnée (demande de fusion), tous sinon (main, étiquettes) ; vide : aucun
set -euo pipefail
# shellcheck source=scripts/ci/commun.sh
. "$(dirname "${BASH_SOURCE[0]}")/commun.sh"
cd "$RACINE"

oui_non() { if "$@" >/dev/null 2>&1; then echo true; else echo false; fi; }

api="$(oui_non test -f apps/api/package.json)"
web="$(oui_non test -f apps/web/package.json)"
images="$(oui_non compgen -G 'deploiement/docker/*.Dockerfile')"
if [[ -n "${BASE:-}" ]]; then parcours="$(node e2e/selection.mjs --base "$BASE")"
else parcours="$(node e2e/selection.mjs --tous)"; fi

printf 'api=%s\nweb=%s\nimages=%s\nparcours=%s\n' "$api" "$web" "$images" "$parcours"
printf 'Périmètre : api=%s web=%s images=%s parcours=%s\n' "$api" "$web" "$images" "${parcours:-aucun}" >&2
