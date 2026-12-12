// Programme de l'inscription (É-22, F-58) : génération, consultation, validation (RG-19).
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  GenerationProgrammesSchema,
  type BilanGeneration,
  type GenerationProgrammes,
  type Programme,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { ProgrammeService } from './programme.service.js';

@Controller()
export class ProgrammeController {
  constructor(private readonly programme: ProgrammeService) {}

  @Get('inscriptions/:id/programme')
  @Droit('F-58', 'L')
  lire(@Param('id', ParseUUIDPipe) id: string): Promise<Programme> {
    return this.programme.lire(id);
  }

  @Post('inscriptions/:id/programme/generer')
  @Droit('F-58', 'E')
  @HttpCode(200)
  generer(@Param('id', ParseUUIDPipe) id: string): Promise<Programme> {
    return this.programme.generer(id);
  }

  @Post('inscriptions/:id/programme/valider')
  @Droit('F-58', 'V')
  @HttpCode(200)
  valider(@Param('id', ParseUUIDPipe) id: string): Promise<Programme> {
    return this.programme.valider(id);
  }

  @Post('programmes/generer')
  @Droit('F-58', 'E')
  @HttpCode(200)
  genererPlusieurs(@Body(corps(GenerationProgrammesSchema)) g: GenerationProgrammes): Promise<BilanGeneration> {
    return this.programme.genererPlusieurs(g);
  }
}
