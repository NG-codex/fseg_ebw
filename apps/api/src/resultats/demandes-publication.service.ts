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
import { notifier } from '../notifications/notifier.js';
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

  // Demande déposée dans les états où la publication est permise : CALCULEE pour une session normale, DELIBEREE pour
  // le rattrapage (RG-10) ; une seule en attente.
  // Le droit de décision (F-40 V) en est notifié dans la même transaction (point 6.36-b).
  async demander(id: string, motif: string, version?: number): Promise<ApercuPublication> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.sessions.ouvrir(tx, id, 'DEMANDER_PUBLICATION', { exclusif: true, version });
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
      await notifier(tx, contexteCourant()!.utilisateurId!, [{ fonction: 'F-40', niveau: 'V' }], {
        type: 'PUBLICATION_DEMANDEE',
        cle: cleNotification('publicationDemandee', s.type),
        params: { semestre: s.semestre, motif },
        lien: `/sessions/${s.id}`,
      });
    });
    return this.apercu(id);
  }

  // Refus motivé par le responsable de la faculté : la demande est close REFUSEE, la session ne change pas d'état.
  // L'auteur de la demande en est notifié avec le motif (point 6.36-a).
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
      await notifier(tx, contexteCourant()!.utilisateurId!, [{ compte: demande.demandeParId }], {
        type: 'PUBLICATION_REFUSEE',
        cle: cleNotification('publicationRefusee', s.type),
        params: { semestre: s.semestre, motif },
        lien: `/sessions/${s.id}`,
      });
    });
    return this.apercu(id);
  }

  // Aucune écriture : nombre de retenues par motif que la publication créerait maintenant, demande en attente et
  // dernière demande refusée (date, auteur et motif du refus, point 6.36-a).
  async apercu(id: string): Promise<ApercuPublication> {
    const db = this.prisma.client;
    const s = await db.session.findUnique({ where: { id } });
    if (!s) throw erreurs.introuvable({ objet: 'Session' });
    const retenues = await db.$transaction((tx) => this.publication.retenuesACreer(tx, s.id, s.anneeId, s.semestre));
    const demande = await db.demandePublication.findFirst({ where: { sessionId: id, statut: 'EN_ATTENTE' } });
    const refus = await db.demandePublication.findFirst({
      where: { sessionId: id, statut: 'REFUSEE' },
      orderBy: { decisionLe: 'desc' },
    });
    return {
      retenues: {
        nonPaye: retenues.filter((r) => r.motif === 'NON_PAYE').length,
        moratoire: retenues.filter((r) => r.motif === 'MORATOIRE').length,
      },
      demande: demande ? await this.vue(demande) : null,
      dernierRefus: refus ? await this.vue(refus) : null,
    };
  }

  private async vue(d: DemandePublication): Promise<DemandeVue> {
    const ids = [d.demandeParId, ...(d.decisionParId ? [d.decisionParId] : [])];
    const noms = new Map(
      (await this.prisma.client.utilisateur.findMany({ where: { id: { in: ids } } })).map((u) => [
        u.id,
        `${u.nom} ${u.prenoms}`.trim(),
      ]),
    );
    return {
      id: d.id,
      sessionId: d.sessionId,
      statut: d.statut,
      motif: d.motif,
      demandeParId: d.demandeParId,
      demandeParNom: noms.get(d.demandeParId) ?? null,
      demandeLe: d.demandeLe.toISOString(),
      decisionParId: d.decisionParId,
      decisionParNom: d.decisionParId ? (noms.get(d.decisionParId) ?? null) : null,
      decisionLe: d.decisionLe?.toISOString() ?? null,
      motifDecision: d.motifDecision,
    };
  }
}

// Clé du message selon le type de session (« session normale du semestre 1 », « rattrapage du semestre 2 ») : les
// paramètres d'une notification ne se traduisent pas, le type passe donc par la clé.
function cleNotification(base: string, type: string): string {
  return `notifications.${base}${type === 'RATTRAPAGE' ? 'Rattrapage' : ''}`;
}
