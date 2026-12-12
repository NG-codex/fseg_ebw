// Routes des années académiques (É-03 ; F-01, F-04). Contrat de l'interface § 2.3.
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  AnneeCreationSchema,
  DecisionMotiveeSchema,
  DuplicationSchema,
  ValidationMotiveeSchema,
  type Annee,
  type AnneeCreation,
  type BilanDuplication,
  type Duplication,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { AnneesService } from './annees.service.js';

@Controller('annees')
export class AnneesController {
  constructor(private readonly annees: AnneesService) {}

  @Get()
  @Droit('F-01', 'L')
  lister(): Promise<Annee[]> {
    return this.annees.lister();
  }

  @Post()
  @Droit('F-01', 'E')
  creer(@Body(corps(AnneeCreationSchema)) d: AnneeCreation): Promise<Annee> {
    return this.annees.creer(d);
  }

  @Post(':id/valider')
  @Droit('F-01', 'V')
  @HttpCode(200)
  valider(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(ValidationMotiveeSchema)) d: { motif?: string; version?: number },
  ): Promise<Annee> {
    return this.annees.valider(id, d.motif, d.version);
  }

  @Post(':id/cloturer')
  @Droit('F-01', 'V')
  @HttpCode(200)
  cloturer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(DecisionMotiveeSchema)) d: { motif: string; version?: number },
  ): Promise<Annee> {
    return this.annees.cloturer(id, d.motif, d.version);
  }

  @Post(':id/dupliquer')
  @Droit('F-04', 'E')
  @HttpCode(200)
  dupliquer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(DuplicationSchema)) d: Duplication,
  ): Promise<BilanDuplication> {
    return this.annees.dupliquer(id, d);
  }
}
