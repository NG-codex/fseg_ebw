// Évaluations de la session (I2-04 à I2-06) : épreuves, en-têtes de copies, notes par anonymat, pointages,
// cohérence des effectifs (RG-58).
import { Module } from '@nestjs/common';
import { EditionsModule } from '../editions/editions.controller.js';
import { InscriptionsModule } from '../inscriptions/inscriptions.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { CoherenceService } from './coherence.service.js';
import { CopiesController } from './copies.controller.js';
import { EpreuvesController } from './epreuves.controller.js';
import { EvaluationsService } from './evaluations.service.js';

@Module({
  imports: [SessionsModule, InscriptionsModule, EditionsModule],
  controllers: [EpreuvesController, CopiesController],
  providers: [EvaluationsService, CoherenceService],
  exports: [EvaluationsService],
})
export class EvaluationsModule {}
