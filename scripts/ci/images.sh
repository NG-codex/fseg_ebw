#!/usr/bin/env bash
# Images Docker de l'application (dossier de conception § 12.3 « Construction » et « Analyse des images »,
# § 12.4 « paquet de livraison »). La base de données n'est jamais une image (DA-21).
# Convention : une image par fichier deploiement/docker/<nom>.Dockerfile, construite avec la racine du dépôt
# comme contexte et nommée fseg-<nom>:<étiquette>. Sans Dockerfile, chaque commande signale « aucune image ».
# Usage :
#   bash scripts/ci/images.sh construire  ÉTIQUETTE
#   bash scripts/ci/images.sh analyser    ÉTIQUETTE          # Trivy : échec si vulnérabilité HIGH ou CRITICAL corrigeable
#   bash scripts/ci/images.sh enregistrer ÉTIQUETTE DOSSIER  # docker save compressé, pour le paquet de livraison
set -euo pipefail
# shellcheck source=scripts/ci/commun.sh
. "$(dirname "${BASH_SOURCE[0]}")/commun.sh"
cd "$RACINE"

ACTION="${1:?action attendue : construire, analyser ou enregistrer}"
ETIQUETTE="${2:?étiquette attendue (ci, ou numéro de version)}"
shopt -s nullglob
FICHIERS=(deploiement/docker/*.Dockerfile)
if [[ ${#FICHIERS[@]} -eq 0 ]]; then
  echo "Aucune image : pas de fichier deploiement/docker/*.Dockerfile."
  exit 0
fi
command -v docker >/dev/null 2>&1 || die "docker est nécessaire (sous Gitea : runner avec accès au démon Docker)."

for f in "${FICHIERS[@]}"; do
  nom="fseg-$(basename "$f" .Dockerfile)"
  image="$nom:$ETIQUETTE"
  case "$ACTION" in
    construire)
      titre "Construction de $image ($f)"
      docker build --pull -f "$f" -t "$image" .
      ;;
    analyser)
      titre "Analyse de $image (Trivy)"
      TRIVY="$(outil trivy)"
      "$TRIVY" image --cache-dir "$CACHE_OUTILS/trivy-cache" --no-progress --scanners vuln \
        --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 "$image"
      ;;
    enregistrer)
      dossier="${3:?dossier de destination attendu}"
      mkdir -p "$dossier"
      titre "Enregistrement de $image → $dossier/$nom-$ETIQUETTE.tar.gz"
      docker save "$image" | gzip -6 > "$dossier/$nom-$ETIQUETTE.tar.gz"
      ;;
    *) die "Action inconnue : $ACTION" ;;
  esac
done
