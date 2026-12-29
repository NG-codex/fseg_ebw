// Réouverture d'une session verrouillée en deux étapes (RG-14, quatre yeux, É-13), sur le modèle de la publication
// (DA-63) : le responsable des examens demande la réouverture avec un motif (F-78 E) ; le responsable de la faculté la
// valide en rouvrant (VerrouillageService.rouvrir, F-78 V) ou la refuse avec un motif (F-78 V), jamais sur sa propre
// demande. Demande et réouverture sont refusées dans une année clôturée (lecture seule) ; le refus reste possible,
// pour clore une demande restée en attente. Une demande close n'est jamais supprimée ; journal et notifications dans
// la même transaction.
import { Injectable } from '@nestjs/common';
import type { ApercuReouverture, DemandeReouverture as DemandeVue } from '@fseg/contrats';
import type { DemandeReouverture, Prisma, Session } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { notifier } from '../notifications/notifier.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { etatArrivee } from '../sessions/sessions.etats.js';
import { SessionsService } from '../sessions/sessions.service.js';

type Tx = Prisma.TransactionClient;

// Destinataires de la demande : le droit qui rouvre (F-78 V, responsable de la faculté).
const DROIT_REOUVERTURE = { fonction: 'F-78', niveau: 'V' } as const;

@Injectable()
export class DemandesReouvertureService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionsService,
    private readonly habilitations: HabilitationsService,
  ) {}

  // Demande déposée sur une session verrouillée d'une année ouverte ; une seule en attente par session.
  async demander(id: string, motif: string, version?: number): Promise<ApercuReouverture> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.sessions.ouvrir(tx, id, 'DEMANDER_REOUVERTURE', { exclusif: true, version });
      await exigerAnneeOuverte(tx, s);
      if (await this.enAttente(tx, s.id))
        throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.reouverture.demandeEnAttente' });
      const d = await tx.demandeReouverture.create({
        data: { sessionId: s.id, motif, demandeParId: auteur() },
      });
      await this.audit.ecrire(tx, {
        action: 'REOUVERTURE_DEMANDEE',
        objet: 'DemandeReouverture',
        objetId: d.id,
        nouvelleValeur: { sessionId: s.id, statut: 'EN_ATTENTE' },
        motif,
      });
      await notifier(tx, auteur(), [DROIT_REOUVERTURE], {
        type: 'REOUVERTURE_DEMANDEE',
        cle: 'notifications.reouvertureDemandee',
        params: await parametres(tx, s, motif),
        lien: `/sessions/${s.id}`,
      });
    });
    return this.apercu(id);
  }

  // Refus motivé : la demande est close REFUSEE, la session reste verrouillée ; le demandeur est notifié.
  async refuser(id: string, motif: string): Promise<ApercuReouverture> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.sessions.ouvrir(tx, id, 'ROUVRIR', { exclusif: true });
      const demande = await this.enAttente(tx, s.id);
      if (!demande) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.reouverture.demandeAbsente' });
      this.habilitations.exigerAutreAuteur('F-78', [demande.demandeParId]);
      await tx.demandeReouverture.update({
        where: { id: demande.id },
        data: { statut: 'REFUSEE', decisionParId: auteur(), decisionLe: new Date(), motifDecision: motif },
      });
      await this.audit.ecrire(tx, {
        action: 'REOUVERTURE_REFUSEE',
        objet: 'DemandeReouverture',
        objetId: demande.id,
        ancienneValeur: { statut: 'EN_ATTENTE' },
        nouvelleValeur: { statut: 'REFUSEE', sessionId: s.id },
        motif,
      });
      await notifier(tx, auteur(), [{ compte: demande.demandeParId }], {
        type: 'REOUVERTURE_REFUSEE',
        cle: 'notifications.reouvertureRefusee',
        params: await parametres(tx, s, motif),
        lien: `/sessions/${s.id}`,
      });
    });
    return this.apercu(id);
  }

  // Validation par la réouverture (appelée par VerrouillageService.rouvrir, dans sa transaction) : exige une demande
  // en attente d'un autre auteur, la close VALIDEE et notifie le demandeur.
  async valider(tx: Tx, s: Session, motif: string): Promise<void> {
    const demande = await this.enAttente(tx, s.id);
    if (!demande) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.reouverture.demandeAbsente' });
    this.habilitations.exigerAutreAuteur('F-78', [demande.demandeParId]);
    await tx.demandeReouverture.update({
      where: { id: demande.id },
      data: { statut: 'VALIDEE', decisionParId: auteur(), decisionLe: new Date(), motifDecision: motif },
    });
    await this.audit.ecrire(tx, {
      action: 'REOUVERTURE_VALIDEE',
      objet: 'DemandeReouverture',
      objetId: demande.id,
      ancienneValeur: { statut: 'EN_ATTENTE' },
      nouvelleValeur: { statut: 'VALIDEE', sessionId: s.id },
      motif,
    });
    await notifier(tx, auteur(), [{ compte: demande.demandeParId }], {
      type: 'REOUVERTURE_VALIDEE',
      cle: 'notifications.reouvertureValidee',
      params: await parametres(tx, s, motif),
      lien: `/sessions/${s.id}`,
    });
  }

  // Aucune écriture : demande en attente, acquis que la réouverture annulerait, état d'arrivée et année clôturée.
  async apercu(id: string): Promise<ApercuReouverture> {
    const db = this.prisma.client;
    const s = await db.session.findUnique({ where: { id }, include: { annee: true } });
    if (!s) throw erreurs.introuvable({ objet: 'Session' });
    const resultats = (await db.resultat.findMany({ where: { sessionId: id }, select: { id: true } })).map((r) => r.id);
    const [demande, acquis] = await Promise.all([
      db.demandeReouverture.findFirst({ where: { sessionId: id, statut: 'EN_ATTENTE' } }),
      db.acquis.count({ where: { origine: 'CALCUL', annule: false, resultatId: { in: resultats } } }),
    ]);
    return {
      demande: demande ? await this.vue(demande) : null,
      acquis,
      vers: etatArrivee('ROUVRIR', await this.sessions.cycle(s))!,
      anneeCloturee: s.annee.statut === 'CLOTUREE',
    };
  }

  private enAttente(tx: Tx, sessionId: string): Promise<DemandeReouverture | null> {
    return tx.demandeReouverture.findFirst({ where: { sessionId, statut: 'EN_ATTENTE' } });
  }

  private async vue(d: DemandeReouverture): Promise<DemandeVue> {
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

const auteur = (): string => contexteCourant()!.utilisateurId!;

// Une année clôturée est en lecture seule (8.5-a) : aucune de ses sessions ne se rouvre ; 422 avec un message clair.
export async function exigerAnneeOuverte(tx: Tx, s: Pick<Session, 'anneeId'>): Promise<void> {
  const annee = await tx.anneeAcademique.findUniqueOrThrow({ where: { id: s.anneeId } });
  if (annee.statut === 'CLOTUREE')
    throw erreurs.regleMetier('erreurs.reouverture.anneeCloturee', { annee: annee.libelle });
}

// Paramètres des notifications : la session (année, semestre) et le motif saisi, jamais une identité d'étudiant.
async function parametres(tx: Tx, s: Session, motif: string): Promise<Record<string, string | number>> {
  const annee = await tx.anneeAcademique.findUniqueOrThrow({ where: { id: s.anneeId }, select: { libelle: true } });
  return { annee: annee.libelle, semestre: s.semestre, motif };
}
