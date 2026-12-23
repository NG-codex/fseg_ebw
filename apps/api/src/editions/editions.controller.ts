// Routes du centre des éditions (É-17, contrat de l'interface § 2.7). Le droit d'éditer dépend du type de document
// (listes : F-43 E ; listes de contrôle de la session : F-19, F-22 + F-20 V, F-24 ou F-25 V) : POST /editions est ouverte à tout compte connecté et le service vérifie le droit du type et la
// production F-44 E. Les lectures exigent F-44 L ; le service y ajoute l'auteur ou la fonction de lecture du type,
// dans le périmètre du profil (ENS : ses matières).
import { Body, Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import {
  DemandeEditionSchema,
  ListeEditionsRequeteSchema,
  VerificationRequeteSchema,
  type DemandeEdition,
  type Edition,
  type EditionCreee,
  type EntreeCatalogue,
  type VerificationEdition,
  type z,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Connecte, Droit } from '../comptes/droits.js';
import { InscriptionsModule } from '../inscriptions/inscriptions.module.js';
import { ParametrageModule } from '../parametrage/parametrage.module.js';
import { ResultatsModule } from '../resultats/resultats.module.js';
import { TachesModule } from '../taches/taches.controller.js';
import { ApercuService } from './apercu.service.js';
import { DocumentsEtudiantService } from './documents-etudiant.service.js';
import { EditionsService } from './editions.service.js';
import { ListesControleService } from './listes-controle.service.js';
import { ListeJuryService } from './liste-jury.service.js';
import { ListesService } from './listes.service.js';
import { NavigateurPdf } from './navigateur.js';
import { PvFormationService } from './pv-formation.service.js';
import { PvSyntheseService } from './pv-synthese.service.js';
import { PvService } from './pv.service.js';

@Controller('editions')
export class EditionsController {
  constructor(private readonly editions: EditionsService) {}

  @Get('catalogue')
  @Droit('F-44', 'L')
  catalogue(): EntreeCatalogue[] {
    return this.editions.catalogue();
  }

  @Get('verification')
  @Droit('F-44', 'L')
  verifier(
    @Query(corps(VerificationRequeteSchema)) r: z.infer<typeof VerificationRequeteSchema>,
  ): Promise<VerificationEdition> {
    return this.editions.verifier(r.reference);
  }

  @Get()
  @Droit('F-44', 'L')
  lister(@Query(corps(ListeEditionsRequeteSchema)) r: z.infer<typeof ListeEditionsRequeteSchema>): Promise<Edition[]> {
    return this.editions.lister(r);
  }

  @Post()
  @Connecte()
  @HttpCode(202)
  demander(@Body(corps(DemandeEditionSchema)) d: DemandeEdition): Promise<EditionCreee> {
    return this.editions.demander(d);
  }

  @Get(':id')
  @Droit('F-44', 'L')
  consulter(@Param('id', ParseUUIDPipe) id: string): Promise<Edition> {
    return this.editions.consulter(id);
  }

  @Get(':id/fichier')
  @Droit('F-44', 'L')
  async fichier(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response): Promise<void> {
    const f = await this.editions.fichier(id);
    res.setHeader('Cache-Control', 'no-store');
    res.attachment(f.nom).type(f.type).send(f.contenu);
  }
}

@Module({
  imports: [ParametrageModule, InscriptionsModule, TachesModule, ResultatsModule],
  controllers: [EditionsController],
  providers: [
    EditionsService,
    ListesService,
    PvService,
    PvFormationService,
    PvSyntheseService,
    ListesControleService,
    DocumentsEtudiantService,
    ListeJuryService,
    ApercuService,
    NavigateurPdf,
  ],
  // Fin de saisie d'une épreuve (évaluations), aperçu rendu de l'établissement, navigateur partagé (un seul Chromium,
  // liste des parcours d'É-22) et synthèse de l'année d'une formation (PvSyntheseService.syntheseAnnuelle).
  exports: [EditionsService, ApercuService, NavigateurPdf, PvSyntheseService],
})
export class EditionsModule {}
