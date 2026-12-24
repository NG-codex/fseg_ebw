// Programme de l'inscription et acquis (É-22 ; F-58, F-59, F-60) : génération, consultation, dettes, retrait ou
// dispense d'une ligne, validation et réouverture ; acquis historiques saisis, validés, annulés.
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  AcquisCreationSchema,
  AjoutDetteSchema,
  GenerationProgrammesSchema,
  MotifObligatoireSchema,
  PvAcquisSchema,
  RetraitLigneSchema,
  type Acquis,
  type AcquisCreation,
  type AjoutDette,
  type BilanGeneration,
  type GenerationProgrammes,
  type Programme,
  type PvAcquis,
  type PvAValider,
  type RetraitLigne,
  type z,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { AcquisService } from './acquis.service.js';
import { ProgrammeService } from './programme.service.js';

type Motif = z.infer<typeof MotifObligatoireSchema>;

@Controller()
export class ProgrammeController {
  constructor(
    private readonly programme: ProgrammeService,
    private readonly acquis: AcquisService,
  ) {}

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

  @Post('inscriptions/:id/programme/rouvrir')
  @Droit('F-58', 'V')
  @HttpCode(200)
  rouvrir(@Param('id', ParseUUIDPipe) id: string, @Body(corps(MotifObligatoireSchema)) d: Motif): Promise<Programme> {
    return this.programme.rouvrir(id, d.motif);
  }

  @Post('inscriptions/:id/programme/lignes')
  @Droit('F-58', 'E')
  ajouterDette(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(AjoutDetteSchema)) d: AjoutDette,
  ): Promise<Programme> {
    return this.programme.ajouterDette(id, d);
  }

  @Post('lignes-programme/:id/retirer')
  @Droit('F-58', 'E')
  @HttpCode(200)
  retirer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(RetraitLigneSchema)) d: RetraitLigne,
  ): Promise<Programme> {
    return this.programme.retirerLigne(id, d);
  }

  @Post('programmes/generer')
  @Droit('F-58', 'E')
  @HttpCode(200)
  genererPlusieurs(@Body(corps(GenerationProgrammesSchema)) g: GenerationProgrammes): Promise<BilanGeneration> {
    return this.programme.genererPlusieurs(g);
  }

  @Get('etudiants/:id/acquis')
  @Droit('F-60', 'L')
  listerAcquis(@Param('id', ParseUUIDPipe) id: string): Promise<Acquis[]> {
    return this.acquis.lister(id);
  }

  @Post('etudiants/:id/acquis')
  @Droit('F-59', 'E')
  creerAcquis(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(AcquisCreationSchema)) d: AcquisCreation,
  ): Promise<Acquis> {
    return this.acquis.creer(id, d);
  }

  @Get('acquis/a-valider')
  @Droit('F-59', 'L')
  acquisAValider(): Promise<PvAValider[]> {
    return this.acquis.aValider();
  }

  @Post('acquis/valider')
  @Droit('F-59', 'V')
  @HttpCode(200)
  validerPvAcquis(@Body(corps(PvAcquisSchema)) d: PvAcquis): Promise<PvAValider> {
    return this.acquis.validerPv(d);
  }

  @Post('acquis/:id/valider')
  @Droit('F-59', 'V')
  @HttpCode(200)
  validerAcquis(@Param('id', ParseUUIDPipe) id: string): Promise<Acquis> {
    return this.acquis.valider(id);
  }

  @Post('acquis/:id/annuler')
  @Droit('F-59', 'V')
  @HttpCode(200)
  annulerAcquis(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(MotifObligatoireSchema)) d: Motif,
  ): Promise<Acquis> {
    return this.acquis.annuler(id, d.motif);
  }
}
