// Liste des parcours par niveau (É-22, `/parcours?niveau=`) et son impression en PDF (F-58 L).
import { Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ListeParcoursRequeteSchema, type ListeParcours, type ListeParcoursRequete } from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { ListeParcoursService } from './liste-parcours.service.js';

@Controller('parcours')
export class ListeParcoursController {
  constructor(private readonly liste: ListeParcoursService) {}

  @Get()
  @Droit('F-58', 'L')
  lister(@Query(corps(ListeParcoursRequeteSchema)) r: ListeParcoursRequete): Promise<ListeParcours> {
    return this.liste.lister(r);
  }

  @Get('impression')
  @Droit('F-58', 'L')
  async imprimer(
    @Query(corps(ListeParcoursRequeteSchema)) r: ListeParcoursRequete,
    @Res() res: Response,
  ): Promise<void> {
    const f = await this.liste.imprimer(r);
    res.setHeader('Cache-Control', 'no-store');
    res.attachment(f.nom).type('application/pdf').send(f.contenu);
  }
}
