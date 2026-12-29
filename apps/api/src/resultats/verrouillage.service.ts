// Verrouillage et réouverture d'une session publiée (RG-26, § 5 des règles, É-13, DA-67). Dans la même transaction que
// le changement d'état, l'historique et le journal :
// - verrouillage (PUBLIEE → VERROUILLEE, F-36 V) : un `Acquis` (origine CALCUL) par matière ou UE validée de la
//   dernière exécution du calcul (`acquisACreer`, produit par le moteur) ; un acquis actif déjà créé pour le même
//   résultat n'est pas recréé (opération idempotente) ; refusé (422) tant qu'une requête de la session reste à
//   traiter ou que la date limite des requêtes n'est pas passée (W-08, requetes.regles.ts) ;
// - réouverture (VERROUILLEE → DELIBEREE pour le rattrapage, → CALCULEE pour la session normale, RG-10, RG-14) :
//   demandée par le responsable des examens (F-78 E, DemandesReouvertureService), faite par le responsable de la
//   faculté (F-78 V), refusée dans une année clôturée ; les acquis CALCUL issus de la session sont annulés avec le
//   motif de la réouverture, jamais supprimés (invariant 12) ; le verrouillage suivant les recrée depuis le dernier
//   calcul.
import { Injectable } from '@nestjs/common';
import type { Session as SessionVue } from '@fseg/contrats';
import type { Prisma, Session } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { dateLimiteRequetes, jjMmAaaa, STATUTS_A_TRAITER } from '../requetes/requetes.regles.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { DemandesReouvertureService, exigerAnneeOuverte } from './demandes-reouverture.service.js';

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
    private readonly annees: AnneesService,
    private readonly demandes: DemandesReouvertureService,
  ) {}

  async verrouiller(id: string, motif: string, version?: number): Promise<SessionVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.sessions.ouvrir(tx, id, 'VERROUILLER', { exclusif: true, version });
      await this.verifierRequetes(tx, s);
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

  // Validation d'une demande de réouverture en attente (F-78 V, jamais par le demandeur) : la session revient au
  // dernier état de son cycle avant la publication (DELIBEREE pour le rattrapage, CALCULEE pour la session normale).
  async rouvrir(id: string, motif: string, version?: number): Promise<SessionVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.sessions.ouvrir(tx, id, 'ROUVRIR', { exclusif: true, version });
      await exigerAnneeOuverte(tx, s);
      await this.demandes.valider(tx, s, motif);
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

  // W-08 : les requêtes sont closes avant le verrouillage (sous le verrou exclusif de la session, qui exclut un
  // traitement simultané). Sans date limite calculable (ni date de la session, ni publication), seul le reste à
  // traiter est contrôlé.
  private async verifierRequetes(tx: Tx, s: Session): Promise<void> {
    const n = await tx.requete.count({ where: { sessionId: s.id, statut: { in: STATUTS_A_TRAITER } } });
    if (n > 0) throw erreurs.regleMetier('erreurs.session.requetesATraiter', { n });
    const limite = await dateLimiteRequetes(tx, this.annees, s);
    if (limite && Date.now() <= limite.getTime())
      throw erreurs.regleMetier('erreurs.session.delaiRequetes', { date: jjMmAaaa(limite) });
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
    // La session normale et le rattrapage d'un semestre portent les mêmes matières validées : un seul acquis actif
    // par étudiant, année, matière ou UE, quel que soit l'ordre des verrouillages.
    const cle = (a: { etudiantId: string; anneeLibelle: string; niveau: string; code: string }) =>
      `${a.etudiantId}|${a.anneeLibelle}|${a.niveau}|${a.code}`;
    const existants = new Set(
      (
        await tx.acquis.findMany({
          where: { origine: 'CALCUL', annule: false, etudiantId: { in: inscriptions.map((i) => i.etudiantId) } },
          select: { etudiantId: true, anneeLibelle: true, niveau: true, code: true },
        })
      ).map(cle),
    );
    const auteur = contexteCourant()!.utilisateurId!;
    const data: Prisma.AcquisCreateManyInput[] = [];
    for (const a of aCreer) {
      const i = inscription.get(a.inscriptionId);
      if (!i || existants.has(cle({ ...i, niveau: a.niveau, code: a.code }))) continue;
      const resultatId = resultatDe.get(`${a.inscriptionId}|${a.niveau}|${a.reference}`) ?? null;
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
