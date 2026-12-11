// Configuration de Prisma 7 : schéma, migrations et connexion des migrations (rôle fseg_admin, DATABASE_URL).
// Les variables viennent du .env de la racine (écrit par l'installation de PostgreSQL) ; celles déjà définies priment.
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'pnpm db:seed' }, // jeu de données de développement (I0-03)
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
