// Parcours (I1-12, É-22) : programme de l'inscription (RG-19 à RG-22, RG-25) et acquis (RG-20, RG-26, F-59, F-60).
import { Module } from '@nestjs/common';
import { ParametrageModule } from '../parametrage/parametrage.module.js';
import { AcquisService } from './acquis.service.js';
import { ProgrammeController } from './programme.controller.js';
import { ProgrammeService } from './programme.service.js';

@Module({
  imports: [ParametrageModule],
  controllers: [ProgrammeController],
  providers: [ProgrammeService, AcquisService],
})
export class ParcoursModule {}
