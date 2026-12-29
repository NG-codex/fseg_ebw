// Inscriptions : inscription annuelle, reçus et situation financière (É-07), autorisations à composer (É-08) et
// moratoires (É-25). Contrat de l'interface § 2.5.
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Module,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import {
  AutorisationsRequeteSchema,
  CertificationSchema,
  DecisionMotiveeSchema,
  DecisionMotiveeVersionneeSchema,
  type DecisionMotiveeVersionnee,
  InscriptionCreationSchema,
  MoratoireCreationSchema,
  MoratoiresRequeteSchema,
  PaiementCreationSchema,
  PieceMoratoireModificationSchema,
  PieceMoratoireSaisieSchema,
  RetenuesRequeteSchema,
  ValidationSchema,
  type AnnulationEnAttente,
  type Autorisations,
  type AutorisationsRequete,
  type Certification,
  type InscriptionCreation,
  type Moratoire,
  type MoratoireCreation,
  type Paiement,
  type PaiementCreation,
  type RappelReinscription,
  type PieceMoratoire,
  type PieceMoratoireModification,
  type PieceMoratoireSaisie,
  type Retenue,
  type RetenuesRequete,
  type SituationFinanciere,
  type z,
} from '@fseg/contrats';
import { contexteCourant } from '../commun/contexte.js';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { ParametrageModule } from '../parametrage/parametrage.module.js';
import { AutorisationsService } from './autorisations.service.js';
import { InscriptionsService } from './inscriptions.service.js';
import { MoratoiresService } from './moratoires.service.js';
import { PaiementsService } from './paiements.service.js';
import { RetenuesService } from './retenues.service.js';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

@Controller()
export class InscriptionsController {
  constructor(
    private readonly autorisations: AutorisationsService,
    private readonly moratoires: MoratoiresService,
    private readonly inscriptions: InscriptionsService,
    private readonly paiements: PaiementsService,
    private readonly retenues: RetenuesService,
  ) {}

  @Post('inscriptions')
  @Droit('F-11', 'E')
  inscrire(@Body(corps(InscriptionCreationSchema)) d: InscriptionCreation): Promise<SituationFinanciere> {
    return this.inscriptions.creer(d);
  }

  // Rappel affiché dans la fenêtre d'inscription avant l'enregistrement (point 8.9-a).
  @Get('inscriptions/rappel/:etudiantId')
  @Droit('F-11', 'E')
  rappelReinscription(@Param('etudiantId', ParseUUIDPipe) etudiantId: string): Promise<RappelReinscription> {
    return this.inscriptions.rappel(etudiantId);
  }

  @Get('inscriptions/:id')
  @Droit('F-14', 'L')
  situation(@Param('id', ParseUUIDPipe) id: string): Promise<SituationFinanciere> {
    return this.inscriptions.situation(id);
  }

