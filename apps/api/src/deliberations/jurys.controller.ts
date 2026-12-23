// Jury de synthèse et ses listes (RG-44, W-09, É-17) : création du jury F-41 E ; listes F-43 E (établir, actualiser
// un brouillon, déposer le PDF signé) ; validation d'une liste rectificative F-43 V ; lectures F-43 L.
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import {
  JuryCreationSchema,
  JurysFiltreSchema,
  ListeJuryCreationSchema,
  ValidationListeJurySchema,
  type JuryCreation,
  type JuryVue,
  type ListeJuryCreation,
  type ListeJuryVue,
  type ValidationListeJury,
  type z,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { ElementsDeliberationController } from './elements-deliberation.controller.js';
import { ElementsDeliberationService } from './elements-deliberation.service.js';
import { JurysService } from './jurys.service.js';

const TAILLE_MAX = 20 * 1024 * 1024;

@Controller('jurys')
export class JurysController {
  constructor(private readonly jurys: JurysService) {}

  @Get()
  @Droit('F-43', 'L')
  lister(@Query(corps(JurysFiltreSchema)) f: z.infer<typeof JurysFiltreSchema>): Promise<JuryVue[]> {
    return this.jurys.lister(f.annee);
  }

  @Post()
  @Droit('F-41', 'E')
  creer(@Body(corps(JuryCreationSchema)) d: JuryCreation): Promise<JuryVue> {
    return this.jurys.creer(d);
  }

  @Get(':id')
  @Droit('F-43', 'L')
  lire(@Param('id', ParseUUIDPipe) id: string): Promise<JuryVue> {
    return this.jurys.lire(id);
  }

  @Post(':id/listes')
  @Droit('F-43', 'E')
  creerListe(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(ListeJuryCreationSchema)) d: ListeJuryCreation,
  ): Promise<ListeJuryVue> {
    return this.jurys.creerListe(id, d);
  }

  @Post('listes/:id/actualiser')
  @Droit('F-43', 'E')
  @HttpCode(200)
  actualiser(@Param('id', ParseUUIDPipe) id: string): Promise<ListeJuryVue> {
    return this.jurys.actualiser(id);
  }

  @Post('listes/:id/valider')
  @Droit('F-43', 'V')
  @HttpCode(200)
  valider(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(ValidationListeJurySchema)) d: ValidationListeJury,
  ): Promise<ListeJuryVue> {
    return this.jurys.valider(id, d);
  }

  @Post('listes/:id/signee')
  @Droit('F-43', 'E')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('fichier', { limits: { fileSize: TAILLE_MAX } }))
  deposerSignee(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() fichier: Express.Multer.File | undefined,
  ): Promise<ListeJuryVue> {
    return this.jurys.deposerSignee(id, fichier);
  }

  @Get('listes/:id/signee')
  @Droit('F-43', 'L')
  async signee(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response): Promise<void> {
    const f = await this.jurys.fichierSigne(id);
    res.setHeader('Cache-Control', 'no-store');
    res.attachment(f.nom).type('application/pdf').send(f.contenu);
  }
}

// Module « deliberations » (GUIDE, modules API) : jury de synthèse et éléments de délibération signés.
@Module({
  imports: [SessionsModule],
  controllers: [JurysController, ElementsDeliberationController],
  providers: [JurysService, ElementsDeliberationService],
})
export class DeliberationsModule {}
