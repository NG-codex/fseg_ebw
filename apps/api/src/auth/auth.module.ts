// Accès : sessions de connexion, garde global (authentification et habilitations), routes de connexion.
import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { GardeAcces } from './garde-acces.js';
import { SessionsService } from './sessions.service.js';

@Global()
@Module({
  controllers: [AuthController],
  providers: [HabilitationsService, SessionsService, AuthService, { provide: APP_GUARD, useClass: GardeAcces }],
  exports: [HabilitationsService, SessionsService],
})
export class AuthModule {}
