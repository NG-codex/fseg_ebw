<!-- Fichier généré par `pnpm docs:generer`. Ne pas modifier à la main. -->

# Routes de l'API (générées depuis apps/api/src/**/*.controller.ts)

| Méthode | Route | Droits | Fichier |
| --- | --- | --- | --- |
| POST | `/api/v1/audit/verification` | F-55 (L) | apps/api/src/audit/journal.controller.ts |
| POST | `/api/v1/auth/connexion` | public (sans connexion) | apps/api/src/auth/auth.controller.ts |
| POST | `/api/v1/auth/deconnexion` | connecté (tout profil) | apps/api/src/auth/auth.controller.ts |
| POST | `/api/v1/auth/mot-de-passe` | connecté (tout profil) | apps/api/src/auth/auth.controller.ts |
| GET | `/api/v1/editions` | F-44 (L) | apps/api/src/editions/editions.controller.ts |
| POST | `/api/v1/editions` | connecté (tout profil) | apps/api/src/editions/editions.controller.ts |
| GET | `/api/v1/editions/:id` | F-44 (L) | apps/api/src/editions/editions.controller.ts |
| GET | `/api/v1/editions/:id/fichier` | F-44 (L) | apps/api/src/editions/editions.controller.ts |
| GET | `/api/v1/editions/catalogue` | F-44 (L) | apps/api/src/editions/editions.controller.ts |
| GET | `/api/v1/editions/verification` | F-44 (L) | apps/api/src/editions/editions.controller.ts |
| GET | `/api/v1/journal` | F-55 (L) | apps/api/src/audit/journal.controller.ts |
| GET | `/api/v1/moi` | connecté (tout profil) | apps/api/src/auth/auth.controller.ts |
| PATCH | `/api/v1/moi/langue` | connecté (tout profil) | apps/api/src/auth/auth.controller.ts |
| GET | `/api/v1/sante` | public (sans connexion) | apps/api/src/sante/sante.controller.ts |
| GET | `/api/v1/taches/:id` | connecté (tout profil) | apps/api/src/taches/taches.controller.ts |
