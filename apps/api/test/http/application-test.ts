// Application complète pour les tests HTTP (supertest) : même réglage qu'en production (creerApplication),
// branchée sur la base de test avec le rôle applicatif fseg_app, journaux silencieux.
import type { NestExpressApplication } from '@nestjs/platform-express';
import { creerApplication } from '../../src/application.js';
import { chargerConfig, type Config } from '../../src/config/config.js';
import { urlsBaseTest } from '../base/connexions.js';

export function configTest(surcharge: Record<string, string> = {}): Config {
  const { app } = urlsBaseTest(); // charge aussi le .env de la racine
  return chargerConfig({ NODE_ENV: 'test', DATABASE_URL_APP: app, LOG_NIVEAU: 'silent', ...surcharge });
}

export async function demarrerApplicationTest(surcharge: Record<string, string> = {}): Promise<NestExpressApplication> {
  const app = await creerApplication(configTest(surcharge));
  await app.init();
  return app;
}
