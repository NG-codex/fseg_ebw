# syntax=docker/dockerfile:1
# Image de l'API (dossier de conception § 12.3, partie 95). Construite depuis la racine du dépôt :
#   docker build -f deploiement/docker/api.Dockerfile -t fseg-api:<étiquette> .
# La base de données n'est jamais dans une image (DA-21) : l'API rejoint le PostgreSQL du serveur.
# Au démarrage : migrations Prisma (rôle fseg_admin, DATABASE_URL), puis l'API (rôle fseg_app, DATABASE_URL_APP).

# ─── Construction : installation figée, client Prisma, paquets partagés, API ───
FROM node:22-bookworm-slim AS construction
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 PUPPETEER_SKIP_DOWNLOAD=true
# OpenSSL : Prisma choisit son moteur de migration d'après la version installée (la même qu'à l'exécution).
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/* \
 && corepack enable
WORKDIR /depot
COPY . .
# postinstall = pnpm preparer : client Prisma généré, @fseg/contrats et @fseg/calcul construits.
RUN pnpm install --frozen-lockfile && pnpm --filter @fseg/api build
# API autonome avec ses seules dépendances de production. Les sorties de construction (dist/, ignorées par Git)
# sont recopiées explicitement : le déploiement de pnpm suit les règles de publication des paquets.
RUN pnpm --filter @fseg/api deploy --prod --legacy /sortie/apps/api \
 && rm -rf /sortie/apps/api/dist && cp -r apps/api/dist /sortie/apps/api/dist \
 && for p in contrats calcul; do \
      cible="$(readlink -f /sortie/apps/api/node_modules/@fseg/$p)"; rm -rf "$cible/dist"; cp -r packages/$p/dist "$cible/dist"; \
    done \
 && rm -rf /sortie/apps/api/src /sortie/apps/api/test
# Outil de migration (CLI Prisma et dotenv, versions du verrou) à la racine, avec le schéma et ses migrations.
# npm ignore les overrides de pnpm : toutes celles de pnpm-workspace.yaml (bloc « overrides: ») sont recopiées, dont
# effect et mysql2, dépendances indirectes de prisma ; la construction s'arrête si ce bloc ne peut pas être lu.
RUN mkdir -p /sortie/migration && cd /sortie/migration \
 && node -e "const fs=require('fs');const v=p=>require('/depot/node_modules/'+p+'/package.json').version;const b=fs.readFileSync('/depot/pnpm-workspace.yaml','utf8').split(/^overrides:$/m)[1];if(!b)throw new Error('pnpm-workspace.yaml : bloc overrides introuvable');const o={};for(const l of b.split('\n')){if(/^\S/.test(l))break;const m=l.match(/^  ([^\s#:][^:]*): *(\S+)/);if(m)o[m[1].replace(/['\x22]/g,'')]=m[2].replace(/['\x22]/g,'')}if(!Object.keys(o).length)throw new Error('pnpm-workspace.yaml : aucune override');fs.writeFileSync('package.json',JSON.stringify({private:true,type:'module',dependencies:{prisma:v('prisma'),dotenv:v('dotenv')},overrides:o}))" \
 && npm install --omit=dev --no-audit --no-fund \
 && cp -r /depot/prisma /depot/prisma.config.ts /sortie/migration/

# ─── Exécution ───
FROM node:22-bookworm-slim
ENV NODE_ENV=production PORT=3000 PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
WORKDIR /app
# Arborescence du dépôt conservée : l'API résout gabarits/ et docs/habilitations.yaml depuis la racine (RACINE).
COPY --from=construction /sortie/apps/api ./apps/api
COPY --from=construction /sortie/migration ./
COPY gabarits ./gabarits
COPY docs/habilitations.yaml ./docs/habilitations.yaml
COPY deploiement/docker/api-demarrage.sh /usr/local/bin/api-demarrage
# Chromium sans interface (« headless shell », le seul qu'utilise le moteur d'édition ; version du verrou), ses
# bibliothèques système, et OpenSSL pour le moteur de migration de Prisma.
# Mises à jour de sécurité de Debian (analyse Trivy de l'intégration continue) ; npm et corepack retirés : l'image
# n'en a pas besoin à l'exécution et ils embarquent leurs propres dépendances vulnérables.
RUN apt-get update && apt-get upgrade -y && apt-get install -y --no-install-recommends openssl \
 && node apps/api/node_modules/playwright/cli.js install --with-deps --only-shell chromium \
 && rm -rf /var/lib/apt/lists/* \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
 && mkdir -p /var/lib/fseg && chown node:node /var/lib/fseg && chmod 755 /usr/local/bin/api-demarrage
USER node
EXPOSE 3000
VOLUME ["/var/lib/fseg"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/v1/sante').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/local/bin/api-demarrage"]
