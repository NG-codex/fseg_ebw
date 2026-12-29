// Verrouillage et réouverture d'une session publiée (RG-14, RG-26, É-13, DA-67) : motif obligatoire, version lue de la
// session (invariant 10). Verrouillage : F-36 V (responsable des examens). Réouverture en deux étapes (quatre yeux) :
// demande F-78 E (responsable des examens), réouverture ou refus F-78 V (responsable de la faculté). Mêmes droits que
// la table des états (sessions.etats.ts).
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  DemandeReouvertureCreationSchema,
  PublicationSessionSchema,
  RefusReouvertureSchema,
  type ApercuReouverture,
  type DemandeReouvertureCreation,
  type PublicationSession,
  type RefusReouverture,
  type Session,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { DemandesReouvertureService } from './demandes-reouverture.service.js';
import { VerrouillageService } from './verrouillage.service.js';

@Controller('sessions')
export class VerrouillageController {
  constructor(
    private readonly verrouillage: VerrouillageService,
    private readonly demandes: DemandesReouvertureService,
  ) {}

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

  // Demande de réouverture d'une session verrouillée (année ouverte), une seule en attente.
  @Post(':id/reouverture/demande')
  @Droit('F-78', 'E')
  @HttpCode(200)
  demanderReouverture(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(DemandeReouvertureCreationSchema)) d: DemandeReouvertureCreation,
  ): Promise<ApercuReouverture> {
    return this.demandes.demander(id, d.motif, d.version);
  }

  @Post(':id/reouverture/refus')
  @Droit('F-78', 'V')
  @HttpCode(200)
  refuserReouverture(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(RefusReouvertureSchema)) d: RefusReouverture,
  ): Promise<ApercuReouverture> {
    return this.demandes.refuser(id, d.motif);
  }

  @Get(':id/reouverture/apercu')
  @Droit('F-78', 'L')
  apercuReouverture(@Param('id', ParseUUIDPipe) id: string): Promise<ApercuReouverture> {
    return this.demandes.apercu(id);
  }

  // VERROUILLEE → DELIBEREE (rattrapage) ou CALCULEE (session normale), sur la demande en attente : acquis de la
  // session annulés avec le motif, jamais supprimés.
  @Post(':id/rouvrir')
  @Droit('F-78', 'V')
  @HttpCode(200)
  rouvrir(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(PublicationSessionSchema)) d: PublicationSession,
  ): Promise<Session> {
    return this.verrouillage.rouvrir(id, d.motif, d.version);
  }
}
