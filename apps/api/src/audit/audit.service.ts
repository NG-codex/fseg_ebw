// Service du journal d'audit (invariant 2, F-54, DA-20) : seul chemin d'écriture dans journal_audit. Il écrit
// DANS la transaction de l'opération journalisée (`tx`) : si l'audit échoue, l'opération échoue, et inversement.
// L'écriture est sérialisée par un verrou consultatif PostgreSQL, pris jusqu'à la fin de la transaction, pour que
// deux opérations simultanées ne chaînent jamais sur la même ligne précédente.
import { Global, Injectable, Module } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { contexteCourant } from '../commun/contexte.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  calculerEmpreinte,
  EMPREINTE_INITIALE,
  type LigneChainee,
  type RuptureChaine,
  verifierLignes,
} from './chaine.js';

// Clé du verrou consultatif réservé au journal (valeur arbitraire, propre à l'application).
const VERROU_JOURNAL = 7_202_612_001n;
const LOT_VERIFICATION = 1000;

export interface EntreeAudit {
  action: string; // ex. CONNEXION_REUSSIE, NOTE_EXAMEN_CORRIGEE, SESSION_PUBLIEE
  objet: string; // nom de l'entité : Utilisateur, Paiement, Session…
  objetId: string;
  ancienneValeur?: unknown;
  nouvelleValeur?: unknown;
  motif?: string | null;
  utilisateurId?: string | null; // par défaut : l'utilisateur de la requête en cours
}

export interface ResultatVerification {
  valide: boolean;
  lignesVerifiees: number;
  derniereEmpreinte: string;
  rupture: RuptureChaine | null;
}

type Tx = Prisma.TransactionClient;

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async ecrire(tx: Tx, e: EntreeAudit): Promise<void> {
    const contexte = contexteCourant();
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU_JOURNAL})`;
    const [derniere] = await tx.$queryRaw<{ empreinte: string }[]>`
      SELECT empreinte FROM journal_audit ORDER BY id DESC LIMIT 1`;
    const [{ id } = { id: 0n }] = await tx.$queryRaw<{ id: bigint }[]>`
      SELECT nextval(pg_get_serial_sequence('journal_audit', 'id')) AS id`;
    const ligne: Omit<LigneChainee, 'empreinte'> = {
      id,
      date: new Date(),
      utilisateurId: e.utilisateurId !== undefined ? e.utilisateurId : (contexte?.utilisateurId ?? null),
      action: e.action,
      objet: e.objet,
      objetId: e.objetId,
      ancienneValeur: e.ancienneValeur ?? null,
      nouvelleValeur: e.nouvelleValeur ?? null,
      motif: e.motif ?? null,
      empreintePrecedente: derniere?.empreinte ?? EMPREINTE_INITIALE,
    };
    await tx.journalAudit.create({
      data: {
        ...ligne,
        ancienneValeur: (ligne.ancienneValeur ?? undefined) as Prisma.InputJsonValue | undefined,
        nouvelleValeur: (ligne.nouvelleValeur ?? undefined) as Prisma.InputJsonValue | undefined,
        adresseIp: contexte?.ip ?? null,
        empreinte: calculerEmpreinte(ligne),
      },
    });
  }

  // Auteurs (comptes) des actions journalisées sur un ou plusieurs objets : sert la règle des quatre yeux quand
  // l'objet ne garde pas lui-même l'identité de celui qui l'a créé, modifié ou soumis.
  async auteurs(
    tx: Tx,
    objet: string,
    objetIds: string | readonly string[],
    actions: readonly string[],
  ): Promise<string[]> {
    const ids = typeof objetIds === 'string' ? [objetIds] : [...objetIds];
    if (!ids.length || !actions.length) return [];
    const lignes = await tx.journalAudit.findMany({
      where: { objet, objetId: { in: ids }, action: { in: [...actions] }, utilisateurId: { not: null } },
      select: { utilisateurId: true },
      distinct: ['utilisateurId'],
    });
    return lignes.map((l) => l.utilisateurId!);
  }

  // Raccourci : écrit une ligne dans une transaction à elle seule (opération sans autre écriture). Attente et durée
  // élargies : sous charge, le verrou du journal fait attendre la transaction au-delà des 2 s par défaut de Prisma.
  async ecrireSeul(e: EntreeAudit): Promise<void> {
    await this.prisma.client.$transaction((tx) => this.ecrire(tx, e), { maxWait: 10_000, timeout: 15_000 });
  }

  // Recalcule toute la chaîne, par lots (F-55 « Vérifier la chaîne », vérification nocturne).
  async verifierChaine(): Promise<ResultatVerification> {
    let precedente = EMPREINTE_INITIALE;
    let apresId = 0n;
    let total = 0;
    for (;;) {
      const lot = await this.prisma.client.journalAudit.findMany({
        where: { id: { gt: apresId } },
        orderBy: { id: 'asc' },
        take: LOT_VERIFICATION,
      });
      if (!lot.length) return { valide: true, lignesVerifiees: total, derniereEmpreinte: precedente, rupture: null };
      const rupture = verifierLignes(lot, precedente);
      if (rupture) return { valide: false, lignesVerifiees: total, derniereEmpreinte: precedente, rupture };
      total += lot.length;
      precedente = lot.at(-1)!.empreinte;
      apresId = lot.at(-1)!.id;
    }
  }
}

@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
