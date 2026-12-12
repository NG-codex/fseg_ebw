// Gestion des comptes et des profils (É-20, I1-04). Les services d'habilitations et de sessions viennent du
// module des accès (global), le journal d'audit du module d'audit (global).
import { Module } from '@nestjs/common';
import { ComptesController } from './comptes.controller.js';
import { ComptesService } from './comptes.service.js';

@Module({ controllers: [ComptesController], providers: [ComptesService], exports: [ComptesService] })
export class ComptesModule {}
