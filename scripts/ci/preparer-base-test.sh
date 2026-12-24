#!/usr/bin/env bash
# Base PostgreSQL jetable de l'intégration continue : le seul cas où PostgreSQL tourne dans un conteneur
# (DA-21), sans aucune donnée réelle (dossier § 12.2).
# Crée les MÊMES rôles, bases et droits que le poste de développement (même SQL que envsetting.sh :
# scripts/sql/), puis écrit .env et $GITHUB_ENV avec les MÊMES variables (PG_PASSWORD_ADMIN, PG_PASSWORD_APP,
# DATABASE_URL, DATABASE_URL_APP, DATABASE_URL_TEST) : l'API se connecte en CI exactement comme sur le poste.
#
# Entrées (variables d'environnement) :
#   PGUSER, PGPASSWORD : superutilisateur du conteneur (défaut postgres / postgres) ;
#   BASES_TEST         : nombre de bases de test pour les tests en parallèle (défaut 1 : fseg_test seule) ;
#   PORT_SERVICE       : port publié sur la machine, quand le travail ne tourne pas en conteneur (GitHub).
# Le service doit s'appeler « postgres » : joint par son nom en conteneur (Gitea, act), sinon par localhost.
set -euo pipefail
# shellcheck source=scripts/ci/commun.sh
. "$(dirname "${BASH_SOURCE[0]}")/commun.sh"
export PGUSER="${PGUSER:-postgres}" PGPASSWORD="${PGPASSWORD:-postgres}"

# Garde-fou : ce script remplace .env. Sur un poste, il écraserait les mots de passe de envsetting.sh.
if [[ "${GITHUB_ACTIONS:-}" != true && -f "$RACINE/.env" && "${1:-}" != --forcer ]]; then
  die "$RACINE/.env existe : ce script est réservé à l'intégration continue (--forcer pour passer outre)."
fi

# 1. Client PostgreSQL (absent des images minimales, fréquentes sous Gitea)
if ! command -v psql >/dev/null 2>&1 || ! command -v pg_isready >/dev/null 2>&1; then
  titre "Installation du client PostgreSQL"
  en_root apt-get update -qq
  en_root env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq postgresql-client >/dev/null
fi

# 2. Adresse du service
titre "Attente du service PostgreSQL"
HOTE="" PORT=""
for _ in $(seq 1 30); do
  for candidat in "postgres:5432" "localhost:${PORT_SERVICE:-5432}" "127.0.0.1:${PORT_SERVICE:-5432}"; do
    if pg_isready -q -h "${candidat%%:*}" -p "${candidat##*:}" -t 2 2>/dev/null; then
      HOTE="${candidat%%:*}" PORT="${candidat##*:}"
      break 2
    fi
  done
  sleep 2
done
[[ -n "$HOTE" ]] || die "PostgreSQL injoignable : le workflow doit déclarer un service nommé « postgres »."
info "Service joint sur $HOTE:$PORT ($(psql -X -tA -h "$HOTE" -p "$PORT" -d postgres -c 'show server_version'))"

# 3. Rôles, bases et droits : même SQL que le poste de développement
titre "Rôles fseg_admin / fseg_app, bases fseg / fseg_test"
aleatoire() { head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n'; }
PW_ADMIN="$(aleatoire)" PW_APP="$(aleatoire)"
if [[ "${GITHUB_ACTIONS:-}" == true ]]; then   # masqués dans les journaux (GitHub et Gitea)
  echo "::add-mask::$PW_ADMIN"
  echo "::add-mask::$PW_APP"
fi
SQL="$RACINE/scripts/sql"
psql_su() { psql -X -q -v ON_ERROR_STOP=1 -h "$HOTE" -p "$PORT" "$@"; }
psql_su -d postgres -v pw_admin="$PW_ADMIN" -v pw_app="$PW_APP" < "$SQL/roles.sql"
BASES=(fseg fseg_test)
if (( ${BASES_TEST:-1} > 1 )); then
  for n in $(seq 1 "$BASES_TEST"); do BASES+=("fseg_test_$n"); done
fi
for DB in "${BASES[@]}"; do
  psql_su -d postgres -v db="$DB" < "$SQL/base.sql"
  psql_su -d "$DB" < "$SQL/droits.sql"
  info "Base $DB prête"
done

# 4. Variables de connexion : .env (lu par Prisma) et environnement des étapes suivantes
titre "Variables de connexion (.env et environnement du travail)"
ENV_FILE="$RACINE/.env"
: > "$ENV_FILE"
chmod 600 "$ENV_FILE"
exporter() {
  printf '%s="%s"\n' "$1" "$2" >> "$ENV_FILE"
  if [[ -n "${GITHUB_ENV:-}" ]]; then printf '%s=%s\n' "$1" "$2" >> "$GITHUB_ENV"; fi
}
BASE_URL="$HOTE:$PORT"
exporter PG_PASSWORD_ADMIN "$PW_ADMIN"
exporter PG_PASSWORD_APP   "$PW_APP"
exporter DATABASE_URL      "postgresql://fseg_admin:$PW_ADMIN@$BASE_URL/fseg?schema=public"
exporter DATABASE_URL_APP  "postgresql://fseg_app:$PW_APP@$BASE_URL/fseg?schema=public"
exporter DATABASE_URL_TEST "postgresql://fseg_admin:$PW_ADMIN@$BASE_URL/fseg_test?schema=public"

# 5. Vérification des connexions par mot de passe, comme sur le poste
for role in fseg_admin fseg_app; do
  pw="$PW_ADMIN"; [[ "$role" == fseg_app ]] && pw="$PW_APP"
  for DB in fseg fseg_test; do
    PGPASSWORD="$pw" psql -X -tA -h "$HOTE" -p "$PORT" -U "$role" -d "$DB" -c 'select 1' >/dev/null \
      || die "Connexion refusée : $role sur $DB."
  done
done
echo "✓ Base de test prête : fseg et fseg_test, rôles fseg_admin et fseg_app (même configuration que le poste)."
