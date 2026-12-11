#!/usr/bin/env bash
# Installation de l'environnement de développement — Application de gestion académique FSEG.
# Cible : Ubuntu 22.04 LTS (jammy) ou 24.04 LTS (noble), amd64 ou arm64, poste de développement.
# Idempotent : peut être relancé sans risque ; il complète ce qui manque et n'installe que les paquets absents.
#
# Usage (en utilisateur normal, PAS en root ; le script appelle sudo quand il le faut) :
#   bash envsetting.sh                    # tout sauf Docker
#   bash envsetting.sh --avec-docker      # ajoute Docker Engine + Compose (déploiement)
#   bash envsetting.sh --verifier         # diagnostic seul : n'installe rien, ne demande pas sudo
#   bash envsetting.sh --racine CHEMIN    # racine du kit, si la détection automatique échoue
#
# Racine du kit : dossier contenant prisma/schema.prisma et GUIDE-DEVELOPPEMENT.md, cherché dans le dossier
# du script, puis son parent, puis son sous-dossier kit-fseg/. Le fichier .env y est écrit (lu par Prisma).
#
# Ce que fait le script :
#   1. Outils de base, Git
#   2. Node.js 22 + pnpm (corepack) : par nvm s'il est installé (sans sudo), sinon paquet NodeSource
#   3. PostgreSQL 16 sur le système, hors conteneur (DA-21), dépôt officiel PGDG
#   4. Rôles fseg_admin (propriétaire, migrations) et fseg_app (application), bases fseg et fseg_test,
#      droits de fseg_app, accès psql sans mot de passe pour l'utilisateur courant
#   5. Fichier .env (chaînes de connexion, mots de passe générés, chmod 600)
#   6. Chaîne documentaire : Java (PlantUML), Graphviz, LibreOffice, polices Arial
#   7. Dépendances système de Playwright (Chromium)
#   8. (option) Docker
set -Eeuo pipefail

# ───────────────────────── Paramètres ─────────────────────────
PG_VERSION=16
NODE_MAJOR=22
DB_NAME=fseg
DB_TEST=fseg_test
ROLE_ADMIN=fseg_admin
ROLE_APP=fseg_app
USER="${USER:-$(id -un)}"
BASHRC="$HOME/.bashrc"
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0   # pas de question « Corepack is about to download… » au premier pnpm

# ───────────────────────── Affichage et erreurs ─────────────────────────
etape() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
ok()    { printf '\033[0;32m    ✓ %s\033[0m\n' "$*"; }
avert() { printf '\033[0;33m    ! %s\033[0m\n' "$*"; }
ko()    { printf '\033[0;31m    ✗ %s\033[0m\n' "$*"; }
info()  { printf '    %s\n' "$*"; }
die()   { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }
aide()  { awk 'NR == 1 { next } /^#/ { sub(/^# ?/, ""); print; next } { exit }' "${BASH_SOURCE[0]}"; }

echec() {
  printf '\n\033[1;31m✗ Échec ligne %s : %s\033[0m\n' "$1" "$2" >&2
  printf '  Corrige la cause puis relance le script : ce qui est déjà en place est conservé.\n' >&2
}
armer_piege() { trap 'echec "$LINENO" "$BASH_COMMAND"' ERR; }
armer_piege

# nvm ne supporte pas le mode strict (« set -euo pipefail ») : on le lève le temps de l'appel.
sans_mode_strict() {
  local rc
  trap - ERR; set +eEu +o pipefail
  "$@"; rc=$?
  set -eEu -o pipefail; armer_piege
  return "$rc"
}

# ───────────────────────── Options ─────────────────────────
AVEC_DOCKER=0
VERIFIER=0
RACINE_OPT=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --avec-docker) AVEC_DOCKER=1 ;;
    --verifier)    VERIFIER=1 ;;
    --racine)      [[ $# -ge 2 ]] || die "--racine attend un chemin."; RACINE_OPT="$2"; shift ;;
    --racine=*)    RACINE_OPT="${1#*=}" ;;
    -h|--help)     aide; exit 0 ;;
    *)             die "Option inconnue : $1 (voir --help)" ;;
  esac
  shift
done

[[ $EUID -eq 0 ]] && die "Lance ce script en utilisateur normal (il utilise sudo quand il le faut)."

