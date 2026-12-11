// Module racine, construit à partir de la configuration validée (chargerConfig) : l'API ne démarre pas si elle
// est invalide. Les modules métier (etablissement, parametrage, etudiants…) y sont importés, un dossier chacun.
import { type DynamicModule, Global, Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { optionsJournalisation } from './commun/journalisation.js';
import { CONFIG, type Config } from './config/config.js';
import { PrismaModule } from './prisma/prisma.service.js';
import { SanteModule } from './sante/sante.controller.js';

@Global()
@Module({})
class ConfigModule {
  static pour(config: Config): DynamicModule {
    return { module: ConfigModule, providers: [{ provide: CONFIG, useValue: config }], exports: [CONFIG] };
  }
}

@Module({})
export class AppModule {
  static pour(config: Config): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.pour(config),
        LoggerModule.forRoot(optionsJournalisation(config)),
        PrismaModule,
        SanteModule,
      ],
    };
  }
}
