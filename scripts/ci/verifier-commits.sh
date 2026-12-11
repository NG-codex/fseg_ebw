#!/usr/bin/env bash
# Convention des messages de commit (dossier de conception § 12.1) : « type(module): résumé ».
#   type   : feat, fix, docs, test, refactor, chore
#   module : module métier ou technique, en minuscules sans accents (evaluations, e11, ci, depot…)
#   exemple : feat(evaluations): saisie par anonymat
# Usage : bash scripts/ci/verifier-commits.sh [PLAGE] [TITRE]
#   PLAGE : commits à contrôler (défaut : origin/main..HEAD) ; les commits de fusion sont ignorés ;
#   TITRE : titre de la demande de fusion, contrôlé aussi (il devient le message du commit si la demande est
#           fusionnée en un seul commit, mode « squash »).
set -euo pipefail
# shellcheck source=scripts/ci/commun.sh
. "$(dirname "${BASH_SOURCE[0]}")/commun.sh"
cd "$RACINE"

PLAGE="${1:-origin/main..HEAD}"
TITRE="${2:-}"
MOTIF='^(feat|fix|docs|test|refactor|chore)\([a-z0-9][a-z0-9-]*\): [^ ].*$'
EXCEPTION='^Revert "'   # commit d'annulation produit par Git ou par la forge

git rev-parse --verify --quiet "${PLAGE%%..*}^{commit}" >/dev/null \
  || die "Début de plage introuvable : ${PLAGE%%..*} (récupère l'historique complet : git fetch --unshallow)."

fautifs=()
while IFS=$'\t' read -r sha sujet; do
  [[ -z "$sha" ]] && continue
  [[ "$sujet" =~ $MOTIF || "$sujet" =~ $EXCEPTION ]] || fautifs+=("${sha:0:9}  $sujet")
done < <(git log --no-merges --format='%H%x09%s' "$PLAGE")

if [[ -n "$TITRE" && ! "$TITRE" =~ $MOTIF ]]; then
  fautifs+=("titre de la demande de fusion  $TITRE")
fi

if [[ ${#fautifs[@]} -gt 0 ]]; then
  erreur "Messages hors convention « type(module): résumé » (dossier de conception § 12.1) :"
  printf '    %s\n' "${fautifs[@]}" >&2
  cat >&2 <<'AIDE'

  Types : feat, fix, docs, test, refactor, chore ; module en minuscules sans accents.
  Exemples : feat(evaluations): saisie par anonymat   fix(e11): compteur des copies sans note
  Corriger : titre de la demande dans la forge ; commits avec « git commit --amend » (dernier commit)
  ou « git rebase -i origin/main » (reword), puis « git push --force-with-lease ».
AIDE
  exit 1
fi
echo "✓ Convention des commits respectée ($PLAGE${TITRE:+, titre compris})."
