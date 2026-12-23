// Comptes, profils et habilitations (É-20, contrat de l'interface § 2.9). Comptes : F-52 (ADM E). Profils : F-53
// (ADM E ; RF V pour valider ou refuser les profils en attente). Le journal (F-55) : audit/journal.controller.ts.
import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import {
  AffectationDemandeSchema,
  ChangementStatutCompteSchema,
  CompteCreationSchema,
  CompteModificationSchema,
  ComptesRequeteSchema,
  RefusAffectationSchema,
  SuppressionCompteSchema,
  ValidationAffectationSchema,
  type AffectationDemande,
  type AffectationSignalee,
  type Compte,
  type CompteCree,
  type CompteCreation,
  type CompteModification,
  type ComptesRequete,
  type HabilitationsVue,
  type RefusAffectation,
  type SuppressionCompte,
  type ValidationAffectation,
  type z,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { ComptesService } from './comptes.service.js';
import { Droit } from './droits.js';

type ChangementStatut = z.infer<typeof ChangementStatutCompteSchema>;
const Id = () => new ParseUUIDPipe();

@Controller()
export class ComptesController {
  constructor(private readonly comptes: ComptesService) {}

  @Get('utilisateurs')
  @Droit('F-52', 'L')
  lister(@Query(corps(ComptesRequeteSchema)) f: ComptesRequete): Promise<Compte[]> {
    return this.comptes.lister(f);
  }

  @Get('utilisateurs/:id')
  @Droit('F-52', 'L')
  consulter(@Param('id', Id()) id: string): Promise<Compte> {
    return this.comptes.consulter(id);
  }

  @Post('utilisateurs')
  @Droit('F-52', 'E')
  creer(@Body(corps(CompteCreationSchema)) d: CompteCreation): Promise<CompteCree> {
    return this.comptes.creer(d);
  }

  @Patch('utilisateurs/:id')
  @Droit('F-52', 'E')
  modifier(
    @Param('id', Id()) id: string,
    @Body(corps(CompteModificationSchema)) d: CompteModification,
  ): Promise<Compte> {
    return this.comptes.modifier(id, d);
  }

  @Delete('utilisateurs/:id')
  @Droit('F-52', 'E')
  @HttpCode(200)
  supprimer(
    @Param('id', Id()) id: string,
    @Body(corps(SuppressionCompteSchema)) d: SuppressionCompte,
  ): Promise<{ effacement: 'PHYSIQUE' | 'LOGIQUE' }> {
    return this.comptes.supprimer(id, d);
  }

  @Post('utilisateurs/:id/desactiver')
  @Droit('F-52', 'E')
  @HttpCode(200)
  desactiver(
    @Param('id', Id()) id: string,
    @Body(corps(ChangementStatutCompteSchema)) d: ChangementStatut,
  ): Promise<Compte> {
    return this.comptes.desactiver(id, d.motif, d.version);
  }

  @Post('utilisateurs/:id/activer')
  @Droit('F-52', 'E')
  @HttpCode(200)
  activer(
    @Param('id', Id()) id: string,
    @Body(corps(ChangementStatutCompteSchema)) d: ChangementStatut,
  ): Promise<Compte> {
    return this.comptes.activer(id, d.motif, d.version);
  }

  @Post('utilisateurs/:id/mot-de-passe')
  @Droit('F-52', 'E')
  @HttpCode(200)
  reinitialiserMotDePasse(@Param('id', Id()) id: string): Promise<{ motDePasseProvisoire: string }> {
    return this.comptes.reinitialiserMotDePasse(id);
  }

  @Post('utilisateurs/:id/debloquer')
  @Droit('F-52', 'E')
  @HttpCode(200)
  debloquer(@Param('id', Id()) id: string): Promise<Compte> {
    return this.comptes.debloquer(id);
  }

  @Post('utilisateurs/:id/affectations')
  @Droit('F-53', 'E')
  affecter(
    @Param('id', Id()) id: string,
    @Body(corps(AffectationDemandeSchema)) a: AffectationDemande,
  ): Promise<Compte> {
    return this.comptes.affecter(id, a);
  }

  @Get('affectations-profils')
  @Droit('F-53', 'L')
  listerSignalees(): Promise<AffectationSignalee[]> {
    return this.comptes.listerSignalees();
  }

  // Motif du Doyen obligatoire pour un cumul incompatible (DA-64), facultatif pour un profil RE ou SJ.
  @Post('affectations-profils/:id/valider')
  @Droit('F-53', 'V')
  @HttpCode(200)
  validerAffectation(
    @Param('id', Id()) id: string,
    @Body(corps(ValidationAffectationSchema)) d: ValidationAffectation,
  ): Promise<Compte> {
    return this.comptes.validerAffectation(id, d.motif);
  }

  @Post('affectations-profils/:id/refuser')
  @Droit('F-53', 'V')
  @HttpCode(200)
  refuserAffectation(
    @Param('id', Id()) id: string,
    @Body(corps(RefusAffectationSchema)) d: RefusAffectation,
  ): Promise<Compte> {
    return this.comptes.refuserAffectation(id, d.motif);
  }

  @Delete('affectations-profils/:id')
  @Droit('F-53', 'E')
  @HttpCode(200)
  retirerAffectation(
    @Param('id', Id()) id: string,
    @Body(corps(ChangementStatutCompteSchema)) d: ChangementStatut,
  ): Promise<Compte> {
    return this.comptes.retirerAffectation(id, d.motif);
  }

  @Get('habilitations')
  @Droit('F-53', 'L')
  habilitations(): HabilitationsVue {
    return this.comptes.habilitationsVue();
  }
}
