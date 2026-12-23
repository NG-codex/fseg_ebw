// Module racine, construit à partir de la configuration validée (chargerConfig) : l'API ne démarre pas si elle
// est invalide. Les modules métier (etablissement, parametrage, etudiants…) y sont importés, un dossier chacun.
import { type DynamicModule, Global, Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { optionsJournalisation } from './commun/journalisation.js';
import { CONFIG, type Config } from './config/config.js';
import { AuditModule } from './audit/audit.service.js';
import { JournalController } from './audit/journal.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { EnseignantsModule } from './enseignants/enseignants.module.js';
import { ComptesModule } from './comptes/comptes.module.js';
import { EtablissementModule } from './etablissement/etablissement.module.js';
import { DemandesCorrectionModule } from './demandes-correction/demandes-correction.controller.js';
import { RequetesModule } from './requetes/requetes.controller.js';
import { DeliberationsModule } from './deliberations/jurys.controller.js';
import { EditionsModule } from './editions/editions.controller.js';
import { EtudiantsModule } from './etudiants/etudiants.module.js';
import { EvaluationsModule } from './evaluations/evaluations.module.js';
import { ImportsModule } from './imports/imports.module.js';
import { InscriptionsModule } from './inscriptions/inscriptions.module.js';
import { NotesTdModule } from './notes-td/notes-td.controller.js';
import { ParametrageModule } from './parametrage/parametrage.module.js';
import { ParcoursModule } from './parcours/parcours.module.js';
import { PrismaModule } from './prisma/prisma.service.js';
import { ResultatsModule } from './resultats/resultats.module.js';
import { SanteModule } from './sante/sante.controller.js';
import { SessionsModule } from './sessions/sessions.module.js';
import { TableauModule } from './tableau/tableau.module.js';
import { NotificationsModule } from './notifications/notifications.controller.js';
import { TachesModule } from './taches/taches.controller.js';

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
        AuditModule,
        AuthModule,
        SanteModule,
        ParametrageModule,
        InscriptionsModule,
        ImportsModule,
        EtudiantsModule,
        EnseignantsModule,
        ComptesModule,
        EtablissementModule,
        ParcoursModule,
        SessionsModule,
        EvaluationsModule,
        NotesTdModule,
        DemandesCorrectionModule,
        RequetesModule,
        DeliberationsModule,
        ResultatsModule,
        TachesModule,
        EditionsModule,
        TableauModule,
        NotificationsModule,
      ],
      controllers: [JournalController],
    };
  }
}
