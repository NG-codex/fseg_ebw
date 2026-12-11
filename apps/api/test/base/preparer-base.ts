// Préparation globale des tests de l'API : applique les migrations du dépôt à la base de test (rôle fseg_admin).
// Fichier autonome : Jest le charge hors de sa résolution de modules (pas d'import local possible).
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export default function preparerBase(): void {
  const racine = fileURLToPath(new URL('../../../../', import.meta.url));
  if (existsSync(`${racine}.env`)) process.loadEnvFile(`${racine}.env`);
  const admin = process.env.DATABASE_URL_TEST;
  if (!admin) {
    throw new Error('DATABASE_URL_TEST absente : lancer bash envsetting.sh.');
  }
  execSync('pnpm exec prisma migrate deploy', {
    cwd: racine,
    env: { ...process.env, DATABASE_URL: admin },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}
