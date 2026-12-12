// `pnpm db:seed` : remplit la base de développement avec le jeu de données fictif (tâche I0-03).
// Connexion par DATABASE_URL (rôle fseg_admin, .env de la racine). Refuse de s'exécuter en production.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { semer } from './semer.js';

const RACINE = fileURLToPath(new URL('../../../../', import.meta.url));

// Mot de passe commun des comptes de développement (au moins 10 caractères, une lettre et un chiffre, É-01).
const MOT_DE_PASSE_DEV = 'Fseg-Dev-2026';

async function principal(): Promise<void> {
  if (existsSync(`${RACINE}.env`)) process.loadEnvFile(`${RACINE}.env`); // ne remplace pas une variable déjà définie
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL absente : lancer bash envsetting.sh.');

  // Le paramètre « schema » de l'adresse est propre à Prisma : il est passé à l'adaptateur, pas au pilote pg.
  const adresse = new URL(url);
  const schema = adresse.searchParams.get('schema') ?? 'public';
  adresse.searchParams.delete('schema');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: adresse.toString() }, { schema }) });

  try {
    const debut = Date.now();
    const bilan = await semer(prisma, {
      racine: RACINE,
      motDePasse: process.env.SEED_MOT_DE_PASSE ?? MOT_DE_PASSE_DEV,
    });
    console.log(`Jeu de données de développement en place (${adresse.pathname.slice(1)}, ${Date.now() - debut} ms) :`);
    console.table(bilan);
    console.log('Comptes : <profil>.dev (ex. gs.dev, re.dev), mot de passe commun du jeu de développement.');
  } finally {
    await prisma.$disconnect();
  }
}

principal().catch((erreur: unknown) => {
  console.error(erreur instanceof Error ? erreur.message : erreur);
  process.exitCode = 1;
});
