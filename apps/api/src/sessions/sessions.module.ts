// Sessions d'examen et machine à états (I2-02) ; contrôle et levée d'anonymat (I2-06).
import { Module } from '@nestjs/common';
import { ParametrageModule } from '../parametrage/parametrage.module.js';
import { SessionsController } from './sessions.controller.js';
import { SessionsService } from './sessions.service.js';

@Module({
  imports: [ParametrageModule],
  controllers: [SessionsController],
  providers: [SessionsService],
  exports: [SessionsService],
})
export class SessionsModule {}
