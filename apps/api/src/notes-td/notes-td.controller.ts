// Notes de TD (É-09, I2-03 ; partie 70, « Évaluations et sessions »). Le périmètre ENS (ses matières) et la condition
// `saisieTdParEnseignant` sont appliqués par le service ; l'import passe par l'assistant d'import (type NOTES_TD).
import { Body, Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import {
  ActionNotesTdSchema,
  CorrectionNoteTdSchema,
  ListeMatieresTdRequeteSchema,
  SaisieNoteTdSchema,
  type ActionNotesTd,
  type CorrectionNoteTd,
  type GrilleNotesTd,
  type LigneNoteTd,
  type ListeMatieresTdRequete,
  type MatiereTd,
  type SaisieNoteTd,
  type VersionNoteTd,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { ParametrageModule } from '../parametrage/parametrage.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { NotesTdService } from './notes-td.service.js';

@Controller()
export class NotesTdController {
  constructor(private readonly notes: NotesTdService) {}

  @Get('notes-td')
  @Droit('F-16', 'L')
  lister(@Query(corps(ListeMatieresTdRequeteSchema)) r: ListeMatieresTdRequete): Promise<MatiereTd[]> {
    return this.notes.lister(r);
  }

  @Get('matieres/:id/notes-td')
  @Droit('F-16', 'L')
  grille(@Param('id', ParseUUIDPipe) id: string): Promise<GrilleNotesTd> {
    return this.notes.grille(id);
  }

  @Get('matieres/:id/notes-td/:inscriptionId/historique')
  @Droit('F-16', 'L')
  historique(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('inscriptionId', ParseUUIDPipe) inscriptionId: string,
  ): Promise<VersionNoteTd[]> {
    return this.notes.historique(id, inscriptionId);
  }

  @Put('matieres/:id/notes-td/:inscriptionId')
  @Droit('F-16', 'E')
  saisir(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('inscriptionId', ParseUUIDPipe) inscriptionId: string,
    @Body(corps(SaisieNoteTdSchema)) d: SaisieNoteTd,
  ): Promise<LigneNoteTd> {
    return this.notes.saisir(id, { ...d, inscriptionId });
  }

  @Post('matieres/:id/notes-td/:inscriptionId/corriger')
  @Droit('F-18', 'V')
  @HttpCode(200)
  corriger(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('inscriptionId', ParseUUIDPipe) inscriptionId: string,
    @Body(corps(CorrectionNoteTdSchema)) d: CorrectionNoteTd,
  ): Promise<LigneNoteTd> {
    return this.notes.corriger(id, { ...d, inscriptionId });
  }

  @Post('matieres/:id/notes-td/terminer')
  @Droit('F-16', 'E')
  @HttpCode(200)
  terminer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(ActionNotesTdSchema)) d: ActionNotesTd,
  ): Promise<GrilleNotesTd> {
    return this.notes.terminer(id, d.version);
  }

  @Post('matieres/:id/notes-td/valider')
  @Droit('F-18', 'V')
  @HttpCode(200)
  valider(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(ActionNotesTdSchema)) d: ActionNotesTd,
  ): Promise<GrilleNotesTd> {
    return this.notes.valider(id, d.version);
  }
}

@Module({
  imports: [ParametrageModule, SessionsModule],
  controllers: [NotesTdController],
  providers: [NotesTdService],
  exports: [NotesTdService],
})
export class NotesTdModule {}
