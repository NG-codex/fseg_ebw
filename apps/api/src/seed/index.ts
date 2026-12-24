// `pnpm db:seed` : remplit la base de développement avec le jeu de données fictif (tâche I0-03).
// `pnpm db:seed:essai` (option --essai) : y ajoute le jeu d'essai (essai.ts) pour un essai par l'équipe
// métier : 305 étudiants sur tous les niveaux, comptes nominatifs par profil, enseignants, maquettes de M2 fictives ;
// puis joue l'activité de l'année par l'API (essai-scenario.ts) : programmes, notes de TD, sessions des deux
// semestres (S1 calculée, S2 en cours de saisie), éditions. L'API doit tourner (pnpm dev ; ESSAI_API_URL sinon).
// Options --e2e et --e2e-session : données des parcours de bout en bout (e2e/, DA-81), sur leur base jetable.
// Connexion par DATABASE_URL (rôle fseg_admin, .env de la racine). Refuse de s'exécuter en production.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { hacheurCommun, semerEssai } from './essai.js';
import { semerE2e } from './e2e.js';
import { lireHabilitations } from './habilitations.js';
import { jouerScenario, preparerSaisieNotes } from './essai-scenario.js';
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
    // La dernière ligne de la sortie est lue par le parcours (e2e/parcours/parcours-note.spec.ts).
    if (process.argv.includes('--e2e-session')) {
      const epreuve = await preparerSaisieNotes(prisma, {
        racine: RACINE,
        api: process.env.ESSAI_API_URL ?? `http://127.0.0.1:${process.env.PORT ?? 3000}/api/v1`,
        motDePasse: process.env.SEED_MOT_DE_PASSE ?? MOT_DE_PASSE_DEV,
        journal: (ligne) => console.log(`  ${ligne}`),
      });
      console.log(JSON.stringify(epreuve));
      return;
    }
    const debut = Date.now();
    const bilan = await semer(prisma, {
      racine: RACINE,
      motDePasse: process.env.SEED_MOT_DE_PASSE ?? MOT_DE_PASSE_DEV,
    });
    console.log(`Jeu de données de développement en place (${adresse.pathname.slice(1)}, ${Date.now() - debut} ms) :`);
    console.table(bilan);
    console.log('Comptes : <profil>.dev (ex. gs.dev, re.dev), mot de passe commun du jeu de développement.');
    if (process.argv.includes('--e2e')) await semerE2e(prisma, lireHabilitations(RACINE));
    if (process.argv.includes('--essai')) {
      const debutEssai = Date.now();
      const essai = await semerEssai(prisma, {
        racine: RACINE,
        hacher: hacheurCommun(process.env.SEED_MOT_DE_PASSE ?? MOT_DE_PASSE_DEV),
      });
      console.log(`\nJeu d'essai en place (${Date.now() - debutEssai} ms) : étudiants du jeu par niveau`);
      console.table(essai.etudiants);
      console.log(
        `${essai.enseignants} enseignants, ${essai.affectations} affectations créées, ` +
          `${essai.acquis} acquis historiques créés, ${essai.paiements} reçus dans le jeu.`,
      );
      console.log("Comptes du jeu d'essai (même mot de passe commun) :");
      console.table(
        essai.comptes.map((c) => ({
          identifiant: c.identifiant,
          nom: `${c.nom} ${c.prenoms}`,
          profils: c.profils.join(', '),
        })),
      );
      const debutScenario = Date.now();
      console.log("\nActivité de l'année jouée par l'API (comptes du jeu d'essai) :");
      const scenario = await jouerScenario(prisma, {
        racine: RACINE,
        api: process.env.ESSAI_API_URL ?? `http://127.0.0.1:${process.env.PORT ?? 3000}/api/v1`,
        motDePasse: process.env.SEED_MOT_DE_PASSE ?? MOT_DE_PASSE_DEV,
        journal: (ligne) => console.log(`  ${ligne}`),
      });
      console.log(`Scénario joué (${Math.round((Date.now() - debutScenario) / 1000)} s) :`);
      console.table(scenario.sessions);
      console.log(
        `${scenario.programmesValides} programmes validés, ${scenario.dettes} dettes, ${scenario.notesTd} notes de TD, ` +
          `${scenario.copies} copies, ${scenario.notesExamen} notes d'examen, ${scenario.editions} éditions demandées.`,
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

principal().catch((erreur: unknown) => {
  console.error(erreur instanceof Error ? erreur.message : erreur);
  process.exitCode = 1;
});