# ───────────────────────── Racine du kit ─────────────────────────
# Le script ne suppose plus d'emplacement fixe (l'ancienne version exigeait <racine>/scripts/envsetting.sh
# et écrivait sinon le .env dans le dossier parent du dépôt).
est_racine_kit() { [[ -f "$1/prisma/schema.prisma" && -f "$1/GUIDE-DEVELOPPEMENT.md" ]]; }
DOSSIER_SCRIPT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
RACINE=""
if [[ -n "$RACINE_OPT" ]]; then
  [[ -d "$RACINE_OPT" ]] || die "Dossier introuvable : $RACINE_OPT"
  RACINE="$(cd "$RACINE_OPT" && pwd -P)"
  est_racine_kit "$RACINE" || die "$RACINE ne contient pas prisma/schema.prisma et GUIDE-DEVELOPPEMENT.md."
else
  for candidat in "$DOSSIER_SCRIPT" "$DOSSIER_SCRIPT/.." "$DOSSIER_SCRIPT/kit-fseg"; do
    if est_racine_kit "$candidat"; then RACINE="$(cd "$candidat" && pwd -P)"; break; fi
  done
  [[ -n "$RACINE" ]] || die "Racine du kit introuvable près de $DOSSIER_SCRIPT. Indique-la : --racine CHEMIN"
fi
ENV_FILE="$RACINE/.env"

# shellcheck disable=SC1091
. /etc/os-release
CODENAME="${UBUNTU_CODENAME:-${VERSION_CODENAME:-}}"   # UBUNTU_CODENAME couvre aussi les dérivées (Mint…)
ARCH="$(dpkg --print-architecture 2>/dev/null || uname -m)"

# ───────────────────────── Utilitaires ─────────────────────────
paquet_installe() { [[ "$(dpkg-query -W -f='${Status}' "$1" 2>/dev/null || true)" == *" ok installed" ]]; }
premiere_ligne()  { "$@" 2>&1 | sed -n 1p || true; }   # sed lit tout : pas de SIGPIPE sous pipefail
majeure_node()    { local v; v="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || true)"; echo "${v:-0}"; }
lire_env()        { [[ -f "$ENV_FILE" ]] && grep -E "^$1=" "$ENV_FILE" | head -1 | cut -d= -f2- | tr -d '"' || true; }
info_cluster()    {  # $1 : colonne de pg_lsclusters (3 = port, 4 = état) pour le cluster PG_VERSION/main
  command -v pg_lsclusters >/dev/null 2>&1 || return 0
  pg_lsclusters -h 2>/dev/null | awk -v v="$PG_VERSION" -v c="$1" '$1 == v && $2 == "main" { print $c; exit }' || true
}

