// Suivi des tâches différées (contrat de l'interface § 1, dossier § 3.9) : l'interface interroge cette route toutes
// les deux secondes. Ouverte à tout compte connecté ; le service n'accepte que le demandeur ou un compte qui détient
// la fonction de la tâche.
import { Controller, Get, Module, Param, ParseUUIDPipe } from '@nestjs/common';
import type { Tache } from '@fseg/contrats';
import { Connecte } from '../comptes/droits.js';
import { TachesService } from './taches.service.js';

@Controller('taches')
export class TachesController {
  constructor(private readonly taches: TachesService) {}

  @Get(':id')
  @Connecte()
  consulter(@Param('id', ParseUUIDPipe) id: string): Promise<Tache> {
    return this.taches.consulter(id);
  }
}

@Module({ controllers: [TachesController], providers: [TachesService], exports: [TachesService] })
export class TachesModule {}
