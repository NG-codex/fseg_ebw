// Requêtes des étudiants (É-16) : enregistrement (F-37 E), suivi (F-39 L), traitement (F-38 V) ; une requête fondée
// avec une note corrige la note et recalcule la session (RG-15, services des évaluations et du calcul).
import { Body, Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import {
  RequeteCreationSchema,
  RequetesFiltreSchema,
  RequeteTraitementSchema,
  type Requete,
  type RequeteCreation,
  type RequetesFiltre,
  type RequeteTraitement,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { EvaluationsModule } from '../evaluations/evaluations.module.js';
import { ParametrageModule } from '../parametrage/parametrage.module.js';
import { ResultatsModule } from '../resultats/resultats.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { RequetesService } from './requetes.service.js';

@Controller('requetes')
export class RequetesController {
  constructor(private readonly requetes: RequetesService) {}

  @Post()
  @Droit('F-37', 'E')
  enregistrer(@Body(corps(RequeteCreationSchema)) d: RequeteCreation): Promise<Requete> {
    return this.requetes.enregistrer(d);
  }

  @Get()
  @Droit('F-39', 'L')
  lister(@Query(corps(RequetesFiltreSchema)) f: RequetesFiltre): Promise<Requete[]> {
    return this.requetes.lister(f);
  }

  @Get(':id')
  @Droit('F-39', 'L')
  consulter(@Param('id', ParseUUIDPipe) id: string): Promise<Requete> {
    return this.requetes.consulter(id);
  }

  @Post(':id/traiter')
  @Droit('F-38', 'V')
  @HttpCode(200)
  traiter(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(RequeteTraitementSchema)) t: RequeteTraitement,
  ): Promise<Requete> {
    return this.requetes.traiter(id, t);
  }
}

@Module({
  imports: [SessionsModule, ParametrageModule, EvaluationsModule, ResultatsModule],
  controllers: [RequetesController],
  providers: [RequetesService],
})
export class RequetesModule {}
