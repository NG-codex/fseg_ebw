// Module des enseignants et de leurs affectations aux matières (É-19, RG-40).
import { Module } from '@nestjs/common';
import { ParametrageModule } from '../parametrage/parametrage.module.js';
import { AffectationsService } from './affectations.service.js';
import { AffectationsController, EnseignantsController } from './enseignants.controller.js';
import { EnseignantsService } from './enseignants.service.js';

@Module({
  imports: [ParametrageModule],
  controllers: [EnseignantsController, AffectationsController],
  providers: [EnseignantsService, AffectationsService],
})
export class EnseignantsModule {}
