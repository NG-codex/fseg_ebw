// Routes du calcul et des résultats d'une session (É-13, É-14 ; partie 70). Les droits des actions d'écriture sont
// ceux de la table des états (sessions.etats.ts), vérifiée par un test.
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import {
  CalculSessionSchema,
  ChangementModeCalculSchema,
  PublicationSessionSchema,
  RattrapageCreationSchema,
  ResultatsRequeteSchema,
  ResultatsUeRequeteSchema,
  type ChangementModeCalcul,
  type PublicationSession,
  type ResultatsMatiere,
  type ResultatsRequete,
  type ResultatsUe,
  type ResultatsUeRequete,
  type Session,
  type SuiviSession,
  type z,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { CalculService } from './calcul.service.js';
import { PublicationService } from './publication.service.js';
import { ResultatsService } from './resultats.service.js';

@Controller('sessions')
export class ResultatsController {
  constructor(
    private readonly calcul: CalculService,
    private readonly resultats: ResultatsService,
    private readonly publication: PublicationService,
  ) {}

  // Publication (RG-30) : retenues créées dans la même transaction. Une seule étape, au droit qui valide (F-40 V,
  // responsable de la faculté) ; la préparation par le responsable des examens (F-40 E) reste à servir.
  @Post(':id/publier')
  @Droit('F-40', 'V')
  @HttpCode(200)
  publier(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(PublicationSessionSchema)) d: PublicationSession,
  ): Promise<Session> {
    return this.publication.publier(id, d.motif, d.version);
  }

  @Post(':id/calculer')
  @Droit('F-27', 'E')
  @HttpCode(200)
  calculer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(CalculSessionSchema)) d: z.infer<typeof CalculSessionSchema>,
  ): Promise<SuiviSession> {
    return this.calcul.calculer(id, d.version);
  }

  @Post(':id/mode-calcul')
  @Droit('F-76', 'E')
  @HttpCode(200)
  changerModeCalcul(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(ChangementModeCalculSchema)) d: ChangementModeCalcul,
  ): Promise<Session> {
    return this.calcul.changerModeCalcul(id, d);
  }

  @Get(':id/suivi')
  @Droit('F-28', 'L')
  suivi(@Param('id', ParseUUIDPipe) id: string): Promise<SuiviSession> {
    return this.calcul.suivi(id);
  }

  @Post(':id/rattrapage')
  @Droit('F-32', 'V')
  creerRattrapage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(RattrapageCreationSchema)) d: z.infer<typeof RattrapageCreationSchema>,
  ): Promise<Session> {
    return this.calcul.creerRattrapage(id, d.version);
  }

  @Get(':id/resultats')
  @Droit('F-29', 'L')
  parMatiere(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(corps(ResultatsRequeteSchema)) r: ResultatsRequete,
  ): Promise<ResultatsMatiere> {
    return this.resultats.parMatiere(id, r);
  }

  @Get(':id/resultats/ue')
  @Droit('F-30', 'L')
  parUe(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(corps(ResultatsUeRequeteSchema)) r: ResultatsUeRequete,
  ): Promise<ResultatsUe> {
    return this.resultats.parUe(id, r);
  }
}
