// Sessions d'examen (I2-02, É-13) et actions de contrôle de la session (I2-06, É-12) : création avec ses
// épreuves (une par code de matière, depuis les programmes, RG-19), lecture avec la frise des états, contrôle
// des épreuves, renvoi en saisie, levée d'anonymat (RG-07, RG-31). Chaque écriture prend le verrou consultatif
// de la session, relit l'état dans la transaction et le vérifie par la table unique des états (sessions.etats.ts) ;
// le journal est écrit dans la même transaction (invariant 2).
import { Injectable } from '@nestjs/common';
import type { LeveeAnonymatResultat, Session as SessionVue, SessionCreation } from '@fseg/contrats';
import { Prisma, type EtatSession, type Session } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { alertesEpreuve, aSaisiDesNotes, completude } from '../evaluations/copies.regles.js';

// Copie lue pour les alertes à la levée : rattachement et note courante (RG-60).
const COPIE_ALERTES = {
  rattachement: true,
  notes: { orderBy: { version: 'desc' as const }, take: 1, select: { presence: true } },
} as const;
import { lignesComposant } from '../parcours/programme.regles.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { type Levable, notifierLevee } from '../notifications/notifier.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  type ActionSession,
  actionsPermises,
  type CycleSession,
  dependDuCycle,
  etatArrivee,
  ORDRE_ETATS,
  verifierEtat,
} from './sessions.etats.js';

type Tx = Prisma.TransactionClient;

const ACTIONS_REOUVERTURE: readonly ActionSession[] = ['DEMANDER_REOUVERTURE', 'ROUVRIR'];

// Espace des verrous consultatifs des sessions (le second entier est l'empreinte de l'identifiant de la session).
const VERROU_SESSIONS = 72_026;

const AVEC_HISTORIQUE = {
  annee: true,
  historique: { orderBy: { le: 'asc' as const } },
} satisfies Prisma.SessionInclude;
type SessionHistorisee = Prisma.SessionGetPayload<{ include: typeof AVEC_HISTORIQUE }>;

