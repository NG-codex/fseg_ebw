// Notes de TD (É-09, I2-03 ; partie 70, « Évaluations et sessions »). Le périmètre ENS (ses matières) et la condition
// `saisieTdParEnseignant` sont appliqués par le service ; l'import passe par l'assistant d'import (type NOTES_TD).
import { Body, Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Post, Put, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import {
  ActionNotesTdSchema,
  CorrectionNoteTdSchema,
  FicheNotationRequeteSchema,
  ListeMatieresTdRequeteSchema,
  SaisieNoteTdSchema,
  SaisieNotesTdLotSchema,
  type ActionNotesTd,
  type CorrectionNoteTd,
  type FicheNotationRequete,
  type GrilleNotesTd,
  type LigneNoteTd,
  type ListeMatieresTdRequete,
  type MatiereTd,
  type SaisieNoteTd,
  type SaisieNotesTdLot,
  type VersionNoteTd,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { EditionsModule } from '../editions/editions.controller.js';
import { ParametrageModule } from '../parametrage/parametrage.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { FicheNotationService } from './fiche-notation.service.js';
import { NotesTdService } from './notes-td.service.js';

@Controller()
export class NotesTdController {
  constructor(
    private readonly notes: NotesTdService,
    private readonly fiches: FicheNotationService,
  ) {}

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

  // Fiche à remplir à la main par l'enseignant : jamais une note, rien n'est enregistré.
  @Get('matieres/:id/notes-td/fiche')
  @Droit('F-19', 'L')
  async fiche(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(corps(FicheNotationRequeteSchema)) r: FicheNotationRequete,
    @Res() res: Response,
  ): Promise<void> {
    const f = await this.fiches.imprimer(id, r);
    res.setHeader('Cache-Control', 'no-store');
    res.attachment(f.nom).type('application/pdf').send(f.contenu);
  }

  @Get('matieres/:id/notes-td/:inscriptionId/historique')
  @Droit('F-16', 'L')
  historique(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('inscriptionId', ParseUUIDPipe) inscriptionId: string,
  ): Promise<VersionNoteTd[]> {
    return this.notes.historique(id, inscriptionId);
  }

  // Plusieurs lignes en une transaction (bouton « Enregistrer » d'É-09) : tout ou rien, version contrôlée par ligne.
  @Put('matieres/:id/notes-td')
  @Droit('F-16', 'E')
  saisirLot(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(SaisieNotesTdLotSchema)) d: SaisieNotesTdLot,
  ): Promise<LigneNoteTd[]> {
    return this.notes.saisirLot(id, d.lignes);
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
  imports: [ParametrageModule, SessionsModule, EditionsModule],
  controllers: [NotesTdController],
  providers: [NotesTdService, FicheNotationService],
  exports: [NotesTdService],
})
export class NotesTdModule {}
