// Module du paramétrage académique (É-03, É-04) : années, maquette, jeu de règles. AnneesService (année ouverte,
// jeu de règles en vigueur, présence de notes) est partagé avec les autres modules.
import { Module } from '@nestjs/common';
import { AnneesController } from './annees.controller.js';
import { AnneesService } from './annees.service.js';
import { JeuxReglesController } from './jeux-regles.controller.js';
import { JeuxReglesService } from './jeux-regles.service.js';
import { MaquetteController } from './maquette.controller.js';
import { MaquetteService } from './maquette.service.js';
import { ReferentielController } from './referentiel.controller.js';

@Module({
  controllers: [AnneesController, MaquetteController, JeuxReglesController, ReferentielController],
  providers: [AnneesService, MaquetteService, JeuxReglesService],
  exports: [AnneesService],
})
export class ParametrageModule {}
