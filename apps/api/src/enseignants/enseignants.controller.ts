// Routes des enseignants (F-49) et des affectations aux matières (F-67) : écran É-19, contrat de l'interface § 2.8.
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import {
  AffectationClotureSchema,
  AffectationCreationSchema,
  AffectationsDecisionSchema,
  AffectationsRequeteSchema,
  DecisionMotiveeSchema,
  EnseignantCreationSchema,
  EnseignantModificationSchema,
  EnseignantsRequeteSchema,
  FormationsRequeteSchema,
  RepriseAffectationsSchema,
  type Affectation,
  type AffectationCloture,
  type AffectationCreation,
  type AffectationsDecision,
  type AffectationsRequete,
  type Enseignant,
  type EnseignantCreation,
  type EnseignantDetail,
  type EnseignantModification,
  type EnseignantsRequete,
  type RepriseAffectations,
  type z,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { AffectationsService } from './affectations.service.js';
import { EnseignantsService } from './enseignants.service.js';

@Controller('enseignants')
export class EnseignantsController {
  constructor(private readonly enseignants: EnseignantsService) {}

  @Get()
  @Droit('F-49', 'L')
  lister(@Query(corps(EnseignantsRequeteSchema)) r: EnseignantsRequete): Promise<Enseignant[]> {
    return this.enseignants.lister(r);
  }

  @Post()
  @Droit('F-49', 'E')
  creer(@Body(corps(EnseignantCreationSchema)) d: EnseignantCreation): Promise<EnseignantDetail> {
    return this.enseignants.creer(d);
  }

  @Get(':id')
  @Droit('F-49', 'L')
  detail(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(corps(FormationsRequeteSchema)) r: z.infer<typeof FormationsRequeteSchema>,
  ): Promise<EnseignantDetail> {
    return this.enseignants.detail(id, r.annee);
  }

  @Patch(':id')
  @Droit('F-49', 'E')
  modifier(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(EnseignantModificationSchema)) d: EnseignantModification,
  ): Promise<EnseignantDetail> {
    return this.enseignants.modifier(id, d);
  }
}

@Controller('affectations')
export class AffectationsController {
  constructor(private readonly affectations: AffectationsService) {}

  @Get()
  @Droit('F-67', 'L')
  lister(@Query(corps(AffectationsRequeteSchema)) r: AffectationsRequete): Promise<Affectation[]> {
    return this.affectations.lister(r);
  }

  @Post()
  @Droit('F-67', 'E')
  creer(@Body(corps(AffectationCreationSchema)) d: AffectationCreation): Promise<Affectation[]> {
    return this.affectations.creer(d);
  }

  @Post('valider')
  @Droit('F-67', 'V')
  @HttpCode(200)
  decider(@Body(corps(AffectationsDecisionSchema)) d: AffectationsDecision): Promise<Affectation[]> {
    return this.affectations.decider(d);
  }

  @Post('reprendre')
  @Droit('F-67', 'E')
  @HttpCode(200)
  reprendre(@Body(corps(RepriseAffectationsSchema)) d: RepriseAffectations) {
    return this.affectations.reprendre(d);
  }

  @Post(':id/cloturer')
  @Droit('F-67', 'E')
  @HttpCode(200)
  cloturer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(AffectationClotureSchema)) d: AffectationCloture,
  ): Promise<Affectation> {
    return this.affectations.cloturer(id, d);
  }

  @Post(':id/annuler')
  @Droit('F-67', 'E')
  @HttpCode(200)
  annuler(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(DecisionMotiveeSchema)) d: { motif: string; version?: number },
  ): Promise<Affectation> {
    return this.affectations.annuler(id, d.motif, d.version);
  }
}
