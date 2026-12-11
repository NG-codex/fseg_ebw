# shellcheck shell=bash
# Fonctions partagées des scripts d'intégration continue (à sourcer : « . scripts/ci/commun.sh »).
# Ces scripts portent la logique de la chaîne : le workflow (.github/workflows/ci.yml) ne fait que les appeler,
# ce qui le garde identique sous GitHub Actions et sous Gitea Actions, et permet de tout rejouer sur un poste.

# shellcheck disable=SC2034  # RACINE sert aux scripts qui sourcent ce fichier
RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
CACHE_OUTILS="${XDG_CACHE_HOME:-$HOME/.cache}/fseg-ci"

titre()  { printf '\n== %s\n' "$*"; }
info()   { printf '   %s\n' "$*"; }
erreur() { printf '✗ %s\n' "$*" >&2; }
die()    { erreur "$*"; exit 1; }

# Exécute une commande en root (directement dans un conteneur, par sudo sur une machine).
en_root() { if [[ $EUID -eq 0 ]]; then "$@"; else sudo "$@"; fi; }

# Outils téléchargés à une version fixée et vérifiés par leur empreinte SHA-256 publiée : aucune installation
# préalable, même résultat sur GitHub, Gitea et un poste. Mettre à jour version ET empreinte ensemble
# (fichier *_checksums.txt de la version, sur la page des versions de l'outil).
outil() {  # outil NOM → affiche le chemin du binaire
  local nom="$1" arch version archive somme url dossier
  case "$(uname -m)" in
    x86_64 | amd64) arch=amd64 ;;
    aarch64 | arm64) arch=arm64 ;;
    *) erreur "Architecture non prise en charge : $(uname -m)"; return 1 ;;
  esac
  case "$nom:$arch" in
    gitleaks:amd64) version=8.30.1; archive="gitleaks_${version}_linux_x64.tar.gz"
      somme=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb ;;
    gitleaks:arm64) version=8.30.1; archive="gitleaks_${version}_linux_arm64.tar.gz"
      somme=e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080 ;;
    trivy:amd64) version=0.77.0; archive="trivy_${version}_Linux-64bit.tar.gz"
      somme=c9504e6ff8184b91e8e7266c84ad8538f76347f1e5488e07cb083855883cd9a6 ;;
    trivy:arm64) version=0.77.0; archive="trivy_${version}_Linux-ARM64.tar.gz"
      somme=fd74c0251b136a68532f1cdbe38c3a52c2da1b4f11b0b81f643babfbc36ca595 ;;
    *) erreur "Outil inconnu : $nom"; return 1 ;;
  esac
  case "$nom" in
    gitleaks) url="https://github.com/gitleaks/gitleaks/releases/download/v$version/$archive" ;;
    trivy)    url="https://github.com/aquasecurity/trivy/releases/download/v$version/$archive" ;;
  esac
  dossier="$CACHE_OUTILS/$nom-$version-$arch"
  if [[ ! -x "$dossier/$nom" ]]; then
    mkdir -p "$dossier"
    curl -fsSL --retry 3 -o "$dossier/$archive" "$url" || { erreur "Téléchargement impossible : $url"; return 1; }
    if ! echo "$somme  $dossier/$archive" | sha256sum -c --quiet - >/dev/null 2>&1; then
      rm -f "$dossier/$archive"
      erreur "Empreinte SHA-256 inattendue pour $archive : fichier refusé."
      return 1
    fi
    tar -xzf "$dossier/$archive" -C "$dossier" "$nom"
    rm -f "$dossier/$archive"
  fi
  printf '%s\n' "$dossier/$nom"
}
