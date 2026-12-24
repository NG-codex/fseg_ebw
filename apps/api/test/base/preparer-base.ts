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
  // BASES_TEST=N : une base par processus Jest (voir urlDuProcessus, connexions.ts), créées par preparer-base-test.sh.
  const bases = Number(process.env.BASES_TEST ?? '1');
  for (let n = 1; n <= bases; n++) {
    const url = new URL(admin);
    if (bases > 1) url.pathname = `${url.pathname}_${n}`;
    execSync('pnpm exec prisma migrate deploy', {
      cwd: racine,
      env: { ...process.env, DATABASE_URL: url.toString() },
      stdio: ['ignore', 'ignore', 'inherit'],
    });
  }
}
