#!/usr/bin/env bash
# Publication d'une version étiquetée et de son paquet (dossier de conception § 12.4), sur la forge qui exécute
# la chaîne : GitHub (gh, préinstallé sur ses machines) ou Gitea (API REST, détectée par GITEA_ACTIONS=true).
# Usage : bash scripts/ci/publier-version.sh vX.Y.Z NOTE.md FICHIER... [--essai]
# Variables : GITHUB_TOKEN (jeton du travail, fourni par les deux forges), GITHUB_REPOSITORY, GITHUB_SERVER_URL.
set -euo pipefail
# shellcheck source=scripts/ci/commun.sh
. "$(dirname "${BASH_SOURCE[0]}")/commun.sh"

ESSAI=0
ARGS=()
for a in "$@"; do if [[ "$a" == --essai ]]; then ESSAI=1; else ARGS+=("$a"); fi; done
[[ ${#ARGS[@]} -ge 3 ]] || die "Usage : publier-version.sh vX.Y.Z NOTE.md FICHIER... [--essai]"
ETIQUETTE="${ARGS[0]}" NOTE="${ARGS[1]}"
FICHIERS=("${ARGS[@]:2}")
for f in "$NOTE" "${FICHIERS[@]}"; do [[ -f "$f" ]] || die "Fichier introuvable : $f"; done
TITRE="Version ${ETIQUETTE#v}"
DEPOT="${GITHUB_REPOSITORY:?GITHUB_REPOSITORY non défini}"

if [[ "${GITEA_ACTIONS:-}" == true ]]; then
  API="${GITHUB_SERVER_URL:?GITHUB_SERVER_URL non défini}/api/v1/repos/$DEPOT"
  titre "Publication sur Gitea : $API ($ETIQUETTE)"
  if [[ $ESSAI -eq 1 ]]; then info "[essai] POST $API/releases puis ${#FICHIERS[@]} fichier(s) joint(s)"; exit 0; fi
  : "${GITHUB_TOKEN:?GITHUB_TOKEN non défini}"
  corps="$(TAG="$ETIQUETTE" NOM="$TITRE" node -e '
    const fs = require("fs");
    process.stdout.write(JSON.stringify({ tag_name: process.env.TAG, name: process.env.NOM,
      body: fs.readFileSync(process.argv[1], "utf8"), draft: false, prerelease: false }));' "$NOTE")"
  id="$(curl -fsS -X POST -H "Authorization: token $GITHUB_TOKEN" -H 'Content-Type: application/json' \
          -d "$corps" "$API/releases" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).id))')"
  for f in "${FICHIERS[@]}"; do
    curl -fsS -X POST -H "Authorization: token $GITHUB_TOKEN" -F "attachment=@$f" \
      "$API/releases/$id/assets?name=$(basename "$f")" >/dev/null
    info "joint : $(basename "$f")"
  done
else
  titre "Publication sur GitHub : $DEPOT ($ETIQUETTE)"
  if [[ $ESSAI -eq 1 ]]; then info "[essai] gh release create $ETIQUETTE --title \"$TITRE\" ${FICHIERS[*]}"; exit 0; fi
  export GH_TOKEN="${GH_TOKEN:-${GITHUB_TOKEN:?GITHUB_TOKEN non défini}}" GH_REPO="$DEPOT"
  gh release create "$ETIQUETTE" --verify-tag --title "$TITRE" --notes-file "$NOTE" "${FICHIERS[@]}"
fi
echo "✓ Version $ETIQUETTE publiée."
