# 1. Préparer le poste

## 1.1 Outils

| Outil | Version | Vérification |
|---|---|---|
| Node.js | 22 (fichier `.nvmrc`) | `node --version` |
| pnpm | 9 ou plus récent | `pnpm --version` |
| Git | 2.40 ou plus récent | `git --version` |
| Navigateurs Playwright | installés par `pnpm exec playwright install --with-deps chromium firefox` | `pnpm exec playwright --version` |
| Éditeur | Visual Studio Code avec les extensions ESLint, Prettier, Vitest, Playwright, i18n Ally | — |

## 1.2 Récupérer le dépôt

```bash
git clone https://github.com/NG-codex/fseg_ebw.git
cd fseg_ebw
pnpm install
```

## 1.3 Branches

- `main` est toujours prête pour la production : on n'y pousse jamais directement.
- Une branche par lot de tâches cohérent : `feat/web-socle`, `feat/web-e01-connexion`, `feat/web-e09-notes-td`, `docs/…` pour la documentation seule.
- Une demande de fusion par branche, fusionnée par écrasement après que toutes les vérifications sont vertes.

## 1.4 Commandes utiles (une fois le socle construit)

| Commande | Effet |
|---|---|
| `pnpm --filter web dev` | interface sur http://localhost:5173 avec le serveur fictif (`VITE_SERVEUR_FICTIF=1`) |
| `pnpm test:unitaire` | tests Vitest avec couverture |
| `pnpm test:integration` | parcours d'écran avec le serveur fictif |
| `pnpm test:fonctionnel --grep @fumee` | tests Playwright de fumée |
| `pnpm lint && pnpm typecheck && pnpm i18n:verifier && pnpm deps:verifier` | barrières statiques |
| `pnpm build` | construction et contrôle du poids du lot initial |

## 1.5 Données

Le dépôt est public : aucune donnée réelle d'étudiant, aucun mot de passe, aucun fichier exporté de SYGETU ne doit y entrer, ni dans le code, ni dans les tests, ni dans les captures d'écran du guide. Les données de démonstration sont générées par le serveur fictif.
