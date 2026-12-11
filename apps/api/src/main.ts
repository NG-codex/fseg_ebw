import 'reflect-metadata';
import { creerApplication } from './application.js';
import { chargerConfig } from './config/config.js';

async function demarrer(): Promise<void> {
  const config = chargerConfig(); // configuration invalide : l'API refuse de démarrer, avec la liste des erreurs
  const app = await creerApplication(config);
  await app.listen(config.PORT);
}

demarrer().catch((erreur: unknown) => {
  console.error(erreur instanceof Error ? erreur.message : erreur);
  process.exit(1);
});