APT_A_JOUR=0
maj_apt() {
  [[ $APT_A_JOUR -eq 1 ]] && return 0
  # Un dépôt tiers en erreur ne doit pas bloquer l'installation des paquets Ubuntu.
  sudo apt-get update -qq || avert "apt-get update signale des erreurs (souvent un dépôt tiers) : on continue avec les listes disponibles."
  APT_A_JOUR=1
}
installer() {  # n'installe que les paquets absents (rien à faire → aucun accès réseau)
  local p manquants=()
  for p in "$@"; do paquet_installe "$p" || manquants+=("$p"); done
  [[ ${#manquants[@]} -eq 0 ]] && return 0
  maj_apt
  info "apt-get install ${manquants[*]}"
  sudo env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq "${manquants[@]}" >/dev/null
}

verifier_disque() {
  local go
  go="$(df -Pk "$HOME" 2>/dev/null | awk 'NR == 2 { print int($4 / 1048576) }' || true)"
  if [[ "${go:-0}" -lt 5 ]]; then
    avert "Espace libre : ${go:-?} Go dans $HOME (prévoir au moins 5 Go : node_modules, navigateurs Playwright)."
  else
    ok "Espace libre : $go Go"
  fi
}

verifier_depot_git() {
  local top
  top="$(git -C "$RACINE" rev-parse --show-toplevel 2>/dev/null || true)"
  if [[ -z "$top" ]]; then
    avert "Dépôt Git absent : « git init -b main » dans $RACINE (nécessaire à pnpm docs:verifier)."
  elif [[ "$top" != "$RACINE" ]]; then
    avert "Le kit ($RACINE) est un sous-dossier du dépôt Git ($top)."
    info  "  pnpm docs:verifier, .github/workflows/ci.yml et .claude/settings.json supposent que le kit est"
    info  "  la racine du dépôt : à régler avec l'équipe avant la tâche I0-01."
  else
    ok "Dépôt Git : $top"
  fi
}

# ───────────────────────── Mode diagnostic (--verifier) ─────────────────────────
# shellcheck disable=SC2015  # « test && ok || ko » : ok et avert renvoient toujours 0, ko ne suit qu'un échec du test
diagnostic() {
  local v etat port roles bases pw
  etape "Diagnostic du poste (lecture seule : rien n'est installé ni modifié)"
  info "Kit : $RACINE"

  case "$CODENAME" in
    jammy|noble) ok "Système : ${PRETTY_NAME:-Ubuntu} ($CODENAME, $ARCH)" ;;
    *)           ko "Système non prévu : ${PRETTY_NAME:-inconnu} (attendu Ubuntu 22.04 ou 24.04)" ;;
  esac
  [[ -d /run/systemd/system ]] && ok "systemd actif" || ko "systemd inactif : PostgreSQL ne peut pas tourner en service"
  verifier_disque

  if [[ -s "$NVM_DIR/nvm.sh" ]]; then
    sans_mode_strict . "$NVM_DIR/nvm.sh" --no-use
    v="$(sans_mode_strict nvm version "$NODE_MAJOR" || true)"
    [[ "$v" == v* ]] && ok "nvm : Node $NODE_MAJOR installé ($v)" || ko "nvm : Node $NODE_MAJOR non installé"
    v="$(sans_mode_strict nvm version default || true)"
    [[ "$v" == "v$NODE_MAJOR."* ]] && ok "nvm : alias default → $v" || avert "nvm : alias default → ${v:-aucun} (attendu $NODE_MAJOR)"
    sans_mode_strict nvm use --silent "$NODE_MAJOR" || true
  fi
  v="$(majeure_node)"
  if [[ "$v" -ge $NODE_MAJOR ]]; then ok "Node $(node -v) [$(command -v node)]"
  elif [[ "$v" -gt 0 ]]; then ko "Node $(node -v) : version $NODE_MAJOR requise"
  else ko "Node absent"; fi
  paquet_installe nodejs && [[ -s "$NVM_DIR/nvm.sh" ]] && avert "Paquet système « nodejs » ET nvm : deux Node coexistent"
  command -v corepack >/dev/null 2>&1 && ok "corepack $(corepack --version)" || ko "corepack absent"
  v="$(cd "$RACINE" && pnpm -v 2>/dev/null || true)"
  [[ -n "$v" ]] && ok "pnpm $v" || ko "pnpm absent"

  etat="$(info_cluster 4)"; port="$(info_cluster 3)"
  if paquet_installe "postgresql-$PG_VERSION"; then
    [[ "$etat" == online* ]] && ok "PostgreSQL $PG_VERSION : cluster main en ligne, port $port" \
                             || ko "PostgreSQL $PG_VERSION installé, cluster main : ${etat:-absent}"
  else
    ko "PostgreSQL $PG_VERSION absent"
  fi
  if psql -X -p "${port:-5432}" -d postgres -tAc 'select 1' >/dev/null 2>&1; then
    roles="$(psql -X -p "${port:-5432}" -d postgres -tAc "select string_agg(rolname, ' ' order by rolname) from pg_roles where rolname in ('$ROLE_ADMIN', '$ROLE_APP')" 2>/dev/null || true)"
    bases="$(psql -X -p "${port:-5432}" -d postgres -tAc "select string_agg(datname, ' ' order by datname) from pg_database where datname in ('$DB_NAME', '$DB_TEST')" 2>/dev/null || true)"
    [[ "$roles" == "$ROLE_ADMIN $ROLE_APP" ]] && ok "Rôles : $roles" || ko "Rôles présents : ${roles:-aucun}"
    [[ "$bases" == "$DB_NAME $DB_TEST" ]] && ok "Bases : $bases" || ko "Bases présentes : ${bases:-aucune}"
  else
    avert "Rôles et bases non vérifiables sans sudo (ton rôle PostgreSQL « $USER » n'existe pas encore)"
  fi
  if [[ -f "$ENV_FILE" ]]; then
    ok ".env présent ($ENV_FILE, droits $(stat -c %a "$ENV_FILE"))"
    pw="$(lire_env PG_PASSWORD_APP)"
    PGPASSWORD="$pw" psql -X -h localhost -p "${port:-5432}" -U "$ROLE_APP" -d "$DB_NAME" -tAc 'select 1' >/dev/null 2>&1 \
      && ok "Connexion $ROLE_APP par mot de passe : OK" || ko "Connexion $ROLE_APP refusée (mot de passe du .env désaligné ?)"
  else
    ko ".env absent ($ENV_FILE)"
  fi

  command -v java    >/dev/null 2>&1 && ok "$(premiere_ligne java -version)" || ko "Java absent (PlantUML)"
  command -v dot     >/dev/null 2>&1 && ok "$(premiere_ligne dot -V)"        || ko "Graphviz absent"
  command -v soffice >/dev/null 2>&1 && ok "$(premiere_ligne soffice --version)" || ko "LibreOffice absent (export PDF)"
  [[ "$(fc-match -f '%{family}' Arial 2>/dev/null || true)" == *Arial* ]] && ok "Police Arial" \
    || avert "Police Arial absente (Liberation Sans la remplace)"
  if paquet_installe libnss3 && paquet_installe libgbm1 && paquet_installe libxkbcommon0; then
    ok "Bibliothèques système de Chromium (Playwright) présentes"
  else
    ko "Bibliothèques système de Chromium incomplètes"
  fi
  if command -v docker >/dev/null 2>&1; then
    ok "$(docker --version) ; $(premiere_ligne docker compose version)"
    [[ " $(id -nG "$USER") " == *" docker "* ]] && ok "$USER est dans le groupe docker" || avert "$USER n'est pas dans le groupe docker"
  else
    info "Docker absent (optionnel : --avec-docker)"
  fi
  verifier_depot_git
}

if [[ $VERIFIER -eq 1 ]]; then diagnostic; exit 0; fi

# ───────────────────────── Prérequis ─────────────────────────
etape "0. Prérequis"
case "$CODENAME" in
  jammy|noble) ok "${PRETTY_NAME:-Ubuntu} ($CODENAME, $ARCH)" ;;
  *) die "Système non prévu : ${PRETTY_NAME:-inconnu} (attendu Ubuntu 22.04 ou 24.04)." ;;
