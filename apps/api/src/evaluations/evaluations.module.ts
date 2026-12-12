// Évaluations de la session (I2-04 à I2-06) : épreuves, en-têtes de copies, notes par anonymat, pointages.
import { Module } from '@nestjs/common';
import { InscriptionsModule } from '../inscriptions/inscriptions.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { CopiesController } from './copies.controller.js';
import { EpreuvesController } from './epreuves.controller.js';
import { EvaluationsService } from './evaluations.service.js';

@Module({
  imports: [SessionsModule, InscriptionsModule],
  controllers: [EpreuvesController, CopiesController],
  providers: [EvaluationsService],
})
export class EvaluationsModule {}
