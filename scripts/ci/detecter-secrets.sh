#!/usr/bin/env bash
# Détection de secrets avec gitleaks (dossier de conception § 12.1 : aucun mot de passe, clé ou jeton dans le
# dépôt). gitleaks est téléchargé à une version fixée et vérifié par empreinte (scripts/ci/commun.sh).
# Usage :
#   bash scripts/ci/detecter-secrets.sh                   # tout l'historique Git (intégration continue)
#   bash scripts/ci/detecter-secrets.sh --index           # fichiers indexés : à lancer avant un commit
#   bash scripts/ci/detecter-secrets.sh --dossier CHEMIN  # un dossier quelconque, hors Git
set -euo pipefail
# shellcheck source=scripts/ci/commun.sh
. "$(dirname "${BASH_SOURCE[0]}")/commun.sh"

GITLEAKS="$(outil gitleaks)"
OPTIONS=(--redact --no-banner)
[[ -f "$RACINE/.gitleaks.toml" ]] && OPTIONS+=(--config "$RACINE/.gitleaks.toml")

case "${1:-}" in
  "")        cible="l'historique Git";       commande=(git "${OPTIONS[@]}" "$RACINE") ;;
  --index)   cible="les fichiers indexés";   commande=(git --staged "${OPTIONS[@]}" "$RACINE") ;;
  --dossier) cible="${2:?--dossier attend un chemin}"; commande=(dir "${OPTIONS[@]}" "$2") ;;
  *)         die "Option inconnue : $1 (voir l'en-tête du script)" ;;
esac

titre "Recherche de secrets dans $cible (gitleaks)"
if ! "$GITLEAKS" "${commande[@]}"; then
  cat >&2 <<'AIDE'

✗ Secret détecté. Un secret poussé est compromis, même effacé ensuite :
  1. le changer à la source (mot de passe, jeton…) ;
  2. le retirer du code (variable d'environnement, fichier .env non versionné) ;
  3. s'il a été poussé, réécrire l'historique de la branche avant la fusion.
  Faux positif avéré : ajouter une exception motivée dans .gitleaks.toml (revue obligatoire).
AIDE
  exit 1
fi
echo "✓ Aucun secret détecté."
