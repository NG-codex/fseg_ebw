// Calcul de la session, suivi, résultats et publication (I2-07, I2-08, RG-30) ; le service des résultats sert aussi le PV des notes.
import { Module } from '@nestjs/common';
import { ParametrageModule } from '../parametrage/parametrage.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { CalculService } from './calcul.service.js';
import { DemandesPublicationService } from './demandes-publication.service.js';
import { PublicationService } from './publication.service.js';
import { ResultatsController } from './resultats.controller.js';
import { ResultatsService } from './resultats.service.js';

@Module({
  imports: [SessionsModule, ParametrageModule],
  controllers: [ResultatsController],
  providers: [CalculService, DemandesPublicationService, PublicationService, ResultatsService],
  exports: [ResultatsService],
})
export class ResultatsModule {}