esac
case "$ARCH" in amd64|arm64) ;; *) avert "Architecture $ARCH non testée (NodeSource, PGDG et Playwright visent amd64 et arm64)." ;; esac
[[ -d /run/systemd/system ]] || die "systemd n'est pas actif (WSL ?) : PostgreSQL doit tourner en service. Sous WSL, active systemd dans /etc/wsl.conf."
ok "Kit : $RACINE"
verifier_disque
sudo -v || die "sudo est nécessaire : ton compte doit appartenir au groupe sudo."
# Garde le ticket sudo valide pendant les longues installations (LibreOffice, Playwright…).
( trap - ERR; set +e; while kill -0 "$$" 2>/dev/null; do sudo -n true; sleep 50; done ) >/dev/null 2>&1 &
GARDE_SUDO=$!
trap 'kill "$GARDE_SUDO" 2>/dev/null || true' EXIT

# ───────────────────────── 1. Outils de base ─────────────────────────
etape "1. Outils de base et Git"
installer git curl ca-certificates gnupg build-essential openssl lsb-release
ok "$(git --version)"

# ───────────────────────── 2. Node.js + pnpm ─────────────────────────
etape "2. Node.js $NODE_MAJOR et pnpm"
if [[ -s "$NVM_DIR/nvm.sh" ]]; then
  # nvm présent : Node reste dans le dossier de l'utilisateur ; surtout pas de second Node par apt.
  info "nvm détecté ($NVM_DIR) : Node $NODE_MAJOR est géré par nvm, sans sudo."
  sans_mode_strict . "$NVM_DIR/nvm.sh" --no-use
  if [[ "$(sans_mode_strict nvm version "$NODE_MAJOR" || true)" != v* ]]; then
    sans_mode_strict nvm install "$NODE_MAJOR"
  fi
  sans_mode_strict nvm use --silent "$NODE_MAJOR"
  DEFAUT="$(sans_mode_strict nvm version default || true)"
  if [[ "$DEFAUT" != "v$NODE_MAJOR."* ]]; then
    sans_mode_strict nvm alias default "$NODE_MAJOR" >/dev/null
    info "Alias nvm « default » : ${DEFAUT:-aucun} → $NODE_MAJOR (version de l'intégration continue)."
  fi
  if paquet_installe nodejs; then
    avert "Un paquet système « nodejs » coexiste avec nvm ; nvm passe devant dans ton shell. Pour lever l'ambiguïté : sudo apt-get remove nodejs"
  fi
