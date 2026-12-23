// Résultats retenus (RG-30, É-25 onglet « Résultats retenus », F-62) : la publication d'une session (DA-63) crée une
// retenue pour chaque inscription sous son seuil ; elle est levée automatiquement au paiement (DA-37) ou, à défaut,
// levée à la main par le responsable de la faculté (F-62 V), avec un motif. Une retenue n'est jamais supprimée : la
// levée renseigne `leveeLe`, `leveeParId` et `motifLevee`, dans la transaction de son journal (invariant 2). La levée
// ne se fait qu'une fois : une seconde levée (concurrente ou non) reçoit 409 ETAT_INVALIDE (DA-65).
import { Injectable } from '@nestjs/common';
import type { Retenue, RetenuesRequete } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const AVEC_DETAILS = {
  inscription: {
    include: { etudiant: true, formation: { include: { niveau: true, filiere: true, specialite: true } } },
  },
} satisfies Prisma.RetenueResultatsInclude;
type RetenueDetaillee = Prisma.RetenueResultatsGetPayload<{ include: typeof AVEC_DETAILS }>;

@Injectable()
export class RetenuesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
  ) {}

  // Retenues d'une session, sinon de l'année (année ouverte par défaut), actives ou levées.
  async lister(r: RetenuesRequete): Promise<Retenue[]> {
    const where: Prisma.RetenueResultatsWhereInput = {
      ...(r.session
        ? { sessionId: r.session }
        : { inscription: { formation: { anneeId: (await this.annees.anneeOuOuverte(r.annee)).id } } }),
      ...(r.statut === 'ACTIVE' ? { leveeLe: null } : {}),
      ...(r.statut === 'LEVEE' ? { leveeLe: { not: null } } : {}),
    };
    const lignes = await this.prisma.client.retenueResultats.findMany({
      where,
      include: AVEC_DETAILS,
      orderBy: [{ creeLe: 'desc' }, { id: 'asc' }],
    });
    return this.enForme(lignes);
  }

  // Levée manuelle motivée (F-62 V) : seulement une retenue active ; journalisée dans la même transaction.
  async lever(id: string, motif: string): Promise<Retenue> {
    const auteur = contexteCourant()!.utilisateurId!;
    await this.prisma.client.$transaction(async (tx) => {
      const avant = await tx.retenueResultats.findUnique({ where: { id } });
      if (!avant) throw erreurs.introuvable({ objet: 'RetenueResultats' });
      const maintenant = new Date();
      // Garde d'état dans la mise à jour elle-même : deux levées simultanées, une seule réussit.
      const { count } = await tx.retenueResultats.updateMany({
        where: { id, leveeLe: null },
        data: { leveeLe: maintenant, leveeParId: auteur, motifLevee: motif },
      });
      if (count === 0) throw erreurs.etatInvalide({ objet: 'RetenueResultats', statut: 'LEVEE' });
      await this.audit.ecrire(tx, {
        action: 'RETENUE_LEVEE',
        objet: 'RetenueResultats',
        objetId: id,
        motif,
        ancienneValeur: { leveeLe: null },
        nouvelleValeur: { leveeLe: maintenant.toISOString(), automatique: false, motifLevee: motif },
      });
    });
    const ligne = await this.prisma.client.retenueResultats.findUniqueOrThrow({ where: { id }, include: AVEC_DETAILS });
    return (await this.enForme([ligne]))[0]!;
  }

  // Forme de l'API : session (sans relation Prisma, lue à part) et nom de qui a levé à la main.
  private async enForme(lignes: RetenueDetaillee[]): Promise<Retenue[]> {
    const sessions = new Map(
      (
        await this.prisma.client.session.findMany({
          where: { id: { in: [...new Set(lignes.map((l) => l.sessionId))] } },
          select: { id: true, semestre: true, type: true },
        })
      ).map((s) => [s.id, s]),
    );
    const ids = [...new Set(lignes.map((l) => l.leveeParId).filter((x): x is string => x !== null))];
    const auteurs = new Map(
      (await this.prisma.client.utilisateur.findMany({ where: { id: { in: ids } } })).map((u) => [
        u.id,
        `${u.prenoms} ${u.nom}`.trim(),
      ]),
    );
    return lignes.map((l) => {
      const f = l.inscription.formation;
      const levee = l.leveeLe === null ? null : l.leveeParId === null ? 'AUTOMATIQUE' : 'MANUELLE';
      return {
        id: l.id,
        inscriptionId: l.inscriptionId,
        matricule: l.inscription.etudiant.matricule,
        noms: l.inscription.etudiant.noms,
        prenoms: l.inscription.etudiant.prenoms,
        formation: `${f.niveau.code} ${f.specialite?.code ?? f.filiere.code}`,
        session: sessions.get(l.sessionId) ?? null,
        motif: l.motif,
        montantDu: l.montantDu,
        creeLe: l.creeLe.toISOString(),
        statut: l.leveeLe === null ? 'ACTIVE' : 'LEVEE',
        leveeLe: l.leveeLe?.toISOString() ?? null,
        levee,
        leveePar: l.leveeParId ? (auteurs.get(l.leveeParId) ?? null) : null,
        motifLevee: l.motifLevee,
      };
    });
  }
}
