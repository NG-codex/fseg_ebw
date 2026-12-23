// Verrouillage et réouverture d'une session publiée (RG-26, § 5 des règles, É-13, DA-64). Dans la même transaction que
// le changement d'état, l'historique et le journal :
// - verrouillage (PUBLIEE → VERROUILLEE, F-36 V) : un `Acquis` (origine CALCUL) par matière ou UE validée de la
//   dernière exécution du calcul (`acquisACreer`, produit par le moteur) ; un acquis actif déjà créé pour le même
//   résultat n'est pas recréé (opération idempotente) ;
// - réouverture (VERROUILLEE → DELIBEREE, F-36 V) : les acquis CALCUL issus de la session sont annulés avec le motif
//   de la réouverture, jamais supprimés (invariant 12) ; le verrouillage suivant les recrée depuis le dernier calcul.
import { Injectable } from '@nestjs/common';
import type { Session as SessionVue } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SessionsService } from '../sessions/sessions.service.js';

type Tx = Prisma.TransactionClient;
// Forme sérialisée de `AcquisACreer` (packages/calcul) dans `ExecutionCalcul.acquisACreer` (décimaux en chaînes).
type AcquisSerialise = {
  inscriptionId: string;
  niveau: 'MATIERE' | 'UE';
  reference: string;
  code: string;
  noteFinale: string | null;
  noteTd: string | null;
  creditsAcquis: string;
};

@Injectable()
export class VerrouillageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionsService,
  ) {}

  async verrouiller(id: string, motif: string, version?: number): Promise<SessionVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.sessions.ouvrir(tx, id, 'VERROUILLER', { exclusif: true, version });
      const crees = await this.creerAcquis(tx, s.id);
      await this.sessions.changerEtat(tx, s, 'VERROUILLER', motif);
      await this.audit.ecrire(tx, {
        action: 'ACQUIS_CREES',
        objet: 'Session',
        objetId: s.id,
        nouvelleValeur: { acquis: crees },
        motif,
      });
    });
    return this.sessions.lire(id);
  }

  async rouvrir(id: string, motif: string, version?: number): Promise<SessionVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.sessions.ouvrir(tx, id, 'ROUVRIR', { exclusif: true, version });
      const annules = await tx.acquis.updateMany({
        where: { origine: 'CALCUL', annule: false, resultatId: { in: await this.resultatsDeLaSession(tx, s.id) } },
        data: { annule: true, motifAnnulation: motif },
      });
      await this.sessions.changerEtat(tx, s, 'ROUVRIR', motif);
      await this.audit.ecrire(tx, {
        action: 'ACQUIS_ANNULES',
        objet: 'Session',
        objetId: s.id,
        nouvelleValeur: { acquis: annules.count },
        motif,
      });
    });
    return this.sessions.lire(id);
  }

  private async resultatsDeLaSession(tx: Tx, sessionId: string): Promise<string[]> {
    return (await tx.resultat.findMany({ where: { sessionId }, select: { id: true } })).map((r) => r.id);
  }

  // Acquis de la dernière exécution ; le résultat d'origine (même inscription, niveau, matière ou UE) est relié.
  private async creerAcquis(tx: Tx, sessionId: string): Promise<number> {
    const execution = await tx.executionCalcul.findFirst({ where: { sessionId }, orderBy: { numero: 'desc' } });
    const aCreer = (execution?.acquisACreer ?? []) as unknown as AcquisSerialise[];
    if (!execution || !aCreer.length) return 0;
    const resultats = await tx.resultat.findMany({
      where: { executionId: execution.id, niveau: { in: ['MATIERE', 'UE'] } },
      select: { id: true, inscriptionId: true, niveau: true, referenceId: true },
    });
    const resultatDe = new Map(resultats.map((r) => [`${r.inscriptionId}|${r.niveau}|${r.referenceId}`, r.id]));
    const inscriptions = await tx.inscription.findMany({
      where: { id: { in: [...new Set(aCreer.map((a) => a.inscriptionId))] } },
      select: { id: true, etudiantId: true, anneeLibelle: true },
    });
    const inscription = new Map(inscriptions.map((i) => [i.id, i]));
    const existants = new Set(
      (
        await tx.acquis.findMany({
          where: { origine: 'CALCUL', annule: false, resultatId: { in: resultats.map((r) => r.id) } },
          select: { resultatId: true },
        })
      ).map((a) => a.resultatId),
    );
    const auteur = contexteCourant()!.utilisateurId!;
    const data: Prisma.AcquisCreateManyInput[] = [];
    for (const a of aCreer) {
      const i = inscription.get(a.inscriptionId);
      const resultatId = resultatDe.get(`${a.inscriptionId}|${a.niveau}|${a.reference}`) ?? null;
      if (!i || (resultatId && existants.has(resultatId))) continue;
      data.push({
        etudiantId: i.etudiantId,
        niveau: a.niveau,
        code: a.code,
        matiereId: a.niveau === 'MATIERE' ? a.reference : null,
        ueId: a.niveau === 'UE' ? a.reference : null,
        anneeLibelle: i.anneeLibelle,
        noteFinale: a.noteFinale,
        noteTd: a.noteTd,
        creditsAcquis: a.creditsAcquis,
        origine: 'CALCUL',
        resultatId,
        creeParId: auteur,
      });
    }
    if (data.length) await tx.acquis.createMany({ data });
    return data.length;
  }
}
