// Inscriptions : autorisations à composer (É-08) et moratoires (É-25). Contrat de l'interface § 2.5.
import { Body, Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import {
  AutorisationsRequeteSchema,
  DecisionMotiveeSchema,
  MoratoireCreationSchema,
  MoratoiresRequeteSchema,
  ValidationSchema,
  type Autorisations,
  type AutorisationsRequete,
  type Moratoire,
  type MoratoireCreation,
  type z,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { ParametrageModule } from '../parametrage/parametrage.module.js';
import { AutorisationsService } from './autorisations.service.js';
import { MoratoiresService } from './moratoires.service.js';

@Controller()
export class InscriptionsController {
  constructor(
    private readonly autorisations: AutorisationsService,
    private readonly moratoires: MoratoiresService,
  ) {}

  @Get('autorisations')
  @Droit('F-15', 'L')
  listerAutorisations(@Query(corps(AutorisationsRequeteSchema)) r: AutorisationsRequete): Promise<Autorisations> {
    return this.autorisations.lister(r);
  }

  @Get('moratoires')
  @Droit('F-61', 'L')
  listerMoratoires(
    @Query(corps(MoratoiresRequeteSchema)) r: z.infer<typeof MoratoiresRequeteSchema>,
  ): Promise<Moratoire[]> {
    return this.moratoires.lister(r.annee, r.statut);
  }

  @Post('inscriptions/:id/moratoires')
  @Droit('F-61', 'E')
  creerMoratoire(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(MoratoireCreationSchema)) d: MoratoireCreation,
  ): Promise<Moratoire> {
    return this.moratoires.creer(id, d);
  }

  @Post('moratoires/:id/valider')
  @Droit('F-61', 'V')
  @HttpCode(200)
  validerMoratoire(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(ValidationSchema)) d: { version?: number },
  ): Promise<Moratoire> {
    return this.moratoires.valider(id, d.version);
  }

  @Post('moratoires/:id/refuser')
  @Droit('F-61', 'V')
  @HttpCode(200)
  refuserMoratoire(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(DecisionMotiveeSchema)) d: { motif: string; version?: number },
  ): Promise<Moratoire> {
    return this.moratoires.refuser(id, d.motif, d.version);
  }

  @Post('moratoires/:id/annuler')
  @Droit('F-61', 'V')
  @HttpCode(200)
  annulerMoratoire(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(DecisionMotiveeSchema)) d: { motif: string; version?: number },
  ): Promise<Moratoire> {
    return this.moratoires.annuler(id, d.motif, d.version);
  }
}

@Module({
  imports: [ParametrageModule],
  controllers: [InscriptionsController],
  providers: [AutorisationsService, MoratoiresService],
  exports: [AutorisationsService],
})
export class InscriptionsModule {}
