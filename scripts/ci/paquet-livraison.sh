#!/usr/bin/env bash
# Paquet de livraison d'une version étiquetée (dossier de conception § 12.4) : images Docker, migrations
# Prisma, dossier deploiement/ (Compose, Nginx, scripts d'installation et de sauvegarde), note de version,
# journal des modifications, empreintes SHA-256.
# Usage : bash scripts/ci/paquet-livraison.sh vX.Y.Z
#   → dist/fseg-X.Y.Z.tar.gz et dist/fseg-X.Y.Z.tar.gz.sha256 (le paquet contient aussi SHA256SUMS)
# Refuse une étiquette hors numérotation sémantique, une version différente de package.json, ou une version
# sans note de version (docs/versions/vX.Y.Z.md).
set -euo pipefail
# shellcheck source=scripts/ci/commun.sh
. "$(dirname "${BASH_SOURCE[0]}")/commun.sh"
cd "$RACINE"

ETIQUETTE="${1:?étiquette attendue, par exemple v1.0.0}"
[[ "$ETIQUETTE" =~ ^v([0-9]+\.[0-9]+\.[0-9]+)$ ]] \
  || die "Étiquette « $ETIQUETTE » : format attendu vX.Y.Z (numérotation sémantique, dossier § 12.1)."
VERSION="${BASH_REMATCH[1]}"

VERSION_PAQUET="$(grep -m1 -E '^[[:space:]]*"version"[[:space:]]*:' package.json | sed -E 's/.*:[[:space:]]*"([^"]+)".*/\1/')"
[[ "$VERSION_PAQUET" == "$VERSION" ]] \
  || die "package.json indique la version $VERSION_PAQUET : passe-la à $VERSION avant de poser l'étiquette $ETIQUETTE."
NOTE="docs/versions/v$VERSION.md"
[[ -f "$NOTE" ]] || die "Note de version absente : $NOTE (modèle : docs/versions/README.md)."

NOM="fseg-$VERSION"
DIST="$RACINE/dist"
PAQUET="$DIST/$NOM"
rm -rf "$PAQUET" "$DIST/$NOM.tar.gz" "$DIST/$NOM.tar.gz.sha256"
mkdir -p "$PAQUET"

titre "Contenu du paquet $NOM"
cp "$NOTE" "$PAQUET/NOTE-DE-VERSION.md"
cp docs/conception/journal-des-modifications.md "$PAQUET/"
cp -r prisma "$PAQUET/prisma"                       # schéma et migrations, joués au démarrage de l'API (P1, P4)
if [[ -d deploiement ]]; then cp -r deploiement "$PAQUET/deploiement"; fi
bash scripts/ci/images.sh construire "$VERSION"
bash scripts/ci/images.sh enregistrer "$VERSION" "$PAQUET/images"

( cd "$PAQUET" && find . -type f -print0 | sort -z | xargs -0 sha256sum > "$DIST/SHA256SUMS.tmp" )
mv "$DIST/SHA256SUMS.tmp" "$PAQUET/SHA256SUMS"
tar -C "$DIST" -czf "$DIST/$NOM.tar.gz" "$NOM"
( cd "$DIST" && sha256sum "$NOM.tar.gz" > "$NOM.tar.gz.sha256" )

info "$(find "$PAQUET" -type f | sed "s#^$PAQUET/##" | sort | tr '\n' ' ')"
echo "✓ Paquet prêt : dist/$NOM.tar.gz ($(du -h "$DIST/$NOM.tar.gz" | cut -f1)), empreinte dans dist/$NOM.tar.gz.sha256"
