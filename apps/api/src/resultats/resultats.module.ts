// Calcul de la session, suivi, résultats, délibération et publication (I2-07, I2-08, RG-30) ; le service des résultats sert aussi le PV des notes.
import { Module } from '@nestjs/common';
import { ParametrageModule } from '../parametrage/parametrage.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { CalculService } from './calcul.service.js';
import { DeliberationController } from './deliberation.controller.js';
import { DeliberationService } from './deliberation.service.js';
import { PublicationService } from './publication.service.js';
import { ResultatsController } from './resultats.controller.js';
import { ResultatsService } from './resultats.service.js';

@Module({
  imports: [SessionsModule, ParametrageModule],
  controllers: [ResultatsController, DeliberationController],
  providers: [CalculService, DeliberationService, PublicationService, ResultatsService],
  exports: [ResultatsService],
})
export class ResultatsModule {}
