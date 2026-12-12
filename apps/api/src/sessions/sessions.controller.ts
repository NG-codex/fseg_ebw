// Sessions d'examen (É-13) et actions de contrôle (É-12) : contrat de l'interface § 2.2 et § 2.6.
// Les droits ci-dessous sont ceux de la table des états (sessions.etats.ts), vérifiée par un test.
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import {
  ControleSessionSchema,
  LeveeAnonymatSchema,
  RenvoiSaisieSchema,
  SessionCreationSchema,
  SessionsRequeteSchema,
  type LeveeAnonymatResultat,
  type Session,
  type SessionCreation,
  type z,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { SessionsService } from './sessions.service.js';

@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Post()
  @Droit('F-27', 'E')
  creer(@Body(corps(SessionCreationSchema)) d: SessionCreation): Promise<Session> {
    return this.sessions.creer(d);
  }

  @Get()
  @Droit('F-27', 'L')
  lister(@Query(corps(SessionsRequeteSchema)) r: z.infer<typeof SessionsRequeteSchema>): Promise<Session[]> {
    return this.sessions.lister(r.annee);
  }

  @Get(':id')
  @Droit('F-28', 'L')
  lire(@Param('id', ParseUUIDPipe) id: string): Promise<Session> {
    return this.sessions.lire(id);
  }

  @Post(':id/epreuves/generer')
  @Droit('F-27', 'E')
  @HttpCode(200)
  genererEpreuves(@Param('id', ParseUUIDPipe) id: string): Promise<{ epreuvesCreees: number }> {
    return this.sessions.genererEpreuves(id);
  }

  @Post(':id/controler')
  @Droit('F-25', 'V')
  @HttpCode(200)
  controler(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(ControleSessionSchema)) d: z.infer<typeof ControleSessionSchema>,
  ): Promise<Session> {
    return this.sessions.controler(id, d.epreuveId, d.version);
  }

  @Post(':id/renvoyer-saisie')
  @Droit('F-25', 'V')
  @HttpCode(200)
  renvoyerSaisie(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(RenvoiSaisieSchema)) d: z.infer<typeof RenvoiSaisieSchema>,
  ): Promise<Session> {
    return this.sessions.renvoyerSaisie(id, d.motif, d.epreuveId, d.version);
  }

  @Post(':id/lever-anonymat')
  @Droit('F-26', 'E')
  @HttpCode(200)
  leverAnonymat(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(LeveeAnonymatSchema)) d: z.infer<typeof LeveeAnonymatSchema>,
  ): Promise<LeveeAnonymatResultat> {
    return this.sessions.leverAnonymat(id, d.motif, d.version);
  }
}
