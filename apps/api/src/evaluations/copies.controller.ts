// Copies : note par anonymat (É-11), annulation et rattachement d'un en-tête (É-10). Contrat de l'interface § 2.6.
import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import {
  AnnulationCopieSchema,
  RattachementCopieSchema,
  SaisieNoteSchema,
  type CopieAnonyme,
  type CopieDetaillee,
  type SaisieNote,
  type z,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { EvaluationsService } from './evaluations.service.js';

@Controller('copies')
export class CopiesController {
  constructor(private readonly evaluations: EvaluationsService) {}

  // Réponse : la ligne anonyme de la grille (schéma strict CopieAnonymeSchema).
  @Put(':id/note')
  @Droit('F-23', 'E')
  saisirNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(SaisieNoteSchema)) d: SaisieNote,
  ): Promise<CopieAnonyme> {
    return this.evaluations.saisirNote(id, d);
  }

  @Post(':id/annuler')
  @Droit('F-20', 'V')
  @HttpCode(200)
  annuler(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(AnnulationCopieSchema)) d: z.infer<typeof AnnulationCopieSchema>,
  ): Promise<CopieDetaillee> {
    return this.evaluations.annulerCopie(id, d.motif, d.version);
  }

  @Post(':id/rattacher')
  @Droit('F-20', 'V')
  @HttpCode(200)
  rattacher(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(RattachementCopieSchema)) d: z.infer<typeof RattachementCopieSchema>,
  ): Promise<CopieDetaillee> {
    return this.evaluations.rattacherCopie(id, d.inscriptionId, d.motif, d.version);
  }
}
