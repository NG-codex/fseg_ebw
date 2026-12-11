// Parcours (I1-12, en partie) : programme de l'inscription (RG-19). Acquis et dettes viendront avec É-22.
import { Module } from '@nestjs/common';
import { ProgrammeController } from './programme.controller.js';
import { ProgrammeService } from './programme.service.js';

@Module({ controllers: [ProgrammeController], providers: [ProgrammeService] })
export class ParcoursModule {}
