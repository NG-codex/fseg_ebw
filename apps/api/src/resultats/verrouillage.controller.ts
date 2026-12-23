// Verrouillage et réouverture d'une session publiée (RG-26, É-13, DA-64) : droit F-36 V (responsable des examens),
// motif obligatoire, version lue de la session (invariant 10). Mêmes droits que la table des états (sessions.etats.ts).
import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { PublicationSessionSchema, type PublicationSession, type Session } from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { VerrouillageService } from './verrouillage.service.js';

@Controller('sessions')
export class VerrouillageController {
  constructor(private readonly verrouillage: VerrouillageService) {}

  // PUBLIEE → VERROUILLEE : acquis (RG-26) créés dans la même transaction.
  @Post(':id/verrouiller')
  @Droit('F-36', 'V')
  @HttpCode(200)
  verrouiller(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(PublicationSessionSchema)) d: PublicationSession,
  ): Promise<Session> {
    return this.verrouillage.verrouiller(id, d.motif, d.version);
  }

  // VERROUILLEE → DELIBEREE : acquis de la session annulés avec le motif, jamais supprimés.
  @Post(':id/rouvrir')
  @Droit('F-36', 'V')
  @HttpCode(200)
  rouvrir(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(PublicationSessionSchema)) d: PublicationSession,
  ): Promise<Session> {
    return this.verrouillage.rouvrir(id, d.motif, d.version);
  }
}