elif [[ "$(majeure_node)" -lt $NODE_MAJOR ]]; then
  info "Ni nvm ni Node ≥ $NODE_MAJOR : installation du paquet NodeSource."
  curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | sudo -E bash - >/dev/null
  sudo env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq nodejs >/dev/null
  hash -r
fi
command -v node >/dev/null 2>&1 || die "Node introuvable après l'installation."
NODE_BIN="$(command -v node)"
ok "Node $(node -v) [$NODE_BIN]"

# corepack : sans sudo quand Node est dans un dossier de l'utilisateur (nvm), avec sudo pour un Node système.
# (L'ancienne version lançait toujours « sudo corepack enable » : avec nvm, sudo ne trouve pas corepack.)
if [[ -w "$(dirname "$NODE_BIN")" ]]; then SUDO_NODE=(); else SUDO_NODE=(sudo); fi
if ! command -v corepack >/dev/null 2>&1; then   # Node ≥ 25 ne fournit plus corepack
  "${SUDO_NODE[@]}" "$(command -v npm)" install -g corepack >/dev/null
  hash -r
fi
"${SUDO_NODE[@]}" "$(command -v corepack)" enable pnpm
hash -r
if ! (cd "$RACINE" && pnpm -v >/dev/null 2>&1); then
  corepack install -g pnpm@latest >/dev/null 2>&1 || corepack prepare pnpm@latest --activate >/dev/null
fi
ok "pnpm $(cd "$RACINE" && pnpm -v)"

# ───────────────────────── 3. PostgreSQL 16 ─────────────────────────
etape "3. PostgreSQL $PG_VERSION (système, hors conteneur — DA-21)"
if ! paquet_installe "postgresql-$PG_VERSION"; then
  # Dépôt PGDG, sauf s'il est déjà déclaré (un doublon avec une autre clé ferait échouer apt-get update).
  if ! grep -rqs "apt.postgresql.org" /etc/apt/sources.list /etc/apt/sources.list.d/; then
    sudo install -d /usr/share/postgresql-common/pgdg
    sudo curl -fsSL -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc https://www.postgresql.org/media/keys/ACCC4CF8.asc
    echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt ${CODENAME}-pgdg main" \
      | sudo tee /etc/apt/sources.list.d/pgdg.list >/dev/null
    APT_A_JOUR=0
  fi
  installer "postgresql-$PG_VERSION"
fi
sudo systemctl enable --now "postgresql@${PG_VERSION}-main" >/dev/null 2>&1 || sudo systemctl enable --now postgresql >/dev/null
for _ in 1 2 3 4 5 6 7 8 9 10; do [[ "$(info_cluster 4)" == online* ]] && break; sleep 1; done
[[ "$(info_cluster 4)" == online* ]] || die "Le cluster $PG_VERSION/main n'est pas en ligne (voir pg_lsclusters, journalctl -u postgresql@${PG_VERSION}-main)."
PG_PORT="$(info_cluster 3)"
ok "Cluster $PG_VERSION/main en ligne, port $PG_PORT (vérifier : pg_lsclusters, systemctl status postgresql@${PG_VERSION}-main)"
[[ "$PG_PORT" == 5432 ]] || avert "Port différent de 5432 (une autre version de PostgreSQL l'occupe) : il est reporté dans .env et PGPORT."

# ───────────────────────── 4. Rôles, bases, droits ─────────────────────────
etape "4. Rôles $ROLE_ADMIN / $ROLE_APP, bases $DB_NAME / $DB_TEST, accès psql"

# Mots de passe : on garde ceux du .env s'il existe, sinon on en génère (et on réaligne les rôles existants).
[[ -f "$ENV_FILE" ]] || info "Pas encore de .env : nouveaux mots de passe générés pour $ROLE_ADMIN et $ROLE_APP."
PW_ADMIN="$(lire_env PG_PASSWORD_ADMIN)"; PW_ADMIN="${PW_ADMIN:-$(openssl rand -hex 16)}"
PW_APP="$(lire_env PG_PASSWORD_APP)";     PW_APP="${PW_APP:-$(openssl rand -hex 16)}"

# « cd / » : évite l'avertissement « could not change directory » quand postgres ne peut pas lire le dossier courant.
psql_pg() { (cd / && sudo -u postgres psql -X -q -v ON_ERROR_STOP=1 -p "$PG_PORT" "$@"); }

