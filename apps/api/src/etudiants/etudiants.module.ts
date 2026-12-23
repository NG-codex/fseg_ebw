// Routes du référentiel étudiants (É-06, contrat de l'interface § 2.5).
import { Body, Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import {
  CoordonneesEtudiantSchema,
  EtudiantsRequeteSchema,
  SaisieSecoursSchema,
  type CoordonneesEtudiant,
  type EtudiantsRequete,
  type SaisieSecours,
  ValidationVersionneeSchema,
  type ValidationVersionnee,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { InscriptionsModule } from '../inscriptions/inscriptions.module.js';
import { ParametrageModule } from '../parametrage/parametrage.module.js';
import { EtudiantsService } from './etudiants.service.js';

@Controller('etudiants')
export class EtudiantsController {
  constructor(private readonly etudiants: EtudiantsService) {}

  @Get()
  @Droit('F-09', 'L')
  lister(@Query(corps(EtudiantsRequeteSchema)) r: EtudiantsRequete) {
    return this.etudiants.lister(r);
  }

  @Post('secours')
  @Droit('F-08bis', 'E')
  saisirSecours(@Body(corps(SaisieSecoursSchema)) d: SaisieSecours) {
    return this.etudiants.saisirSecours(d);
  }

  @Get(':id')
  @Droit('F-09', 'L')
  fiche(@Param('id', ParseUUIDPipe) id: string) {
    return this.etudiants.fiche(id);
  }

  @Get(':id/requetes')
  @Droit('F-39', 'L')
  requetes(@Param('id', ParseUUIDPipe) id: string) {
    return this.etudiants.requetes(id);
  }

  @Patch(':id')
  @Droit('F-08', 'E')
  modifierCoordonnees(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(CoordonneesEtudiantSchema)) d: CoordonneesEtudiant,
  ) {
    return this.etudiants.modifierCoordonnees(id, d);
  }

  @Post(':id/valider-secours')
  @Droit('F-08bis', 'V')
  @HttpCode(200)
  validerSecours(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(ValidationVersionneeSchema)) d: ValidationVersionnee,
  ) {
    return this.etudiants.validerSecours(id, d.version);
  }
}

@Module({
  imports: [ParametrageModule, InscriptionsModule],
  controllers: [EtudiantsController],
  providers: [EtudiantsService],
})
export class EtudiantsModule {}
