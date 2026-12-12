// Création et réglage de l'application, communs au démarrage (main.ts) et aux tests HTTP : mêmes intergiciels,
// même filtre d'erreurs, même préfixe, pour que les tests vérifient exactement ce qui tourne en production.
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { middlewareContexte } from './commun/contexte.js';
import { FiltreErreurs } from './commun/filtre-erreurs.js';
import type { Config } from './config/config.js';

export async function creerApplication(config: Config): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.pour(config), { bufferLogs: true });
  app.useLogger(app.get(Logger));
  // Adresse IP réelle du poste (X-Forwarded-For) donnée par les seuls mandataires de confiance (Nginx).
  app.set(
    'trust proxy',
    config.PROXY_DE_CONFIANCE.split(',').map((m) => m.trim()),
  );
  app.use(helmet());
  app.use(cookieParser());
  app.use(middlewareContexte(config.LANGUE_PAR_DEFAUT)); // avant les journaux : la corrélation est la même partout
  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new FiltreErreurs(config.LANGUE_PAR_DEFAUT));
  app.enableShutdownHooks();
  return app;
}