# Le SQL est dans scripts/sql/, partagé avec la base jetable de l'intégration continue
# (scripts/ci/preparer-base-test.sh) : poste et CI ont les mêmes rôles et les mêmes droits.
SQL_DIR="$RACINE/scripts/sql"
for f in roles role-developpeur base droits; do
  [[ -f "$SQL_DIR/$f.sql" ]] || die "Fichier manquant : $SQL_DIR/$f.sql (dépôt incomplet ?)"
done

# Rôles (création si absents, mot de passe aligné sur le .env), puis rôle « peer » du développeur
psql_pg -v pw_admin="$PW_ADMIN" -v pw_app="$PW_APP" < "$SQL_DIR/roles.sql"
psql_pg -v me="$USER" < "$SQL_DIR/role-developpeur.sql"
ok "Rôles $ROLE_ADMIN, $ROLE_APP et $USER prêts"

for DB in "$DB_NAME" "$DB_TEST"; do
  psql_pg -v db="$DB" < "$SQL_DIR/base.sql"
  psql_pg -d "$DB" < "$SQL_DIR/droits.sql"
  ok "Base $DB : propriétaire $ROLE_ADMIN, droits de $ROLE_APP en place"
done

# psql sans argument → base fseg. Bloc délimité dans ~/.bashrc, réécrit seulement s'il change.
MARQUE_DEBUT="# >>> kit-fseg psql >>>"
MARQUE_FIN="# <<< kit-fseg psql <<<"
BLOC="$MARQUE_DEBUT"$'\n'"export PGDATABASE=$DB_NAME"
[[ "$PG_PORT" == 5432 ]] || BLOC+=$'\n'"export PGPORT=$PG_PORT"
BLOC+=$'\n'"$MARQUE_FIN"
touch "$BASHRC"
if [[ "$(sed -n "\|^${MARQUE_DEBUT}\$|,\|^${MARQUE_FIN}\$|p" "$BASHRC")" != "$BLOC" ]]; then
  sed -i --follow-symlinks "\|^${MARQUE_DEBUT}\$|,\|^${MARQUE_FIN}\$|d" "$BASHRC"
  if [[ -s "$BASHRC" && -n "$(tail -c1 "$BASHRC")" ]]; then printf '\n' >> "$BASHRC"; fi  # dernière ligne terminée
  if [[ -s "$BASHRC" && -n "$(tail -n1 "$BASHRC")" ]]; then printf '\n' >> "$BASHRC"; fi  # une ligne vide avant le bloc
  printf '%s\n' "$BLOC" >> "$BASHRC"
fi
ok "psql : « psql » (ouvre la base $DB_NAME après rechargement du shell) ou « psql -d $DB_TEST »"

# ───────────────────────── 5. Fichier .env ─────────────────────────
etape "5. Fichier .env"
touch "$ENV_FILE"; chmod 600 "$ENV_FILE"
ecrire_env() {  # remplace la clé si elle existe, sinon l'ajoute (les autres lignes sont conservées)
  local cle="$1" val="$2" tmp
  tmp="$(mktemp)"
  grep -vE "^$cle=" "$ENV_FILE" > "$tmp" || true
  printf '%s="%s"\n' "$cle" "$val" >> "$tmp"
  cat "$tmp" > "$ENV_FILE"; rm -f "$tmp"
}
ecrire_env PG_PASSWORD_ADMIN "$PW_ADMIN"
ecrire_env PG_PASSWORD_APP   "$PW_APP"
# Prisma (migrate, seed) utilise DATABASE_URL : rôle propriétaire. L'API en exécution utilise le rôle applicatif.
ecrire_env DATABASE_URL      "postgresql://$ROLE_ADMIN:$PW_ADMIN@localhost:$PG_PORT/$DB_NAME?schema=public"
ecrire_env DATABASE_URL_APP  "postgresql://$ROLE_APP:$PW_APP@localhost:$PG_PORT/$DB_NAME?schema=public"
ecrire_env DATABASE_URL_TEST "postgresql://$ROLE_ADMIN:$PW_ADMIN@localhost:$PG_PORT/$DB_TEST?schema=public"
grep -qxF '.env' "$RACINE/.gitignore" 2>/dev/null || echo '.env' >> "$RACINE/.gitignore"
ok ".env écrit ($ENV_FILE, droits 600, ignoré par Git)"

