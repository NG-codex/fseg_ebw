// Publication d'une session (RG-30, RG-29, RG-61, É-13) : dans la même transaction que le passage à l'état PUBLIEE
// et que le journal, une retenue est créée pour chaque inscription calculée dont les paiements VALIDES n'atteignent
// pas son seuil de publication. Circuit en deux étapes (W-07, DA-63) : le responsable des examens demande la
// publication (F-40 E, DemandesPublicationService), le responsable de la faculté la valide en publiant (F-40 V).
import { Injectable } from '@nestjs/common';
import type { Session as SessionVue } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { evaluerAutorisation } from '../inscriptions/autorisations.service.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SessionsService } from '../sessions/sessions.service.js';

type Tx = Prisma.TransactionClient;
export type RetenueACreer = { inscriptionId: string; motif: 'NON_PAYE' | 'MORATOIRE'; montantDu: number };

@Injectable()
export class PublicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionsService,
    private readonly annees: AnneesService,
    private readonly habilitations: HabilitationsService,
  ) {}

  // CALCULEE (session normale) ou DELIBEREE (rattrapage) → PUBLIEE ; hors état : 409 ETAT_SESSION_INVALIDE. Exige
  // une demande de publication en attente (409 ETAT_INVALIDE sinon), close VALIDEE dans la même transaction ; quatre
  // yeux si F-40 figure dans la liste quatre_yeux : le demandeur ne publie pas lui-même.
  async publier(id: string, motif: string, version?: number): Promise<SessionVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.sessions.ouvrir(tx, id, 'PUBLIER', { exclusif: true, version });
      const demande = await tx.demandePublication.findFirst({ where: { sessionId: s.id, statut: 'EN_ATTENTE' } });
      if (!demande) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.publication.demandeAbsente' });
      this.habilitations.exigerAutreAuteur('F-40', [demande.demandeParId]);
      await tx.demandePublication.update({
        where: { id: demande.id },
        data: {
          statut: 'VALIDEE',
          decisionParId: contexteCourant()!.utilisateurId!,
          decisionLe: new Date(),
          motifDecision: motif,
        },
      });
      await this.audit.ecrire(tx, {
        action: 'PUBLICATION_VALIDEE',
        objet: 'DemandePublication',
        objetId: demande.id,
        ancienneValeur: { statut: 'EN_ATTENTE' },
        nouvelleValeur: { statut: 'VALIDEE', sessionId: s.id },
        motif,
      });
      const retenues = await this.creerRetenues(tx, s.id, s.anneeId, s.semestre);
      await this.sessions.changerEtat(tx, s, 'PUBLIER', motif);
      await this.audit.ecrire(tx, {
        action: 'RETENUES_CREEES',
        objet: 'Session',
        objetId: s.id,
        nouvelleValeur: {
          nonPaye: retenues.filter((r) => r.motif === 'NON_PAYE').length,
          moratoire: retenues.filter((r) => r.motif === 'MORATOIRE').length,
        },
        motif,
      });
    });
    return this.sessions.lire(id);
  }

  // Inscriptions de la dernière exécution du calcul. Seuil de chacune : le montant à atteindre de la demande de
  // moratoire validée qui couvre la session (RG-61, motif MORATOIRE ; un moratoire ancien couvre les semestres
  // qu'il porte), sinon `retenue.seuilPublication` (DROITS_ANNUELS, seuil du semestre 2 : motif NON_PAYE). Même
  // seuil que la levée automatique au paiement (PaiementsService.regulariser).
  private async creerRetenues(tx: Tx, sessionId: string, anneeId: string, semestre: number): Promise<RetenueACreer[]> {
    const retenues = await this.retenuesACreer(tx, sessionId, anneeId, semestre);
    if (retenues.length)
      await tx.retenueResultats.createMany({
        data: retenues.map((r) => ({ ...r, sessionId })),
        skipDuplicates: true, // une retenue déjà posée (publication après réouverture) est conservée telle quelle
      });
    return retenues;
  }

  // Calcul des retenues sans rien écrire : servi tel quel par l'aperçu (GET /sessions/{id}/publication/apercu).
  async retenuesACreer(tx: Tx, sessionId: string, anneeId: string, semestre: number): Promise<RetenueACreer[]> {
    const execution = await tx.executionCalcul.findFirst({ where: { sessionId }, orderBy: { numero: 'desc' } });
    if (!execution) return [];
    const ids = (
      await tx.resultat.findMany({
        where: { executionId: execution.id },
        distinct: ['inscriptionId'],
        select: { inscriptionId: true },
      })
    ).map((r) => r.inscriptionId);
    const jeu = await this.annees.jeuReglesEnVigueur(anneeId);
    if (!jeu || !ids.length) return [];
    const inscriptions = await tx.inscription.findMany({
      where: { id: { in: ids } },
      include: { etudiant: true, paiements: true, moratoires: true },
    });
    const retenues: RetenueACreer[] = [];
    for (const i of inscriptions) {
      const s2 = evaluerAutorisation(i, i.etudiant.matricule, i.anneeLibelle, 2, jeu.parametres);
      const moratoire = i.moratoires.find(
        (m) =>
          m.valideParId !== null &&
          (m.statut === 'ACTIF' || m.statut === 'EXPIRE') &&
          (m.sessionId === sessionId || (m.sessionId === null && m.semestres.includes(semestre))),
      );
      const seuil = moratoire?.montantAAtteindre ?? s2.seuil;
      if (s2.totalDroits >= seuil) continue;
      retenues.push({
        inscriptionId: i.id,
        motif: moratoire ? 'MORATOIRE' : 'NON_PAYE',
        montantDu: seuil - s2.totalDroits,
      });
    }
    return retenues;
  }
}
