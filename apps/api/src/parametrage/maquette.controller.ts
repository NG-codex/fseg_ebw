// Routes de la maquette (É-03 ; F-02 formations, F-03 UE et matières). Contrat de l'interface § 2.3.
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import {
  FormationCreationSchema,
  FormationsRequeteSchema,
  MatiereCreationSchema,
  MatiereModificationSchema,
  UeCreationSchema,
  UeModificationSchema,
  type Formation,
  type FormationCreation,
  type Maquette,
  type MatiereCreation,
  type MatiereModification,
  type UeCreation,
  type UeModification,
  type ValidationMaquette,
  type z,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { MaquetteService } from './maquette.service.js';

@Controller()
export class MaquetteController {
  constructor(private readonly maquette: MaquetteService) {}

  @Get('formations')
  @Droit('F-02', 'L')
  listerFormations(
    @Query(corps(FormationsRequeteSchema)) r: z.infer<typeof FormationsRequeteSchema>,
  ): Promise<Formation[]> {
    return this.maquette.listerFormations(r.annee);
  }

  @Post('formations')
  @Droit('F-02', 'E')
  creerFormation(@Body(corps(FormationCreationSchema)) d: FormationCreation): Promise<Formation> {
    return this.maquette.creerFormation(d);
  }

  @Get('formations/:id/ues')
  @Droit('F-03', 'L')
  ues(@Param('id', ParseUUIDPipe) id: string): Promise<Maquette> {
    return this.maquette.maquette(id);
  }

  // Même arbre que /ues (question QA-02 du contrat de l'interface) : aperçu du cartouche du PV (G1).
  @Get('formations/:id/maquette')
  @Droit('F-03', 'L')
  maquetteFormation(@Param('id', ParseUUIDPipe) id: string): Promise<Maquette> {
    return this.maquette.maquette(id);
  }

  @Post('formations/:id/ues')
  @Droit('F-03', 'E')
  creerUe(@Param('id', ParseUUIDPipe) id: string, @Body(corps(UeCreationSchema)) d: UeCreation): Promise<Maquette> {
    return this.maquette.creerUe(id, d);
  }

  @Post('formations/:id/valider-maquette')
  @Droit('F-03', 'E')
  @HttpCode(200)
  validerMaquette(@Param('id', ParseUUIDPipe) id: string): Promise<ValidationMaquette> {
    return this.maquette.validerMaquette(id);
  }

  @Patch('ues/:id')
  @Droit('F-03', 'E')
  modifierUe(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(UeModificationSchema)) d: UeModification,
  ): Promise<Maquette> {
    return this.maquette.modifierUe(id, d);
  }

  @Post('ues/:id/matieres')
  @Droit('F-03', 'E')
  creerMatiere(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(MatiereCreationSchema)) d: MatiereCreation,
  ): Promise<Maquette> {
    return this.maquette.creerMatiere(id, d);
  }

  @Patch('matieres/:id')
  @Droit('F-03', 'E')
  modifierMatiere(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(MatiereModificationSchema)) d: MatiereModification,
  ): Promise<Maquette> {
    return this.maquette.modifierMatiere(id, d);
  }
}
