// Éléments de délibération signés d'une session (W-07 étape 4) : droit de la table des états
// (DEPOSER_ELEMENTS_SIGNES : F-34 E), vérifié par un test ; lecture F-34 L.
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import {
  DepotElementsDeliberationSchema,
  type DepotElementsDeliberation,
  type ElementsDeliberation,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { ElementsDeliberationService } from './elements-deliberation.service.js';

const TAILLE_MAX = 20 * 1024 * 1024;

@Controller('sessions')
export class ElementsDeliberationController {
  constructor(private readonly elements: ElementsDeliberationService) {}

  @Post(':id/elements-deliberation')
  @Droit('F-34', 'E')
  @HttpCode(201)
  @UseInterceptors(FileInterceptor('fichier', { limits: { fileSize: TAILLE_MAX } }))
  deposer(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() fichier: Express.Multer.File | undefined,
    @Body(corps(DepotElementsDeliberationSchema)) d: DepotElementsDeliberation,
  ): Promise<ElementsDeliberation> {
    return this.elements.deposer(id, d, fichier);
  }

  @Get(':id/elements-deliberation')
  @Droit('F-34', 'L')
  lire(@Param('id', ParseUUIDPipe) id: string): Promise<ElementsDeliberation | null> {
    return this.elements.lire(id);
  }

  @Get(':id/elements-deliberation/fichier')
  @Droit('F-34', 'L')
  async fichier(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response): Promise<void> {
    const contenu = await this.elements.fichier(id);
    res.setHeader('Cache-Control', 'no-store');
    res
      .attachment(`elements-deliberation-${id.slice(0, 8)}.pdf`)
      .type('application/pdf')
      .send(contenu);
  }
}
