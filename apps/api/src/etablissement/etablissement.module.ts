// Identité de l'établissement (É-21, I1-05) : versions de l'en-tête, du pied de page, des logos et des
// signataires, injectées dans toutes les éditions (invariant 9).
import { Module } from '@nestjs/common';
import { EtablissementController } from './etablissement.controller.js';
import { EtablissementService } from './etablissement.service.js';

@Module({ controllers: [EtablissementController], providers: [EtablissementService], exports: [EtablissementService] })
export class EtablissementModule {}
