// Connexions à la base de test (fseg_test), lues dans l'environnement ou, à défaut, dans le .env de la racine
// (écrit par envsetting.sh sur un poste, par scripts/ci/preparer-base-test.sh en intégration continue).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const RACINE = fileURLToPath(new URL('../../../../', import.meta.url));

// Rôle applicatif sur la base de test : DATABASE_URL_TEST_APP si elle est définie, sinon DATABASE_URL_APP (rôle
// fseg_app) pointée sur la base de DATABASE_URL_TEST. L'intégration continue ne fournit que DATABASE_URL,
// DATABASE_URL_APP et DATABASE_URL_TEST (GUIDE-DEVELOPPEMENT.md, « Intégration continue »).
function urlApplicativeDeTest(admin: string): string | undefined {
  if (process.env.DATABASE_URL_TEST_APP) return process.env.DATABASE_URL_TEST_APP;
  if (!process.env.DATABASE_URL_APP) return undefined;
  const app = new URL(process.env.DATABASE_URL_APP);
  app.pathname = new URL(admin).pathname;
  return app.toString();
}

// Tests en parallèle (BASES_TEST=N, intégration continue) : chaque processus Jest a sa propre base, nommée
// <base de test>_<numéro du processus>. Sans BASES_TEST, tous les tests partagent la base de test (un seul processus).
export function urlDuProcessus(url: string, processus = process.env.JEST_WORKER_ID ?? '1'): string {
  if (Number(process.env.BASES_TEST ?? '1') <= 1) return url;
  const u = new URL(url);
  u.pathname = `${u.pathname}_${processus}`;
  return u.toString();
}

export function urlsBaseTest(): { admin: string; app: string } {
  const fichierEnv = `${RACINE}.env`;
  if (existsSync(fichierEnv)) process.loadEnvFile(fichierEnv); // ne remplace pas une variable déjà définie
  const admin = process.env.DATABASE_URL_TEST;
  const app = admin ? urlApplicativeDeTest(admin) : undefined;
  if (!admin || !app) {
    throw new Error(
      'DATABASE_URL_TEST et DATABASE_URL_APP (ou DATABASE_URL_TEST_APP) sont requises pour les tests de la base : ' +
        'lancer bash envsetting.sh (ou les définir dans le .env de la racine).',
    );
  }
  return { admin: urlDuProcessus(admin), app: urlDuProcessus(app) };
}

// Le paramètre « schema » est propre à Prisma : on le retire pour le pilote pg.
export function sansParametrePrisma(url: string): string {
  const u = new URL(url);
  u.searchParams.delete('schema');
  return u.toString();
}