# Vérification des connexions par mot de passe (TCP, scram-sha-256)
if PGPASSWORD="$PW_ADMIN" psql -X -h localhost -p "$PG_PORT" -U "$ROLE_ADMIN" -d "$DB_NAME" -tAc 'select 1' >/dev/null; then
  ok "Connexion $ROLE_ADMIN OK"
else
  die "Échec de connexion de $ROLE_ADMIN (voir /etc/postgresql/$PG_VERSION/main/pg_hba.conf)."
fi
if PGPASSWORD="$PW_APP" psql -X -h localhost -p "$PG_PORT" -U "$ROLE_APP" -d "$DB_NAME" -tAc 'select 1' >/dev/null; then
  ok "Connexion $ROLE_APP OK"
else
  die "Échec de connexion de $ROLE_APP."
fi

# ───────────────────────── 6. Chaîne documentaire ─────────────────────────
etape "6. Export de la documentation (Java/PlantUML, Graphviz, LibreOffice, polices)"
command -v java >/dev/null 2>&1 || installer openjdk-17-jre-headless
installer graphviz fonts-liberation
if ! paquet_installe ttf-mscorefonts-installer; then
  # Paquet de la section « multiverse » ; il télécharge les polices sur Internet pendant l'installation.
  if ! grep -rqsE '^[^#]*multiverse' /etc/apt/sources.list /etc/apt/sources.list.d/; then
    installer software-properties-common
    sudo add-apt-repository -y multiverse >/dev/null
    APT_A_JOUR=0
  fi
  echo "ttf-mscorefonts-installer msttcorefonts/accepted-mscorefonts-eula select true" | sudo debconf-set-selections
  installer ttf-mscorefonts-installer \
    || avert "Polices Microsoft non installées (téléchargement bloqué ?) : Liberation Sans remplace Arial, à métrique identique."
fi
# LibreOffice (conversion PDF) : on garde l'installation existante, sinon on installe Writer.
command -v soffice >/dev/null 2>&1 || installer libreoffice-writer
ok "$(premiere_ligne java -version) ; $(premiere_ligne dot -V) ; $(premiere_ligne soffice --version)"
info "mmdc et plantuml.jar viendront avec « pnpm install » (dépendances de développement du dépôt)."

# ───────────────────────── 7. Playwright ─────────────────────────
etape "7. Playwright / Chromium"
if [[ -f "$RACINE/package.json" ]] && (cd "$RACINE" && pnpm exec playwright --version >/dev/null 2>&1); then
  if (cd "$RACINE" && pnpm exec playwright install --with-deps chromium); then
    ok "Chromium Playwright installé (version du dépôt)"
  else
    avert "Installation de Chromium incomplète : relance plus tard « pnpm exec playwright install --with-deps chromium »."
  fi
else
  # Le dépôt n'est pas encore initialisé (tâche I0-01) : on installe seulement les bibliothèques système.
  # Le navigateur lui-même s'installera, à la version du dépôt, avec « pnpm exec playwright install chromium ».
  if (cd "${TMPDIR:-/tmp}" && pnpm dlx playwright install-deps chromium); then
    ok "Dépendances système de Chromium installées ; navigateur à installer après pnpm install"
  else
    avert "Dépendances de Chromium non installées (réseau ?) : relance le script plus tard, rien d'autre n'est bloqué."
  fi
fi

# ───────────────────────── 8. Docker (option) ─────────────────────────
if [[ $AVEC_DOCKER -eq 1 ]]; then
  etape "8. Docker Engine + Compose (déploiement de l'application uniquement)"
  if ! command -v docker >/dev/null 2>&1; then curl -fsSL https://get.docker.com | sudo sh >/dev/null; fi
  if [[ " $(id -nG "$USER") " != *" docker "* ]]; then
    sudo usermod -aG docker "$USER"
    info "Ajouté au groupe docker : reconnecte-toi pour utiliser docker sans sudo."
  fi
  ok "$(docker --version) ; $(premiere_ligne docker compose version)"
fi

etape "Terminé"
verifier_depot_git
info "Recharge le shell :  source ~/.bashrc"
info "Test psql        :  psql -c 'select current_user, current_database(), version();'"
info "Diagnostic       :  bash $DOSSIER_SCRIPT/$(basename "${BASH_SOURCE[0]}") --verifier"
[[ -f "$RACINE/package.json" ]] || info "Étape suivante : tâche I0-01 (monorepo pnpm), puis I0-02 (première migration)."
