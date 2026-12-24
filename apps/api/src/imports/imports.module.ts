// Routes de l'assistant d'import (É-05, contrat de l'interface § 2.4). Le droit dépend du type de fichier
// (ETUDIANTS : F-07, NOTES_TD : F-17) : les routes sont ouvertes à tout compte connecté et le service vérifie le droit du type.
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
  CorrespondanceSchema,
  DepotImportSchema,
  ListeImportsRequeteSchema,
  ModeleImportRequeteSchema,
  ModeleParametrageRequeteSchema,
  type ApercuModeleParametrage,
  type LotImportVue,
  type ModeleParametrageRequete,
  type z,
} from '@fseg/contrats';
import { contexteCourant } from '../commun/contexte.js';
import { corps } from '../commun/validation.js';
import { ComptesModule } from '../comptes/comptes.module.js';
import { Connecte, Droit } from '../comptes/droits.js';
import { InscriptionsModule } from '../inscriptions/inscriptions.module.js';
import { NotesTdModule } from '../notes-td/notes-td.controller.js';
import { ParametrageModule } from '../parametrage/parametrage.module.js';
import { ParcoursModule } from '../parcours/parcours.module.js';
import { ImportsService } from './imports.service.js';
import { ParametrageFichierService } from './parametrage/parametrage-fichier.service.js';

const TAILLE_MAX = 10 * 1024 * 1024; // É-05 : 10 Mo
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

@Controller('imports')
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  @Get()
  @Connecte()
  lister(
    @Query(corps(ListeImportsRequeteSchema)) r: z.infer<typeof ListeImportsRequeteSchema>,
  ): Promise<LotImportVue[]> {
    return this.imports.lister(r.type, r.statut);
  }

  @Get('modeles/:type')
  @Connecte()
  async modele(
    @Param('type') type: string,
    @Query(corps(ModeleImportRequeteSchema)) r: z.infer<typeof ModeleImportRequeteSchema>,
    @Res() res: Response,
  ): Promise<void> {
    const contenu = await this.imports.modele(type, contexteCourant()?.langue ?? 'FR', r.matiere);
    res.attachment(`modele-${type.toLowerCase()}.xlsx`).type(XLSX).send(contenu);
  }

  @Post()
  @Connecte()
  @UseInterceptors(FileInterceptor('fichier', { limits: { fileSize: TAILLE_MAX } }))
  deposer(
    @UploadedFile() fichier: Express.Multer.File | undefined,
    @Body(corps(DepotImportSchema)) d: z.infer<typeof DepotImportSchema>,
  ): Promise<LotImportVue> {
    return this.imports.deposer(d.type, fichier, d.annee, d.matiere);
  }

  @Get(':id')
  @Connecte()
  consulter(@Param('id', ParseUUIDPipe) id: string): Promise<LotImportVue> {
    return this.imports.consulter(id);
  }

  @Get(':id/rejets.xlsx')
  @Connecte()
  async rejets(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response): Promise<void> {
    const contenu = await this.imports.rejets(id, contexteCourant()?.langue ?? 'FR');
    res.attachment('rejets.xlsx').type(XLSX).send(contenu);
  }

  @Get(':id/rapport')
  @Connecte()
  async rapport(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response): Promise<void> {
    const contenu = await this.imports.rapport(id, contexteCourant()?.langue ?? 'FR');
    res.attachment('rapport-parametrage.xlsx').type(XLSX).send(contenu);
  }

  @Post(':id/correspondance')
  @Connecte()
  @HttpCode(200)
  correspondance(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(CorrespondanceSchema)) d: z.infer<typeof CorrespondanceSchema>,
  ): Promise<LotImportVue> {
    return this.imports.changerCorrespondance(
      id,
      Object.fromEntries(Object.entries(d.correspondance).map(([k, v]) => [Number(k), v])),
    );
  }

  @Post(':id/executer')
  @Connecte()
  @HttpCode(200)
  executer(@Param('id', ParseUUIDPipe) id: string): Promise<LotImportVue> {
    return this.imports.executer(id);
  }

  @Post(':id/abandonner')
  @Connecte()
  @HttpCode(200)
  abandonner(@Param('id', ParseUUIDPipe) id: string): Promise<LotImportVue> {
    return this.imports.abandonner(id);
  }
}

// Paramétrage par modèle Excel (É-27) : génération du classeur ; le rechargement passe par POST /imports.
@Controller('parametrage')
export class ParametrageFichierController {
  constructor(private readonly parametrage: ParametrageFichierService) {}

  @Get('modele')
  @Droit('F-71', 'L')
  async modele(
    @Query(corps(ModeleParametrageRequeteSchema)) r: ModeleParametrageRequete,
    @Res() res: Response,
  ): Promise<void> {
    const { contenu, nom } = await this.parametrage.generer(r);
    res.attachment(nom).type(XLSX).send(contenu);
  }

  // Aperçu du classeur demandé (É-27) : colonnes et premières lignes de chaque feuille, avant le téléchargement.
  @Get('modele/apercu')
  @Droit('F-71', 'L')
  apercu(@Query(corps(ModeleParametrageRequeteSchema)) r: ModeleParametrageRequete): Promise<ApercuModeleParametrage> {
    return this.parametrage.apercu(r);
  }
}

@Module({
  imports: [ParametrageModule, NotesTdModule, ComptesModule, InscriptionsModule, ParcoursModule],
  controllers: [ImportsController, ParametrageFichierController],
  providers: [ImportsService, ParametrageFichierService],
})
export class ImportsModule {}