export interface OptionsOuverture {
  exclusif: boolean; // transition d'état : verrou exclusif ; saisie : verrou partagé (saisies simultanées permises)
  version?: number;
}

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
    private readonly habilitations: HabilitationsService,
  ) {}

  // ── Outils communs du circuit de l'examen

  // Prend le verrou de la session, la relit et vérifie que l'action est permise dans son état (invariant 5).
  async ouvrir(tx: Tx, sessionId: string, action: ActionSession, o: OptionsOuverture): Promise<Session> {
    if (o.exclusif) await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU_SESSIONS}::int, hashtext(${sessionId}))`;
    else await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(${VERROU_SESSIONS}::int, hashtext(${sessionId}))`;
    const session = await tx.session.findUnique({ where: { id: sessionId } });
    if (!session) throw erreurs.introuvable({ objet: 'Session' });
    if (o.version !== undefined && o.version !== session.version) throw erreurs.versionPerimee();
    verifierEtat(action, session.etat, dependDuCycle(action) ? await this.cycle(session) : undefined);
    return session;
  }

  // Cycle de la session (RG-10) : délibérée si son type figure dans `deliberation.sessions` du jeu de règles en
  // vigueur de l'année ; sans jeu de règles en vigueur, la valeur par défaut de RG-10 (seul le rattrapage).
  async cycle(session: Pick<Session, 'anneeId' | 'type'>): Promise<CycleSession> {
    const jeu = await this.annees.jeuReglesEnVigueur(session.anneeId);
    const deliberees: readonly string[] = jeu?.parametres.deliberation.sessions ?? ['RATTRAPAGE'];
    return { deliberee: deliberees.includes(session.type) };
  }

  // Applique l'état d'arrivée de l'action (s'il diffère), avec historique et journal ; version vérifiée.
  // `automatique` (OUVERTE → SAISIE au premier en-tête, sous verrou partagé) : si une saisie simultanée a déjà
  // fait la transition, rien n'est à faire.
  async changerEtat(
    tx: Tx,
    session: Session,
    action: ActionSession,
    motif?: string,
    automatique = false,
  ): Promise<EtatSession> {
    const vers = etatArrivee(action, dependDuCycle(action) ? await this.cycle(session) : undefined);
    if (vers === null || vers === session.etat) return session.etat;
    const n = await tx.session.updateMany({
      where: { id: session.id, etat: session.etat, ...(automatique ? {} : { version: session.version }) },
      data: { etat: vers, version: { increment: 1 } },
    });
    if (n.count === 0) {
      if (automatique) return vers;
      throw erreurs.versionPerimee();
    }
    await tx.historiqueEtatSession.create({
      data: {
        sessionId: session.id,
        etatAvant: session.etat,
        etat: vers,
        action,
        motif: motif ?? null,
        parId: this.auteur(),
      },
    });
    await this.audit.ecrire(tx, {
      action: `SESSION_${vers}`,
      objet: 'Session',
      objetId: session.id,
      ancienneValeur: { etat: session.etat },
      nouvelleValeur: { etat: vers, action },
      motif: motif ?? null,
    });
    return vers;
  }

  // ── Création, lecture

  async creer(d: SessionCreation): Promise<SessionVue> {
    const annee = await this.prisma.client.anneeAcademique.findUnique({ where: { id: d.anneeId } });
    if (!annee) throw erreurs.introuvable({ objet: 'AnneeAcademique' });
    if (annee.statut !== 'OUVERTE') throw erreurs.regleMetier('erreurs.session.anneeCloturee', undefined, 'anneeId');
    // Le rattrapage se crée depuis la session normale publiée (§ 7.2), avec les seuls admis : à venir.
    if (d.type === 'RATTRAPAGE') throw erreurs.regleMetier('erreurs.session.rattrapage', undefined, 'type');
    let id: string;
    try {
      id = await this.prisma.client.$transaction(async (tx) => {
        const s = await tx.session.create({
          data: { anneeId: d.anneeId, semestre: d.semestre, type: d.type, modeCalcul: d.modeCalcul },
        });
        await tx.historiqueEtatSession.create({
          data: { sessionId: s.id, etatAvant: null, etat: s.etat, action: 'CREER', parId: this.auteur() },
        });
        const epreuves = await this.creerEpreuves(tx, s);
        await this.audit.ecrire(tx, {
          action: 'SESSION_CREEE',
          objet: 'Session',
          objetId: s.id,
          nouvelleValeur: {
            anneeId: d.anneeId,
            semestre: d.semestre,
            type: d.type,
            modeCalcul: d.modeCalcul,
            epreuves,
          },
        });
        return s.id;
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw erreurs.doublon('semestre');
      throw e;
    }
    return this.lire(id);
  }

  async lister(anneeId?: string): Promise<SessionVue[]> {
    const annee = await this.annees.anneeOuOuverte(anneeId);
    const sessions = await this.prisma.client.session.findMany({
      where: { anneeId: annee.id },
      include: AVEC_HISTORIQUE,
      orderBy: [{ semestre: 'asc' }, { type: 'asc' }],
    });
    return this.vues(sessions);
  }

  async lire(id: string): Promise<SessionVue> {
    const s = await this.prisma.client.session.findUnique({ where: { id }, include: AVEC_HISTORIQUE });
    if (!s) throw erreurs.introuvable({ objet: 'Session' });
    return (await this.vues([s]))[0]!;
  }

  // Épreuves ajoutées pour les matières apparues dans les programmes depuis la création (OUVERTE, SAISIE).
  async genererEpreuves(id: string): Promise<{ epreuvesCreees: number }> {
    const creees = await this.prisma.client.$transaction(async (tx) => {
      const s = await this.ouvrir(tx, id, 'GENERER_EPREUVES', { exclusif: true });
      const n = await this.creerEpreuves(tx, s);
      if (n > 0)
        await this.audit.ecrire(tx, {
          action: 'EPREUVES_GENEREES',
          objet: 'Session',
          objetId: id,
          nouvelleValeur: { n },
        });
      return n;
    });
    return { epreuvesCreees: creees };
  }

  // Une épreuve par code de matière du semestre présent dans un programme utilisable (RG-19) : toutes les
  // formations qui partagent le code composent ensemble ; la matière représentative est la première par code.
  private async creerEpreuves(tx: Tx, s: Session): Promise<number> {
    const lignes = await tx.ligneProgramme.findMany({
      where: lignesComposant(s.anneeId, s.semestre),
      select: { matiere: { select: { id: true, code: true } } },
      orderBy: { matiereId: 'asc' },
    });
    const parCode = new Map<string, string>();
    for (const l of lignes) if (!parCode.has(l.matiere.code)) parCode.set(l.matiere.code, l.matiere.id);
    const existantes = new Set(
      (await tx.epreuve.findMany({ where: { sessionId: s.id }, select: { codeMatiere: true } })).map(
        (e) => e.codeMatiere,
      ),
    );
    const nouvelles = [...parCode].filter(([code]) => !existantes.has(code));
    if (!nouvelles.length) return 0;
    const { count } = await tx.epreuve.createMany({
      data: nouvelles.map(([codeMatiere, matiereId]) => ({ sessionId: s.id, codeMatiere, matiereId })),
      skipDuplicates: true,
    });
    return count;
  }

  // ── Contrôle et levée d'anonymat (É-12)

  // Marque contrôlée une épreuve (ou toutes) : saisies terminées et une note ou ABSENT sur chaque copie ;
  // la session passe en CONTROLEE quand toutes ses épreuves le sont.
  async controler(id: string, epreuveId: string | undefined, version?: number): Promise<SessionVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.ouvrir(tx, id, 'CONTROLER', { exclusif: true, version });
      const epreuves = await tx.epreuve.findMany({ where: { sessionId: id }, orderBy: { codeMatiere: 'asc' } });
      if (epreuveId && !epreuves.some((e) => e.id === epreuveId)) throw erreurs.introuvable({ objet: 'Epreuve' });
      const cibles = epreuves.filter((e) => !e.notesValidees && (!epreuveId || e.id === epreuveId));
      const etats = await Promise.all(cibles.map((e) => completude(tx, e.id)));
      const incompletes = etats.filter((e) => !e.complete);
      if (!epreuves.length || incompletes.length)
        throw new ErreurApi(409, 'SAISIE_INCOMPLETE', { params: { epreuves: incompletes } });
      const auteur = this.auteur();
      // Quatre yeux (F-25) : le contrôle est refusé à l'auteur d'une note (ou de la fin de saisie) d'une épreuve visée.
      if (this.habilitations.quatreYeux('F-25'))
        for (const e of cibles)
          this.habilitations.exigerAutreAuteur('F-25', (await aSaisiDesNotes(tx, e.id, auteur)) ? [auteur] : []);
      for (const e of cibles) {
        await tx.epreuve.update({
          where: { id: e.id },
          data: {
            notesValidees: true,
            notesValideesParId: auteur,
            notesValideesLe: new Date(),
            version: { increment: 1 },
          },
        });
        await this.audit.ecrire(tx, { action: 'EPREUVE_CONTROLEE', objet: 'Epreuve', objetId: e.id });
      }
      const restantes = await tx.epreuve.count({ where: { sessionId: id, notesValidees: false } });
      if (restantes === 0) await this.changerEtat(tx, s, 'CONTROLER');
    });
    return this.lire(id);
  }

  // Renvoie en saisie une épreuve contrôlée (ou toutes) avec un motif ; la session revient en SAISIE.
  async renvoyerSaisie(
    id: string,
    motif: string,
    epreuveId: string | undefined,
    version?: number,
  ): Promise<SessionVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.ouvrir(tx, id, 'RENVOYER_SAISIE', { exclusif: true, version });
      // Une épreuve dont l'anonymat est levé n'est plus renvoyée en saisie : la correction passe par une demande.
      const cibles = await tx.epreuve.findMany({
        where: { sessionId: id, notesValidees: true, anonymatLeve: false, ...(epreuveId ? { id: epreuveId } : {}) },
      });
      if (epreuveId && !cibles.length && (await tx.epreuve.count({ where: { id: epreuveId, anonymatLeve: true } })))
        throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.epreuve.anonymatDejaLeve' });
      if (!cibles.length) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.epreuve.nonControlee' });
      for (const e of cibles) {
        await tx.epreuve.update({
          where: { id: e.id },
          data: { notesValidees: false, notesValideesParId: null, notesValideesLe: null, version: { increment: 1 } },
        });
        await this.audit.ecrire(tx, { action: 'EPREUVE_RENVOYEE_EN_SAISIE', objet: 'Epreuve', objetId: e.id, motif });
      }
      await this.changerEtat(tx, s, 'RENVOYER_SAISIE', motif);
    });
    return this.lire(id);
  }

  // Levée d'anonymat d'une épreuve (matière) : épreuve contrôlée et doublement pointée (RG-31) ; la dernière épreuve
  // levée fait passer la session en ANONYMAT_LEVE. Le calcul et la publication restent ceux de la session.
  async leverAnonymatEpreuve(epreuveId: string, motif: string, version?: number): Promise<LeveeAnonymatResultat> {
    const trouvee = await this.prisma.client.epreuve.findUnique({
      where: { id: epreuveId },
      select: { sessionId: true },
    });
    if (!trouvee) throw erreurs.introuvable({ objet: 'Epreuve' });
    const rapprochement = await this.prisma.client.$transaction(async (tx) => {
      const s = await this.ouvrir(tx, trouvee.sessionId, 'LEVER_ANONYMAT_EPREUVE', { exclusif: true });
      const e = await tx.epreuve.findUniqueOrThrow({
        where: { id: epreuveId },
        include: { copies: { where: { annulee: false }, select: COPIE_ALERTES } },
      });
      if (version !== undefined && version !== e.version) throw erreurs.versionPerimee();
      if (e.anonymatLeve) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.epreuve.anonymatDejaLeve' });
      if (!e.notesValidees || !e.associationsPointeesLe || !e.notesPointeesLe)
        throw new ErreurApi(409, 'CONTROLE_MANQUANT', {
          params: {
            epreuves: [
              {
                epreuveId: e.id,
                code: e.codeMatiere,
                controlee: e.notesValidees,
                associations: e.associationsPointeesLe !== null,
                notes: e.notesPointeesLe !== null,
              },
            ],
          },
        });
      await this.marquerLevee(tx, e, motif);
      const restantes = await tx.epreuve.count({ where: { sessionId: s.id, anonymatLeve: false } });
      if (restantes === 0) await this.changerEtat(tx, s, 'LEVER_ANONYMAT', motif);
      return [
        {
          epreuveId: e.id,
          code: e.codeMatiere,
          rattachees: e.copies.filter((c) => c.rattachement === 'RATTACHEE').length,
          nonRattachees: e.copies.filter((c) => c.rattachement === 'MATRICULE_INCONNU').length,
        },
      ];
    });
    return { session: await this.lire(trouvee.sessionId), epreuves: rapprochement };
  }

  // Levée d'anonymat de la session (RG-07, RG-31) : refusée tant qu'une épreuve n'a pas ses deux pointages ; les
  // épreuves encore anonymes sont levées ensemble ; la correspondance reste servie au seul droit F-20 V.
  async leverAnonymat(id: string, motif: string, version?: number): Promise<LeveeAnonymatResultat> {
    const rapprochement = await this.prisma.client.$transaction(async (tx) => {
      const s = await this.ouvrir(tx, id, 'LEVER_ANONYMAT', { exclusif: true, version });
      const epreuves = await tx.epreuve.findMany({
        where: { sessionId: id, anonymatLeve: false }, // les épreuves déjà levées une à une le restent
        include: { copies: { where: { annulee: false }, select: COPIE_ALERTES } },
        orderBy: { codeMatiere: 'asc' },
      });
      const manquantes = epreuves
        .filter((e) => !e.associationsPointeesLe || !e.notesPointeesLe)
        .map((e) => ({
          epreuveId: e.id,
          code: e.codeMatiere,
          associations: e.associationsPointeesLe !== null,
          notes: e.notesPointeesLe !== null,
        }));
      if (manquantes.length) throw new ErreurApi(409, 'CONTROLE_MANQUANT', { params: { epreuves: manquantes } });
      for (const e of epreuves) await this.marquerLevee(tx, e, motif, false);
      await this.changerEtat(tx, s, 'LEVER_ANONYMAT', motif);
      return epreuves.map((e) => ({
        epreuveId: e.id,
        code: e.codeMatiere,
        rattachees: e.copies.filter((c) => c.rattachement === 'RATTACHEE').length,
        nonRattachees: e.copies.filter((c) => c.rattachement === 'MATRICULE_INCONNU').length,
      }));
    });
    return { session: await this.lire(id), epreuves: rapprochement };
  }

  // Levée d'une épreuve (RG-60) : date, auteur, motif et alertes du moment conservés sur l'épreuve ; une levée malgré
  // une alerte reste possible, son motif est repris dans la zone « Observations » des PV.
  private async marquerLevee(
    tx: Tx,
    e: { id: string; nombrePresents: number | null; copies: Parameters<typeof alertesEpreuve>[1] } & Levable,
    motif: string,
    journal = true,
  ): Promise<void> {
    const alertes = alertesEpreuve(e.nombrePresents, e.copies);
    await notifierLevee(tx, this.auteur(), e);
    await tx.epreuve.update({
      where: { id: e.id },
      data: {
        anonymatLeve: true,
        anonymatLeveLe: new Date(),
        anonymatLeveParId: this.auteur(),
        motifLevee: motif,
        alertesLevee: alertes,
        version: { increment: 1 },
      },
    });
    await this.audit.ecrire(tx, {
      action: journal ? 'EPREUVE_ANONYMAT_LEVE' : 'EPREUVE_ANONYMAT_LEVE_AVEC_SESSION',
      objet: 'Epreuve',
      objetId: e.id,
      nouvelleValeur: { alertes },
      motif,
    });
  }

  // ── Forme de l'API

  private auteur(): string {
    return contexteCourant()!.utilisateurId!;
  }

  private async vues(sessions: SessionHistorisee[]): Promise<SessionVue[]> {
    const ids = [...new Set(sessions.flatMap((s) => s.historique.map((h) => h.parId)))];
    const noms = new Map(
      (await this.prisma.client.utilisateur.findMany({ where: { id: { in: ids } } })).map((u) => [
        u.id,
        `${u.prenoms} ${u.nom}`.trim(),
      ]),
    );
    // Repère « Demande en attente » de la liste des sessions (point 6.36-b).
    const enAttente = new Set(
      (
        await this.prisma.client.demandePublication.findMany({
          where: { sessionId: { in: sessions.map((s) => s.id) }, statut: 'EN_ATTENTE' },
          select: { sessionId: true },
        })
      ).map((d) => d.sessionId),
    );
    const cycles = await Promise.all(sessions.map((s) => this.cycle(s)));
    return sessions.map((s, i) => {
      const courant = ORDRE_ETATS.indexOf(s.etat);
      // Année clôturée (8.5-a) : ni demande de réouverture ni réouverture ; l'interface en donne la raison.
      const permises = actionsPermises(s.etat, cycles[i]).filter(
        (a) => s.annee.statut !== 'CLOTUREE' || !ACTIONS_REOUVERTURE.includes(a),
      );
      return {
        id: s.id,
        anneeId: s.anneeId,
        annee: s.annee.libelle,
        semestre: s.semestre as 1 | 2,
        type: s.type,
        etat: s.etat,
        modeCalcul: s.modeCalcul,
        version: s.version,
        frise: ORDRE_ETATS.map((etat, k) => {
          const dernier = k <= courant ? s.historique.findLast((h) => h.etat === etat) : undefined;
          return {
            etat,
            date: dernier?.le.toISOString() ?? null,
            par: dernier ? (noms.get(dernier.parId) ?? null) : null,
          };
        }),
        historique: s.historique.map((h) => ({
          etatAvant: h.etatAvant,
          etat: h.etat,
          action: h.action,
          date: h.le.toISOString(),
          par: noms.get(h.parId) ?? null,
          motif: h.motif,
        })),
        actionsPermises: permises,
        demandePublicationEnAttente: enAttente.has(s.id),
      };
    });
  }
}
