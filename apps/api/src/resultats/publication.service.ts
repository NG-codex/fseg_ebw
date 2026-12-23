// Publication d'une session et résultats retenus (RG-30, RG-61, É-13, É-25) : la publication crée, dans la même
// transaction que le changement d'état, une retenue pour chaque inscription calculée dont les paiements n'atteignent
// pas son seuil ; le responsable de la faculté lève une retenue à la main, avec un motif.
import { Injectable } from '@nestjs/common';
import type { RetenueVue, Session as SessionVue } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { evaluerAutorisation } from '../inscriptions/autorisations.service.js';
import { libelleFormation } from '../inscriptions/inscriptions.service.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SessionsService } from '../sessions/sessions.service.js';

type Tx = Prisma.TransactionClient;

@Injectable()
export class PublicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionsService,
    private readonly annees: AnneesService,
  ) {}

  private auteur(): string {
    return contexteCourant()!.utilisateurId!;
  }

  // CALCULEE (ou DELIBEREE) → PUBLIEE : retenues créées dans la transaction de la publication, journal compris.
  async publier(id: string, motif: string, version?: number): Promise<SessionVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.sessions.ouvrir(tx, id, 'PUBLIER', { exclusif: true, version });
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

  // Seuil propre à chaque inscription calculée de la dernière exécution : montant à atteindre de la demande de
  // moratoire validée qui couvre la session (motif MORATOIRE), sinon seuil de publication (motif NON_PAYE).
  private async creerRetenues(
    tx: Tx,
    sessionId: string,
    anneeId: string,
    semestre: number,
  ): Promise<{ inscriptionId: string; motif: 'NON_PAYE' | 'MORATOIRE'; montantDu: number }[]> {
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
    const retenues: { inscriptionId: string; motif: 'NON_PAYE' | 'MORATOIRE'; montantDu: number }[] = [];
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
    if (retenues.length)
      await tx.retenueResultats.createMany({
        data: retenues.map((r) => ({ ...r, sessionId })),
        skipDuplicates: true,
      });
    return retenues;
  }

  // Liste interne des résultats retenus d'une session (F-62 L), levées comprises.
  async retenues(sessionId: string): Promise<RetenueVue[]> {
    const lignes = await this.prisma.client.retenueResultats.findMany({
      where: { sessionId },
      include: {
        inscription: {
          include: { etudiant: true, formation: { include: { niveau: true, filiere: true, specialite: true } } },
        },
      },
    });
    const auteurs = new Map(
      (
        await this.prisma.client.utilisateur.findMany({
          where: { id: { in: lignes.map((l) => l.leveeParId).filter((x): x is string => x !== null) } },
          select: { id: true, nom: true, prenoms: true },
        })
      ).map((u) => [u.id, `${u.prenoms} ${u.nom}`.trim()]),
    );
    return lignes
      .map((r) => ({
        id: r.id,
        inscriptionId: r.inscriptionId,
        matricule: r.inscription.etudiant.matricule,
        noms: r.inscription.etudiant.noms,
        prenoms: r.inscription.etudiant.prenoms,
        formation: libelleFormation(r.inscription.formation),
        motif: r.motif,
        montantDu: r.montantDu,
        creeLe: r.creeLe.toISOString(),
        leveeLe: r.leveeLe?.toISOString() ?? null,
        leveePar: r.leveeParId ? (auteurs.get(r.leveeParId) ?? null) : null,
        motifLevee: r.motifLevee,
      }))
      .sort((a, b) => a.matricule.localeCompare(b.matricule));
  }

  // Levée manuelle par le responsable de la faculté (F-62 V), motif obligatoire ; une retenue levée ne revient pas.
  async lever(id: string, motif: string): Promise<RetenueVue> {
    const sessionId = await this.prisma.client.$transaction(async (tx) => {
      const r = await tx.retenueResultats.findUnique({ where: { id } });
      if (!r) throw erreurs.introuvable({ objet: 'RetenueResultats' });
      const maintenant = new Date();
      const n = await tx.retenueResultats.updateMany({
        where: { id, leveeLe: null },
        data: { leveeLe: maintenant, leveeParId: this.auteur(), motifLevee: motif },
      });
      if (n.count === 0) throw erreurs.etatInvalide({ statut: 'LEVEE' });
      await this.audit.ecrire(tx, {
        action: 'RETENUE_LEVEE',
        objet: 'RetenueResultats',
        objetId: id,
        ancienneValeur: { leveeLe: null },
        nouvelleValeur: { leveeLe: maintenant.toISOString(), automatique: false },
        motif,
      });
      return r.sessionId;
    });
    return (await this.retenues(sessionId)).find((r) => r.id === id)!;
  }
}