  @Post('inscriptions/:id/paiements')
  @Droit('F-12', 'E')
  enregistrerPaiement(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(PaiementCreationSchema)) d: PaiementCreation,
  ): Promise<SituationFinanciere> {
    return this.paiements.enregistrer(id, d);
  }

  @Post('paiements/:id/certifier')
  @Droit('F-12', 'E')
  @HttpCode(200)
  certifierPaiement(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(CertificationSchema)) d: Certification,
  ): Promise<Paiement> {
    return this.paiements.certifier(id, d);
  }

  // Demandes d'annulation de reçu en attente de décision (É-07, point 5.7-a).
  @Get('paiements/annulations')
  @Droit('F-13', 'V')
  annulationsEnAttente(): Promise<AnnulationEnAttente[]> {
    return this.inscriptions.annulationsEnAttente();
  }

  @Post('paiements/:id/annuler')
  @Droit('F-13', 'E')
  @HttpCode(200)
  annulerPaiement(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(DecisionMotiveeSchema)) d: { motif: string; version?: number },
  ): Promise<Paiement> {
    return this.paiements.annuler(id, d.motif, d.version);
  }

  @Post('paiements/:id/valider-annulation')
  @Droit('F-13', 'V')
  @HttpCode(200)
  validerAnnulationPaiement(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(ValidationSchema)) d: { version?: number },
  ): Promise<Paiement> {
    return this.paiements.validerAnnulation(id, d.version);
  }

  @Post('paiements/:id/refuser-annulation')
  @Droit('F-13', 'V')
  @HttpCode(200)
  refuserAnnulationPaiement(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(DecisionMotiveeSchema)) d: { motif: string; version?: number },
  ): Promise<Paiement> {
    return this.paiements.refuserAnnulation(id, d.motif, d.version);
  }

  @Get('autorisations/export.xlsx')
  @Droit('F-15', 'L')
  async exporterAutorisations(
    @Query(corps(AutorisationsRequeteSchema)) r: AutorisationsRequete,
    @Res() res: Response,
  ): Promise<void> {
    const contenu = await this.autorisations.exporter(r, contexteCourant()?.langue ?? 'FR');
    res.attachment(`autorisations-s${r.semestre}.xlsx`).type(XLSX).send(contenu);
  }

  @Get('autorisations')
  @Droit('F-15', 'L')
  listerAutorisations(@Query(corps(AutorisationsRequeteSchema)) r: AutorisationsRequete): Promise<Autorisations> {
    return this.autorisations.lister(r);
  }

  @Get('moratoires')
  @Droit('F-61', 'L')
  listerMoratoires(
    @Query(corps(MoratoiresRequeteSchema)) r: z.infer<typeof MoratoiresRequeteSchema>,
  ): Promise<Moratoire[]> {
    return this.moratoires.lister(r.annee, r.statut, r.etudiant);
  }

  @Post('inscriptions/:id/moratoires')
  @Droit('F-61', 'E')
  creerMoratoire(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(MoratoireCreationSchema)) d: MoratoireCreation,
  ): Promise<Moratoire> {
    return this.moratoires.creer(id, d);
  }

  // Validation par le responsable de la faculté, motif obligatoire (RG-61).
  @Post('moratoires/:id/valider')
  @Droit('F-61', 'V')
  @HttpCode(200)
  validerMoratoire(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(DecisionMotiveeVersionneeSchema)) d: DecisionMotiveeVersionnee,
  ): Promise<Moratoire> {
    return this.moratoires.valider(id, d.motif, d.version);
  }

  // Pièce jointe de la demande (É-25) : PDF ou image (10 Mo au plus), déposée par la scolarité, jamais supprimée.
  @Post('moratoires/:id/pieces-jointes')
  @Droit('F-61', 'E')
  @UseInterceptors(FileInterceptor('fichier', { limits: { fileSize: 10 * 1024 * 1024 } }))
  deposerPieceJointe(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() fichier: Express.Multer.File | undefined,
  ): Promise<Moratoire> {
    return this.moratoires.deposerPieceJointe(id, fichier);
  }

  // Consultation d'une pièce jointe (le Doyen avant sa décision, la scolarité) : affichée dans le navigateur.
  @Get('moratoires/:id/pieces-jointes/:pieceId')
  @Droit('F-61', 'L')
  async lirePieceJointe(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('pieceId', ParseUUIDPipe) pieceId: string,
    @Res() res: Response,
  ): Promise<void> {
    const p = await this.moratoires.lirePieceJointe(id, pieceId);
    res
      .type(p.typeMime)
      .setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(p.nomFichier)}`)
      .setHeader('X-Content-Type-Options', 'nosniff')
      .send(p.contenu);
  }

  // Pièces du dossier de moratoire (RG-61) : lues par qui crée ou décide, paramétrées par la scolarité (F-80).
  @Get('moratoires/pieces')
  @Droit('F-61', 'L')
  listerPieces(): Promise<PieceMoratoire[]> {
    return this.moratoires.pieces();
  }

  @Post('moratoires/pieces')
  @Droit('F-80', 'E')
  creerPiece(@Body(corps(PieceMoratoireSaisieSchema)) d: PieceMoratoireSaisie): Promise<PieceMoratoire> {
    return this.moratoires.creerPiece(d);
  }

  @Patch('moratoires/pieces/:id')
  @Droit('F-80', 'E')
  modifierPiece(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(PieceMoratoireModificationSchema)) d: PieceMoratoireModification,
  ): Promise<PieceMoratoire> {
    return this.moratoires.modifierPiece(id, d);
  }

  @Post('moratoires/:id/refuser')
  @Droit('F-61', 'V')
  @HttpCode(200)
  refuserMoratoire(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(DecisionMotiveeVersionneeSchema)) d: DecisionMotiveeVersionnee,
  ): Promise<Moratoire> {
    return this.moratoires.refuser(id, d.motif, d.version);
  }

  @Post('moratoires/:id/annuler')
  @Droit('F-61', 'V')
  @HttpCode(200)
  annulerMoratoire(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(DecisionMotiveeVersionneeSchema)) d: DecisionMotiveeVersionnee,
  ): Promise<Moratoire> {
    return this.moratoires.annuler(id, d.motif, d.version);
  }

  // Résultats retenus (RG-30, É-25, F-62) : suivis par la scolarité, les examens et le service juridique, levés à la
  // main par le responsable de la faculté, motif obligatoire (la levée au paiement est automatique, DA-37).
  @Get('retenues')
  @Droit('F-62', 'L')
  listerRetenues(@Query(corps(RetenuesRequeteSchema)) r: RetenuesRequete): Promise<Retenue[]> {
    return this.retenues.lister(r);
  }

  @Post('retenues/:id/lever')
  @Droit('F-62', 'V')
  @HttpCode(200)
  leverRetenue(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(DecisionMotiveeSchema)) d: z.infer<typeof DecisionMotiveeSchema>,
  ): Promise<Retenue> {
    return this.retenues.lever(id, d.motif);
  }
}

@Module({
  imports: [ParametrageModule],
  controllers: [InscriptionsController],
  providers: [AutorisationsService, MoratoiresService, InscriptionsService, PaiementsService, RetenuesService],
  exports: [AutorisationsService, InscriptionsService],
})
export class InscriptionsModule {}
