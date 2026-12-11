// Tableau de bord (É-02) : une route de lecture, ouverte à tout compte connecté ; le contenu dépend des droits.
import { Controller, Get, Module, Query, Req } from '@nestjs/common';
import { TableauDeBordRequeteSchema, type TableauDeBord, type TableauDeBordRequete } from '@fseg/contrats';
import type { RequeteAuthentifiee } from '../auth/garde-acces.js';
import { contexteCourant } from '../commun/contexte.js';
import { corps } from '../commun/validation.js';
import { Connecte } from '../comptes/droits.js';
import { InscriptionsModule } from '../inscriptions/inscriptions.module.js';
import { ParametrageModule } from '../parametrage/parametrage.module.js';
import { TableauService } from './tableau.service.js';

@Controller('tableau-de-bord')
export class TableauController {
  constructor(private readonly tableau: TableauService) {}

  @Get()
  @Connecte()
  lire(
    @Query(corps(TableauDeBordRequeteSchema)) r: TableauDeBordRequete,
    @Req() req: RequeteAuthentifiee,
  ): Promise<TableauDeBord> {
    return this.tableau.lire(req.utilisateur!, contexteCourant()?.langue ?? 'FR', r.annee);
  }
}

@Module({
  imports: [ParametrageModule, InscriptionsModule],
  controllers: [TableauController],
  providers: [TableauService],
})
export class TableauModule {}
