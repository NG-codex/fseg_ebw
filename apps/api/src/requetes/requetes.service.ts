// Requêtes des étudiants (É-16, F-37 à F-39, RG-15).
// - Enregistrement (F-37 E) : session PUBLIEE (table des états, TRAITER_REQUETE ; 409 ETAT_SESSION_INVALIDE),
//   inscription de l'année de la session, avant la date limite : `Session.dateLimiteRequetes` si elle est fixée,
//   sinon date de publication + `delaiRequetesJours` du jeu de règles en vigueur (invariant 7) ; sans l'une ni
//   l'autre, le délai n'est pas encore fixé et la requête est acceptée. Numéro REQ-AAAA-NNNN sous verrou consultatif.
// - Traitement (F-38 V) : « Fondée » (note proposée facultative) ou « Non fondée », motif obligatoire, version
//   vérifiée (409 VERSION_PERIMEE), journal dans la même transaction (invariant 2).
// - Une requête fondée n'écrit ni note ni résultat (invariant 6) : la nouvelle version de la note et le recalcul
//   (RG-15) relèvent d'une action de session à l'état PUBLIEE qui n'est pas encore branchée (journal, écarts).
import { Injectable } from '@nestjs/common';
import {
  RequeteSchema,
  type Requete as RequeteVue,
  type RequeteCreation,
  type RequetesFiltre,
  type RequeteTraitement,
} from '@fseg/contrats';
import { Prisma, type Session } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SessionsService } from '../sessions/sessions.service.js';

type Tx = Prisma.TransactionClient;

// Verrou consultatif de la numérotation REQ-AAAA-NNNN (cf. demandes de correction : …003).
const VERROU_NUMEROS = 7_202_612_004n;
const JOUR = 86_400_000;

const inclure = {
  inscription: { select: { etudiant: { select: { matricule: true, noms: true, prenoms: true } } } },
} as const;
type RequeteLue = Prisma.RequeteGetPayload<{ include: typeof inclure }>;

