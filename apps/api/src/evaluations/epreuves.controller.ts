// Épreuves d'une session, en-têtes et notes par anonymat, cohérence des effectifs (É-10, É-11, É-12 ; RG-58 ;
// contrat de l'interface § 2.6).
// Les droits sont ceux de la table des états (sessions.etats.ts), vérifiée par un test.
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import {
  CopiesRequeteSchema,
  EnTeteSaisieSchema,
  InscritsRequeteSchema,
  IntervalleSchema,
  LeveeAnonymatSchema,
  PointageAssociationsSchema,
  PointageNotesSchema,
  PresentsSaisieSchema,
  RenvoiOperateurSchema,
  TerminerSaisieSchema,
  type CoherenceEpreuve,
  type CopieDetaillee,
  type CopieMasquee,
  type EnTeteSaisi,
  type EnTeteSaisie,
  type Epreuve,
  type EtudiantSansEnTete,
  type InscritEpreuve,
  type Intervalle,
  type LeveeAnonymatResultat,
  type PresentsSaisie,
  type VueNotes,
  type z,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { CoherenceService } from './coherence.service.js';
import { EvaluationsService } from './evaluations.service.js';

@Controller()
export class EpreuvesController {
  constructor(
    private readonly evaluations: EvaluationsService,
    private readonly sessions: SessionsService,
    private readonly coherence: CoherenceService,
  ) {}

  @Get('sessions/:id/epreuves')
  @Droit('F-28', 'L')
  lister(@Param('id', ParseUUIDPipe) id: string): Promise<Epreuve[]> {
    return this.evaluations.listerEpreuves(id);
  }

  @Get('epreuves/:id')
  @Droit('F-28', 'L')
  lire(@Param('id', ParseUUIDPipe) id: string): Promise<Epreuve> {
    return this.evaluations.lireEpreuve(id);
  }

  // Cohérence des effectifs (RG-58) : inscrits, solvables, présents, copies, en-têtes ; quatre contrôles et la suite
  // à donner aux copies sans étudiant. Des nombres et des codes seulement (schéma strict CoherenceEpreuveSchema).
  @Get('sessions/:id/coherence')
  @Droit('F-28', 'L')
  coherenceSession(@Param('id', ParseUUIDPipe) id: string): Promise<CoherenceEpreuve[]> {
    return this.coherence.deSession(id);
  }

  @Get('epreuves/:id/coherence')
  @Droit('F-28', 'L')
  coherenceEpreuve(@Param('id', ParseUUIDPipe) id: string): Promise<CoherenceEpreuve> {
    return this.coherence.deEpreuve(id);
  }

  // Inscrits attendus sans en-tête rattaché (RG-58) : identités pour le rattachement, aucun numéro d'anonymat.
  @Get('epreuves/:id/sans-en-tete')
  @Droit('F-20', 'L')
  sansEnTete(@Param('id', ParseUUIDPipe) id: string): Promise<EtudiantSansEnTete[]> {
    return this.coherence.sansEnTete(id);
  }

  @Put('epreuves/:id/intervalle')
  @Droit('F-20', 'E')
  fixerIntervalle(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(IntervalleSchema)) d: Intervalle,
  ): Promise<Epreuve> {
    return this.evaluations.fixerIntervalle(id, d);
  }

  // Vue complète (correspondance) pour le droit F-20 V ; numéros seuls pour l'opérateur des en-têtes.
  @Get('epreuves/:id/copies')
  @Droit('F-20', 'L')
  copies(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(corps(CopiesRequeteSchema)) r: z.infer<typeof CopiesRequeteSchema>,
  ): Promise<CopieDetaillee[] | CopieMasquee[]> {
    return this.evaluations.copies(id, r.numero);
  }

  @Post('epreuves/:id/copies')
  @Droit('F-20', 'E')
  saisirEnTete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(EnTeteSaisieSchema)) d: EnTeteSaisie,
  ): Promise<EnTeteSaisi> {
    return this.evaluations.saisirEnTete(id, d);
  }

  @Get('epreuves/:id/inscrits')
  @Droit('F-20', 'E')
  inscrits(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(corps(InscritsRequeteSchema)) r: z.infer<typeof InscritsRequeteSchema>,
  ): Promise<InscritEpreuve[]> {
    return this.evaluations.inscrits(id, r.matricule);
  }

  // Nombre de présents relevé sur la feuille d'émargement (RG-56) : comparé aux copies à la fin de saisie.
  @Put('epreuves/:id/presents')
  @Droit('F-20', 'E')
  saisirPresents(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(PresentsSaisieSchema)) d: PresentsSaisie,
  ): Promise<Epreuve> {
    return this.evaluations.saisirPresents(id, d);
  }

  @Post('epreuves/:id/terminer-en-tetes')
  @Droit('F-20', 'E')
  @HttpCode(200)
  terminerEnTetes(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(TerminerSaisieSchema)) d: z.infer<typeof TerminerSaisieSchema>,
  ): Promise<Epreuve> {
    return this.evaluations.terminerEnTetes(id, d.version);
  }

  // Grille d'É-11 : aucune identité (schéma strict VueNotesSchema).
  @Get('epreuves/:id/notes')
  @Droit('F-23', 'L')
  notes(@Param('id', ParseUUIDPipe) id: string): Promise<VueNotes> {
    return this.evaluations.notes(id);
  }

  @Post('epreuves/:id/terminer-notes')
  @Droit('F-23', 'E')
  @HttpCode(200)
  terminerNotes(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(TerminerSaisieSchema)) d: z.infer<typeof TerminerSaisieSchema>,
  ): Promise<Epreuve> {
    return this.evaluations.terminerNotes(id, d.version);
  }

  @Post('epreuves/:id/pointage-associations')
  @Droit('F-25', 'E')
  @HttpCode(200)
  pointerAssociations(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(PointageAssociationsSchema)) d: z.infer<typeof PointageAssociationsSchema>,
  ): Promise<Epreuve> {
    return this.evaluations.pointerAssociations(id, d.reference, d.version);
  }

  @Post('epreuves/:id/pointage-notes')
  @Droit('F-25', 'V')
  @HttpCode(200)
  pointerNotes(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(PointageNotesSchema)) d: z.infer<typeof PointageNotesSchema>,
  ): Promise<Epreuve> {
    return this.evaluations.pointerNotes(id, d.referenceFicheReport, d.version);
  }

  // Renvoi en saisie de l'opérateur concerné (RG-60) : en-têtes ou notes, avec motif.
  @Post('epreuves/:id/renvoyer-saisie')
  @Droit('F-25', 'V')
  @HttpCode(200)
  renvoyerOperateur(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(RenvoiOperateurSchema)) d: z.infer<typeof RenvoiOperateurSchema>,
  ): Promise<Epreuve> {
    return this.evaluations.renvoyerOperateur(id, d.cible, d.motif, d.version);
  }

  // Levée d'anonymat d'une seule épreuve (matière) : version de l'épreuve, confirmation « LEVER », motif.
  @Post('epreuves/:id/lever-anonymat')
  @Droit('F-26', 'E')
  @HttpCode(200)
  leverAnonymat(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(LeveeAnonymatSchema)) d: z.infer<typeof LeveeAnonymatSchema>,
  ): Promise<LeveeAnonymatResultat> {
    return this.sessions.leverAnonymatEpreuve(id, d.motif, d.version);
  }
}
