// Routes de la délibération (RG-10, RG-13, É-13, É-15) : droits de la table des états (sessions.etats.ts), vérifiée
// par un test.
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  DecisionCollectiveSchema,
  TransitionDeliberationSchema,
  type DecisionCollective,
  type DecisionJuryVue,
  type Session,
  type TransitionDeliberation,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { DeliberationService } from './deliberation.service.js';

@Controller('sessions')
export class DeliberationController {
  constructor(private readonly deliberation: DeliberationService) {}

  @Post(':id/pv-provisoire')
  @Droit('F-33', 'E')
  @HttpCode(200)
  pvProvisoire(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(TransitionDeliberationSchema)) d: TransitionDeliberation,
  ): Promise<Session> {
    return this.deliberation.pvProvisoire(id, d);
  }

  @Get(':id/decisions')
  @Droit('F-34', 'L')
  decisions(@Param('id', ParseUUIDPipe) id: string): Promise<DecisionJuryVue[]> {
    return this.deliberation.lister(id);
  }

  @Post(':id/decisions')
  @Droit('F-34', 'E')
  decider(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(DecisionCollectiveSchema)) d: DecisionCollective,
  ): Promise<DecisionJuryVue[]> {
    return this.deliberation.decider(id, d);
  }

  @Post(':id/deliberer')
  @Droit('F-34', 'E')
  @HttpCode(200)
  deliberer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(TransitionDeliberationSchema)) d: TransitionDeliberation,
  ): Promise<Session> {
    return this.deliberation.deliberer(id, d);
  }
}