// Dates JJ/MM/AAAA dans les deux langues (conventions du guide).
const jjMmAaaa = (d: Date) =>
  `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
const dejaTraitee = () => new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.requete.dejaTraitee' });

@Injectable()
export class RequetesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionsService,
    private readonly annees: AnneesService,
  ) {}

  async enregistrer(d: RequeteCreation): Promise<RequeteVue> {
    const id = await this.prisma.client.$transaction(async (tx) => {
      const session = await this.sessions.ouvrir(tx, d.sessionId, 'TRAITER_REQUETE', { exclusif: false });
      const inscription = await tx.inscription.findUnique({
        where: { id: d.inscriptionId },
        select: { formation: { select: { anneeId: true } } },
      });
      if (!inscription) throw erreurs.introuvable({ objet: 'Inscription' });
      if (inscription.formation.anneeId !== session.anneeId)
        throw erreurs.regleMetier('erreurs.requete.autreAnnee', undefined, 'inscriptionId');
      const matiere = await tx.matiere.findUnique({ where: { id: d.matiereId }, select: { id: true } });
      if (!matiere) throw erreurs.introuvable({ objet: 'Matiere' });
      const limite = await this.dateLimite(tx, session);
      if (limite && Date.now() > limite.getTime())
        throw erreurs.regleMetier('erreurs.requete.horsDelai', { date: jjMmAaaa(limite) });
      const numero = await this.numero(tx);
      const r = await tx.requete.create({
        data: {
          numero,
          inscriptionId: d.inscriptionId,
          sessionId: d.sessionId,
          matiereId: d.matiereId,
          motif: d.motif,
          recueParId: this.auteur(),
        },
      });
      await this.audit.ecrire(tx, {
        action: 'REQUETE_ENREGISTREE',
        objet: 'Requete',
        objetId: r.id,
        nouvelleValeur: { numero, sessionId: d.sessionId, matiereId: d.matiereId, inscriptionId: d.inscriptionId },
        motif: d.motif,
      });
      return r.id;
    });
    return this.lire(id);
  }

  async lister(f: RequetesFiltre): Promise<RequeteVue[]> {
    const requetes = await this.prisma.client.requete.findMany({
      where: { sessionId: f.sessionId, matiereId: f.matiereId, inscriptionId: f.inscriptionId, statut: f.statut },
      include: inclure,
      orderBy: { recueLe: 'desc' },
    });
    return this.vues(requetes);
  }

  async consulter(id: string): Promise<RequeteVue> {
    return this.lire(id);
  }

  async traiter(id: string, t: RequeteTraitement): Promise<RequeteVue> {
    await this.prisma.client.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM requete WHERE id = ${id} FOR UPDATE`;
      const r = await tx.requete.findUnique({ where: { id } });
      if (!r) throw erreurs.introuvable({ objet: 'Requete' });
      await this.sessions.ouvrir(tx, r.sessionId, 'TRAITER_REQUETE', { exclusif: false });
      if (r.statut === 'FONDEE' || r.statut === 'NON_FONDEE') throw dejaTraitee();
      if (r.version !== t.version) throw erreurs.versionPerimee();
      const nouvelleNote = t.decision === 'FONDEE' && t.nouvelleNote ? new Prisma.Decimal(t.nouvelleNote) : null;
      const n = await tx.requete.updateMany({
        where: { id, version: t.version },
        data: {
          statut: t.decision,
          decisionMotif: t.motif,
          nouvelleNote,
          traiteeParId: this.auteur(),
          traiteeLe: new Date(),
          version: { increment: 1 },
        },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      await this.audit.ecrire(tx, {
        action: `REQUETE_${t.decision}`,
        objet: 'Requete',
        objetId: id,
        ancienneValeur: { statut: r.statut },
        nouvelleValeur: { numero: r.numero, statut: t.decision, nouvelleNote: nouvelleNote?.toFixed(2) ?? null },
        motif: t.motif,
      });
    });
    return this.lire(id);
  }

  // ── Interne

  private auteur(): string {
    return contexteCourant()!.utilisateurId!;
  }

  // Date limite des requêtes : celle de la session, sinon publication + délai du jeu de règles en vigueur.
  private async dateLimite(db: Tx, session: Session): Promise<Date | null> {
    if (session.dateLimiteRequetes) return session.dateLimiteRequetes;
    const publication = await db.historiqueEtatSession.findFirst({
      where: { sessionId: session.id, etat: 'PUBLIEE' },
      orderBy: { le: 'desc' },
      select: { le: true },
    });
    const jeu = await this.annees.jeuReglesEnVigueur(session.anneeId);
    if (!publication || !jeu) return null;
    return new Date(publication.le.getTime() + jeu.parametres.delaiRequetesJours * JOUR);
  }

  private async numero(tx: Tx): Promise<string> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU_NUMEROS})`;
    const prefixe = `REQ-${new Date().getUTCFullYear()}-`;
    const dernier = await tx.requete.findFirst({
      where: { numero: { startsWith: prefixe } },
      orderBy: { numero: 'desc' },
      select: { numero: true },
    });
    return `${prefixe}${String(Number(dernier?.numero?.slice(prefixe.length) ?? '0') + 1).padStart(4, '0')}`;
  }

  private async lire(id: string): Promise<RequeteVue> {
    const r = await this.prisma.client.requete.findUnique({ where: { id }, include: inclure });
    if (!r) throw erreurs.introuvable({ objet: 'Requete' });
    return (await this.vues([r]))[0]!;
  }

  private async vues(requetes: RequeteLue[]): Promise<RequeteVue[]> {
    const db = this.prisma.client;
    const matieres = new Map(
      (
        await db.matiere.findMany({
          where: { id: { in: [...new Set(requetes.map((r) => r.matiereId))] } },
          select: { id: true, code: true, intitule: true },
        })
      ).map((m) => [m.id, `${m.code} - ${m.intitule}`]),
    );
    const limites = new Map<string, Date | null>();
    for (const sessionId of new Set(requetes.map((r) => r.sessionId))) {
      const s = await db.session.findUnique({ where: { id: sessionId } });
      limites.set(sessionId, s ? await this.dateLimite(db, s) : null);
    }
    return requetes.map((r) =>
      RequeteSchema.parse({
        id: r.id,
        numero: r.numero,
        version: r.version,
        inscriptionId: r.inscriptionId,
        matricule: r.inscription.etudiant.matricule,
        nom: `${r.inscription.etudiant.noms} ${r.inscription.etudiant.prenoms}`,
        sessionId: r.sessionId,
        matiereId: r.matiereId,
        matiere: matieres.get(r.matiereId) ?? '',
        motif: r.motif,
        statut: r.statut,
        decisionMotif: r.decisionMotif,
        nouvelleNote: r.nouvelleNote?.toFixed(2) ?? null,
        recueLe: r.recueLe.toISOString(),
        recueParId: r.recueParId,
        traiteeLe: r.traiteeLe?.toISOString() ?? null,
        traiteeParId: r.traiteeParId,
        dateLimite: limites.get(r.sessionId)?.toISOString() ?? null,
      }),
    );
  }
}
