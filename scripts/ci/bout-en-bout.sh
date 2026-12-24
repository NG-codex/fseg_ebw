#!/usr/bin/env bash
# Parcours de bout en bout (DA-81) : base jetable neuve, application construite, puis Playwright.
#   pnpm test:e2e                      tous les parcours
#   pnpm test:e2e --base origin/main   seulement ceux que la branche concerne (e2e/carte.mjs)
#   pnpm test:e2e parcours-note        un ou plusieurs parcours par leur nom
#   SANS_CONSTRUCTION=1 pnpm test:e2e  réutilise la dernière construction (mise au point d'un parcours)
# Sur un poste, rien d'autre n'est touché : base fseg_e2e à part, ports 3100 et 5273, pnpm dev peut rester lancé.
set -euo pipefail
# shellcheck source=scripts/ci/commun.sh
. "$(dirname "${BASH_SOURCE[0]}")/commun.sh"
cd "$RACINE"

# 1. Parcours à jouer
case "${1:-}" in
  '') choix="$(node e2e/selection.mjs --tous)" ;;
  --base) choix="$(node e2e/selection.mjs --base "${2:?référence attendue après --base}")" ;;
  *) choix="$*" ;;
esac
[[ -n "$choix" ]] || { echo "✓ Aucun parcours concerné par ces changements."; exit 0; }
read -ra PARCOURS <<<"$choix"
FICHIERS=()
for p in "${PARCOURS[@]}"; do
  [[ -f "e2e/parcours/$p.spec.ts" ]] || die "Parcours inconnu : $p (voir e2e/carte.mjs)."
  FICHIERS+=("parcours/$p.spec.ts")
done
titre "Parcours : ${PARCOURS[*]}"

# 2. Base jetable, recréée à chaque fois. Le nom est fixe : ce script n'efface jamais une autre base.
if [[ -z "${DATABASE_URL:-}" ]]; then
  [[ -f .env ]] || die "Ni DATABASE_URL ni .env : lancer bash envsetting.sh."
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi
BASE=fseg_e2e
serveur() { local sans="${1%%\?*}"; printf '%s' "${sans%/*}"; }   # adresse sans la base ni les paramètres
ADMIN="$(serveur "$DATABASE_URL")"
APP="$(serveur "$DATABASE_URL_APP")"
sql() { PGOPTIONS='-c client_min_messages=warning' psql -X -q -v ON_ERROR_STOP=1 "$@"; }
titre "Base jetable $BASE"
sql "$ADMIN/postgres" -c "DROP DATABASE IF EXISTS $BASE WITH (FORCE)"
sql "$ADMIN/postgres" -v db="$BASE" < scripts/sql/base.sql
sql "$ADMIN/$BASE" < scripts/sql/droits.sql
export DATABASE_URL="$ADMIN/$BASE?schema=public" DATABASE_URL_APP="$APP/$BASE?schema=public"

# 3. Réglages de l'application pour les parcours
TEMPORAIRE="$(mktemp -d)"
trap 'rm -rf "$TEMPORAIRE"' EXIT
MOT_DE_PASSE="$(head -c 12 /dev/urandom | od -An -tx1 | tr -d ' \n')"
export PORT=3100 E2E_PORT_WEB=5273 ESSAI_API_URL=http://127.0.0.1:3100/api/v1
export CONNEXIONS_PAR_MINUTE_ET_IP=10000 LOG_NIVEAU=error
export CHEMIN_STOCKAGE="$TEMPORAIRE/stockage" LOG_FICHIER="$TEMPORAIRE/api"
export SEED_MOT_DE_PASSE="Aa1$MOT_DE_PASSE"
mkdir -p "$CHEMIN_STOCKAGE"

pnpm db:deploy
pnpm --filter @fseg/api seed:e2e
if [[ -z "${SANS_CONSTRUCTION:-}" ]]; then
  titre "Construction de l'API et de l'interface"
  pnpm --filter @fseg/api --filter @fseg/web build
fi

# 4. Parcours
titre "Playwright"
pnpm --filter @fseg/e2e exec playwright test "${FICHIERS[@]}"
