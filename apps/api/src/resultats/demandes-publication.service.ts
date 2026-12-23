// Publication en deux étapes (W-07 étapes 6 et 7, DA-63, É-13) : le responsable des examens demande la publication
// avec un motif (F-40 E) ; le responsable de la faculté la valide en publiant (PublicationService, F-40 V) ou la
// refuse avec un motif (F-40 V). Une demande refusée ou validée est close, jamais supprimée ; journal dans la même
// transaction. L'aperçu compte les retenues que la publication créerait, par la fonction de la publication.
import { Injectable } from '@nestjs/common';
import type { ApercuPublication, DemandePublication as DemandeVue } from '@fseg/contrats';
import type { DemandePublication } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { PublicationService } from './publication.service.js';

@Injectable()
export class DemandesPublicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionsService,
    private readonly publication: PublicationService,
    private readonly habilitations: HabilitationsService,
  ) {}

  // Demande déposée dans les états où la publication est permise (CALCULEE, DELIBEREE) ; une seule en attente.
  async demander(id: string, motif: string, version?: number): Promise<ApercuPublication> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.sessions.ouvrir(tx, id, 'PUBLIER', { exclusif: true, version });
      const enAttente = await tx.demandePublication.findFirst({ where: { sessionId: s.id, statut: 'EN_ATTENTE' } });
      if (enAttente) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.publication.demandeEnAttente' });
      const d = await tx.demandePublication.create({
        data: { sessionId: s.id, motif, demandeParId: contexteCourant()!.utilisateurId! },
      });
      await this.audit.ecrire(tx, {
        action: 'PUBLICATION_DEMANDEE',
        objet: 'DemandePublication',
        objetId: d.id,
        nouvelleValeur: { sessionId: s.id, statut: 'EN_ATTENTE' },
        motif,
      });
    });
    return this.apercu(id);
  }

  // Refus motivé par le responsable de la faculté : la demande est close REFUSEE, la session ne change pas d'état.
  async refuser(id: string, motif: string): Promise<ApercuPublication> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.sessions.ouvrir(tx, id, 'PUBLIER', { exclusif: true });
      const demande = await tx.demandePublication.findFirst({ where: { sessionId: s.id, statut: 'EN_ATTENTE' } });
      if (!demande) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.publication.demandeAbsente' });
      this.habilitations.exigerAutreAuteur('F-40', [demande.demandeParId]);
      await tx.demandePublication.update({
        where: { id: demande.id },
        data: {
          statut: 'REFUSEE',
          decisionParId: contexteCourant()!.utilisateurId!,
          decisionLe: new Date(),
          motifDecision: motif,
        },
      });
      await this.audit.ecrire(tx, {
        action: 'PUBLICATION_REFUSEE',
        objet: 'DemandePublication',
        objetId: demande.id,
        ancienneValeur: { statut: 'EN_ATTENTE' },
        nouvelleValeur: { statut: 'REFUSEE', sessionId: s.id },
        motif,
      });
    });
    return this.apercu(id);
  }

  // Aucune écriture : nombre de retenues par motif que la publication créerait maintenant, et demande en attente.
  async apercu(id: string): Promise<ApercuPublication> {
    const db = this.prisma.client;
    const s = await db.session.findUnique({ where: { id } });
    if (!s) throw erreurs.introuvable({ objet: 'Session' });
    const retenues = await db.$transaction((tx) => this.publication.retenuesACreer(tx, s.id, s.anneeId, s.semestre));
    const demande = await db.demandePublication.findFirst({ where: { sessionId: id, statut: 'EN_ATTENTE' } });
    return {
      retenues: {
        nonPaye: retenues.filter((r) => r.motif === 'NON_PAYE').length,
        moratoire: retenues.filter((r) => r.motif === 'MORATOIRE').length,
      },
      demande: demande ? await this.vue(demande) : null,
    };
  }

  private async vue(d: DemandePublication): Promise<DemandeVue> {
    const u = await this.prisma.client.utilisateur.findUnique({ where: { id: d.demandeParId } });
    return {
      id: d.id,
      sessionId: d.sessionId,
      statut: d.statut,
      motif: d.motif,
      demandeParId: d.demandeParId,
      demandeParNom: u ? `${u.nom} ${u.prenoms}`.trim() : null,
      demandeLe: d.demandeLe.toISOString(),
      decisionParId: d.decisionParId,
      decisionLe: d.decisionLe?.toISOString() ?? null,
      motifDecision: d.motifDecision,
    };
  }
}
