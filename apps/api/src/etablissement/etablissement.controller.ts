// Identité de l'établissement (É-21, F-57 : GS E, RF V, RE L ; contrat de l'interface § 2.1 et § 2.3).
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import {
  ApercuRenduRequeteSchema,
  ApercuRequeteSchema,
  EtablissementModificationSchema,
  EtablissementSaisieSchema,
  ValidationSchema,
  type Apercu,
  type ApercuRequete,
  type EntetePublic,
  type EtablissementModification,
  type EtablissementSaisie,
  type EtablissementVersion,
  type LogoDepose,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit, Public } from '../comptes/droits.js';
import { ApercuService } from '../editions/apercu.service.js';
import { EtablissementService } from './etablissement.service.js';

const TAILLE_MAX_LOGO = 2 * 1024 * 1024; // É-21 : 2 Mo

@Controller('etablissement')
export class EtablissementController {
  constructor(
    private readonly etablissement: EtablissementService,
    private readonly apercus: ApercuService,
  ) {}

  // Version en vigueur (celle que reçoivent les éditions, invariant 9).
  @Get()
  @Droit('F-57', 'L')
  enVigueur(): Promise<EtablissementVersion> {
    return this.etablissement.enVigueur();
  }

  // Sans connexion : ce qu'affiche la page de connexion (É-01), rien de plus.
  @Get('entete-public')
  @Public()
  entetePublic(): Promise<EntetePublic> {
    return this.etablissement.entetePublic();
  }

  @Get('versions')
  @Droit('F-57', 'L')
  versions(): Promise<EtablissementVersion[]> {
    return this.etablissement.versions();
  }

  @Post('versions')
  @Droit('F-57', 'E')
  creer(@Body(corps(EtablissementSaisieSchema)) d: EtablissementSaisie): Promise<EtablissementVersion> {
    return this.etablissement.creer(d);
  }

  @Patch('versions/:id')
  @Droit('F-57', 'E')
  modifier(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(EtablissementModificationSchema)) d: EtablissementModification,
  ): Promise<EtablissementVersion> {
    return this.etablissement.modifier(id, d);
  }

  @Post('versions/:id/soumettre')
  @Droit('F-57', 'E')
  @HttpCode(200)
  soumettre(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(ValidationSchema)) d: { version?: number },
  ): Promise<EtablissementVersion> {
    return this.etablissement.soumettre(id, d.version);
  }

  @Post('versions/:id/valider')
  @Droit('F-57', 'V')
  @HttpCode(200)
  valider(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(ValidationSchema)) d: { version?: number },
  ): Promise<EtablissementVersion> {
    return this.etablissement.valider(id, d.version);
  }

  // Données de l'aperçu d'un document pour le brouillon en cours (aucune écriture : lecture suffit).
  @Post('apercu')
  @Droit('F-57', 'L')
  @HttpCode(200)
  apercu(@Body(corps(ApercuRequeteSchema)) r: ApercuRequete): Apercu {
    return this.etablissement.apercu(r);
  }

  // Aperçu rendu par le moteur d'édition (I1-05) : image PNG de la première page d'exemple, ou PDF A4.
  @Post('apercu/rendu')
  @Droit('F-57', 'L')
  @HttpCode(200)
  async apercuRendu(
    @Body(corps(ApercuRequeteSchema)) r: ApercuRequete,
    @Query(corps(ApercuRenduRequeteSchema)) q: { format: 'png' | 'pdf' },
    @Res() res: Response,
  ): Promise<void> {
    const rendu = await this.apercus.rendre(r, q.format);
    res.setHeader('Cache-Control', 'no-store');
    res.type(rendu.type).send(rendu.contenu);
  }

  @Post('logos')
  @Droit('F-57', 'E')
  @UseInterceptors(FileInterceptor('fichier', { limits: { fileSize: TAILLE_MAX_LOGO } }))
  deposerLogo(@UploadedFile() fichier: Express.Multer.File | undefined): Promise<LogoDepose> {
    return this.etablissement.deposerLogo(fichier);
  }

  // Sans connexion : les logos figurent sur la page de connexion ; noms aléatoires, aucun chemin accepté.
  @Get('logos/:fichier')
  @Public()
  async logo(@Param('fichier') fichier: string, @Res() res: Response): Promise<void> {
    const { contenu, type } = await this.etablissement.lireLogo(fichier);
    res.type(type).setHeader('Cache-Control', 'private, max-age=86400').send(contenu);
  }
}
