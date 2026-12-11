#!/usr/bin/env bash
# Protection de la branche main sur GitHub (dossier de conception § 12.1 « Branches et revues » ; critère de la
# tâche I0-04 : « une branche avec un test rouge ne peut pas fusionner »). À lancer UNE fois par un
# administrateur du dépôt (droit « admin »), avec gh connecté. Relançable : la règle existante est mise à jour.
#   - fusion uniquement par demande de fusion, après 1 revue approuvée (le second développeur) ;
#   - contrôle « Intégration continue verte » obligatoire, branche à jour avec main ;
#   - fusion en un seul commit (squash) : le titre de la demande, contrôlé par la CI, devient le message ;
#   - ni suppression de main, ni réécriture forcée de son historique.
# Usage : bash scripts/ci/proteger-main.sh [PROPRIÉTAIRE/DÉPÔT] [--essai]
# Sous Gitea : Paramètres du dépôt → Branches → règle sur main avec les mêmes réglages (contrôle de statut
# « ci / Intégration continue verte* », 1 approbation, fusion par squash).
set -euo pipefail
# shellcheck source=scripts/ci/commun.sh
. "$(dirname "${BASH_SOURCE[0]}")/commun.sh"

ESSAI=0 DEPOT=""
for a in "$@"; do if [[ "$a" == --essai ]]; then ESSAI=1; else DEPOT="$a"; fi; done
command -v gh >/dev/null 2>&1 || die "gh (GitHub CLI) est nécessaire."
DEPOT="${DEPOT:-$(cd "$RACINE" && gh repo view --json nameWithOwner --jq .nameWithOwner)}"
NOM_REGLE="main protégée (dossier de conception § 12.1)"

REGLE="$(cat <<JSON
{
  "name": "$NOM_REGLE",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    { "type": "pull_request", "parameters": {
        "required_approving_review_count": 1,
        "dismiss_stale_reviews_on_push": true,
        "require_code_owner_review": false,
        "require_last_push_approval": false,
        "required_review_thread_resolution": true,
        "allowed_merge_methods": ["squash"] } },
    { "type": "required_status_checks", "parameters": {
        "strict_required_status_checks_policy": true,
        "required_status_checks": [ { "context": "Intégration continue verte" } ] } }
  ]
}
JSON
)"

if [[ $ESSAI -eq 1 ]]; then
  titre "[essai] Règle qui serait appliquée à $DEPOT"
  printf '%s\n' "$REGLE"
  exit 0
fi

permission="$(gh api "repos/$DEPOT" --jq '.permissions.admin' 2>/dev/null || echo false)"
[[ "$permission" == true ]] || die "Droit « admin » requis sur $DEPOT : demande au propriétaire du dépôt de lancer ce script."

id="$(gh api "repos/$DEPOT/rulesets" --jq ".[] | select(.name == \"$NOM_REGLE\") | .id" 2>/dev/null || true)"
if [[ -n "$id" ]]; then
  titre "Mise à jour de la règle $id sur $DEPOT"
  printf '%s' "$REGLE" | gh api -X PUT "repos/$DEPOT/rulesets/$id" --input - >/dev/null
else
  titre "Création de la règle sur $DEPOT"
  printf '%s' "$REGLE" | gh api -X POST "repos/$DEPOT/rulesets" --input - >/dev/null
fi
gh api -X PATCH "repos/$DEPOT" -F delete_branch_on_merge=true >/dev/null   # branches courtes supprimées après fusion
echo "✓ main protégée sur $DEPOT : demande de fusion, 1 revue, « Intégration continue verte » obligatoire, squash."
