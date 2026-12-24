// Parcours (I1-12, É-22) : programme de l'inscription (RG-19 à RG-22, RG-25), acquis (RG-20, RG-26, F-59, F-60) et
// liste par niveau avec son impression (F-58 L).
import { Module } from '@nestjs/common';
import { EditionsModule } from '../editions/editions.controller.js';
import { ParametrageModule } from '../parametrage/parametrage.module.js';
import { AcquisService } from './acquis.service.js';
import { ListeParcoursController } from './liste-parcours.controller.js';
import { ListeParcoursService } from './liste-parcours.service.js';
import { ProgrammeController } from './programme.controller.js';
import { ProgrammeService } from './programme.service.js';

@Module({
  imports: [ParametrageModule, EditionsModule],
  controllers: [ProgrammeController, ListeParcoursController],
  providers: [ProgrammeService, AcquisService, ListeParcoursService],
  exports: [ProgrammeService], // dettes reprises par l'import des acquis (É-05, DA-83)
})
export class ParcoursModule {}
