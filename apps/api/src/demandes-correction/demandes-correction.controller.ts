// Demandes de correction (RG-57, É-30 ; partie 70, « Évaluations et sessions »). Routes ouvertes à tout compte
// connecté : le droit dépend de l'objet de la demande (section demandes_correction de habilitations.yaml) et il est
// vérifié par le service (403 DROIT_INSUFFISANT avec la fonction et le niveau manquants).
import { Body, Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import {
  AnnulationDemandeSchema,
  DemandeCorrectionCreationSchema,
  DemandesCorrectionRequeteSchema,
  RefusDemandeSchema,
  TraitementDemandeSchema,
  type AnnulationDemande,
  type DemandeCorrection,
  type DemandeCorrectionCreation,
  type DemandesCorrectionRequete,
  type RefusDemande,
  type TraitementDemande,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Connecte } from '../comptes/droits.js';
import { EtablissementModule } from '../etablissement/etablissement.module.js';
import { EvaluationsModule } from '../evaluations/evaluations.module.js';
import { NotesTdModule } from '../notes-td/notes-td.controller.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { DemandesCorrectionService } from './demandes-correction.service.js';

@Controller('demandes-correction')
export class DemandesCorrectionController {
  constructor(private readonly demandes: DemandesCorrectionService) {}

  @Post()
  @Connecte()
  deposer(@Body(corps(DemandeCorrectionCreationSchema)) d: DemandeCorrectionCreation): Promise<DemandeCorrection> {
    return this.demandes.deposer(d);
  }

  @Get()
  @Connecte()
  lister(@Query(corps(DemandesCorrectionRequeteSchema)) r: DemandesCorrectionRequete): Promise<DemandeCorrection[]> {
    return this.demandes.lister(r);
  }

  @Get(':id')
  @Connecte()
  consulter(@Param('id', ParseUUIDPipe) id: string): Promise<DemandeCorrection> {
    return this.demandes.consulter(id);
  }

  @Post(':id/appliquer')
  @Connecte()
  @HttpCode(200)
  appliquer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(TraitementDemandeSchema)) d: TraitementDemande,
  ): Promise<DemandeCorrection> {
    return this.demandes.appliquer(id, d.version, d.motif);
  }

  @Post(':id/traiter')
  @Connecte()
  @HttpCode(200)
  traiter(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(TraitementDemandeSchema)) d: TraitementDemande,
  ): Promise<DemandeCorrection> {
    return this.demandes.traiter(id, d.version, d.motif);
  }

  @Post(':id/refuser')
  @Connecte()
  @HttpCode(200)
  refuser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(RefusDemandeSchema)) d: RefusDemande,
  ): Promise<DemandeCorrection> {
    return this.demandes.refuser(id, d.version, d.motif);
  }

  @Post(':id/annuler')
  @Connecte()
  @HttpCode(200)
  annuler(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(AnnulationDemandeSchema)) d: AnnulationDemande,
  ): Promise<DemandeCorrection> {
    return this.demandes.annuler(id, d.version);
  }
}

@Module({
  imports: [SessionsModule, EvaluationsModule, NotesTdModule, EtablissementModule],
  controllers: [DemandesCorrectionController],
  providers: [DemandesCorrectionService],
  exports: [DemandesCorrectionService],
})
export class DemandesCorrectionModule {}
