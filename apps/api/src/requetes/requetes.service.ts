// Requêtes des étudiants (É-16, F-37 à F-39, RG-15, W-08).
// - Enregistrement (F-37 E) : session PUBLIEE (table des états, TRAITER_REQUETE ; 409 ETAT_SESSION_INVALIDE),
//   inscription de l'année de la session, avant la date limite (requetes.regles.ts : celle de la session, sinon
//   publication + `delaiRequetesJours` du jeu de règles en vigueur, invariant 7 ; sans l'une ni l'autre, le délai
//   n'est pas encore fixé et la requête est acceptée). Numéro REQ-AAAA-NNNN sous verrou consultatif.
// - Traitement (F-38 V) : « Fondée » (note proposée facultative) ou « Non fondée », motif obligatoire, version
//   vérifiée (409 VERSION_PERIMEE), journal dans la même transaction (invariant 2), session PUBLIEE seulement (une
//   session verrouillée renvoie 409 ETAT_SESSION_INVALIDE : il faut la rouvrir, avec un motif).
// - Requête fondée avec une note (RG-15) : dans la MÊME transaction, sous le verrou exclusif de la session, nouvelle
//   version de la note d'examen de la copie de l'étudiant (service des évaluations, motif « Requête REQ-… : motif » ;
//   l'ancienne version est conservée, invariant 1), puis recalcul de toute la session par le moteur (CalculService,
//   invariant 6 : nouvelle exécution, la précédente est conservée, l'état reste PUBLIEE). Si le recalcul est
//   impossible, rien n'est enregistré. Les documents déjà édités touchés par la correction sont listés dans la vue
//   (« à rééditer ») ; aucune réédition automatique, les documents édités restent archivés tels quels.
import { Injectable } from '@nestjs/common';
import {
  RequeteSchema,
  type Requete as RequeteVue,
  type RequeteCreation,
  type RequetesFiltre,
  type RequeteTraitement,
} from '@fseg/contrats';
import { Prisma, type Requete, type Session, type TypeDocument } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { NOTE_COURANTE } from '../evaluations/copies.regles.js';
import { EvaluationsService } from '../evaluations/evaluations.service.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CalculService } from '../resultats/calcul.service.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { dateLimiteRequetes, jjMmAaaa, motifNoteRequete } from './requetes.regles.js';

type Tx = Prisma.TransactionClient;

// Verrou consultatif de la numérotation REQ-AAAA-NNNN (cf. demandes de correction : …003).
const VERROU_NUMEROS = 7_202_612_004n;
// Documents qui portent des notes d'examen ou des résultats : seuls ceux-là sont à rééditer après une correction
// (les listes d'étudiants, de paiements, d'autorisés, les feuilles de présence et les notes de TD ne changent pas).
const DOCUMENTS_RESULTATS: TypeDocument[] = [
  'RESULTATS_MATIERE',
  'ADMIS_RATTRAPAGE',
  'PV_UE',
  'PV_RECAPITULATIF',
  'PV_SYNTHESE_SEMESTRIELLE',
  'PV_SYNTHESE_GENERALE',
  'PV_RECAPITULATIF_CYCLE',
  'LISTE_JURY',
  'LISTE_ADMIS',
  'LISTE_REDOUBLANTS',
  'LISTE_DETTES',
  'LISTE_RESULTATS_RETENUS',
  'CLASSEMENT',
  'RELEVE_NOTES',
  'PROFIL_ACADEMIQUE',
  'STATISTIQUES',
];

const inclure = {
  inscription: { select: { etudiant: { select: { matricule: true, noms: true, prenoms: true } } } },
} as const;
type RequeteLue = Prisma.RequeteGetPayload<{ include: typeof inclure }>;
type CorrectionVue = NonNullable<RequeteVue['correction']>;

const dejaTraitee = () => new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.requete.dejaTraitee' });

@Injectable()
export class RequetesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionsService,
    private readonly annees: AnneesService,
    private readonly evaluations: EvaluationsService,
    private readonly calcul: CalculService,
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
      // Une seule requête ouverte (reçue ou en cours) par étudiant, session et matière (point 6.42-a) : sous le verrou
      // de la numérotation, deux enregistrements simultanés ne passent pas tous les deux.
      const ouverte = await tx.requete.findFirst({
        where: {
          inscriptionId: d.inscriptionId,
          sessionId: d.sessionId,
          matiereId: d.matiereId,
          statut: { in: ['RECUE', 'EN_COURS'] },
        },
        select: { numero: true },
      });
      if (ouverte) throw erreurs.doublon('matiereId', 'erreurs.requete.dejaOuverte', { numero: ouverte.numero ?? '' });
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
    const lue = await this.prisma.client.requete.findUnique({ where: { id }, select: { sessionId: true } });
    if (!lue) throw erreurs.introuvable({ objet: 'Requete' });
    await this.prisma.client.$transaction(
      async (tx) => {
        // Verrou exclusif de la session (comme le calcul) : la correction et le recalcul ne croisent ni un autre
        // calcul ni le verrouillage de la session.
        const session = await this.sessions.ouvrir(tx, lue.sessionId, 'TRAITER_REQUETE', { exclusif: true });
        await tx.$queryRaw`SELECT id FROM requete WHERE id = ${id} FOR UPDATE`;
        const r = await tx.requete.findUniqueOrThrow({ where: { id } });
        if (r.statut === 'FONDEE' || r.statut === 'NON_FONDEE') throw dejaTraitee();
        if (r.version !== t.version) throw erreurs.versionPerimee();
        const nouvelleNote = t.decision === 'FONDEE' && t.nouvelleNote ? new Prisma.Decimal(t.nouvelleNote) : null;
        const correction = nouvelleNote ? await this.corriger(tx, session, r, nouvelleNote, t.motif) : null;
        const n = await tx.requete.updateMany({
          where: { id, version: t.version },
          data: {
            statut: t.decision,
            decisionMotif: t.motif,
            nouvelleNote,
            noteExamenId: correction?.noteExamenId ?? null,
            executionId: correction?.executionId ?? null,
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
          ancienneValeur: { statut: r.statut, ...(correction ? { note: correction.ancienneNote } : {}) },
          nouvelleValeur: {
            numero: r.numero,
            statut: t.decision,
            nouvelleNote: nouvelleNote?.toFixed(2) ?? null,
            calcul: correction?.reference ?? null,
          },
          motif: t.motif,
        });
      },
      { maxWait: 10_000, timeout: 120_000 },
    );
    return this.lire(id);
  }

  // RG-15 : nouvelle version de la note d'examen de la copie de l'étudiant pour la matière de la requête dans la
  // session (épreuve du même code de matière), puis recalcul de la session par le moteur. Sans copie rattachée (en-tête
  // non rattaché, absence sans copie), la note ne se corrige pas par requête (422) : le rattachement se fait d'abord.
  private async corriger(
    tx: Tx,
    session: Session,
    r: Requete,
    note: Prisma.Decimal,
    motif: string,
  ): Promise<{ noteExamenId: string; executionId: string; reference: string; ancienneNote: string | null }> {
    const matiere = await tx.matiere.findUniqueOrThrow({ where: { id: r.matiereId }, select: { code: true } });
    const epreuve = await tx.epreuve.findUnique({
      where: { sessionId_codeMatiere: { sessionId: session.id, codeMatiere: matiere.code } },
    });
    const copie = epreuve
      ? await tx.copie.findFirst({
          where: { epreuveId: epreuve.id, inscriptionId: r.inscriptionId, annulee: false },
          include: NOTE_COURANTE,
        })
      : null;
    if (!epreuve || !copie) throw erreurs.regleMetier('erreurs.requete.sansCopie', undefined, 'nouvelleNote');
    const courante = copie.notes[0];
    if (courante?.presence === 'PRESENT' && courante.note?.equals(note))
      throw erreurs.regleMetier('erreurs.requete.noteInchangee', undefined, 'nouvelleNote');
    await this.evaluations.corrigerNoteSurDemande(
      tx,
      epreuve,
      copie,
      { note: note.toFixed(2), absent: false },
      motifNoteRequete(r.numero, motif),
    );
    const creee = await tx.noteExamen.findFirstOrThrow({ where: { copieId: copie.id }, orderBy: { version: 'desc' } });
    const reference = await this.calcul.executer(tx, session);
    const execution = await tx.executionCalcul.findUniqueOrThrow({ where: { reference }, select: { id: true } });
    return {
      noteExamenId: creee.id,
      executionId: execution.id,
      reference,
      ancienneNote: courante?.note?.toFixed(2) ?? null,
    };
  }

  // ── Interne

  private auteur(): string {
    return contexteCourant()!.utilisateurId!;
  }

  private dateLimite(db: Tx, session: Session): Promise<Date | null> {
    return dateLimiteRequetes(db, this.annees, session);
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
    const corrections = new Map<string, CorrectionVue>();
    for (const r of requetes) {
      const c = await this.correction(r);
      if (c) corrections.set(r.id, c);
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
        correction: corrections.get(r.id) ?? null,
      }),
    );
  }

  // Correction d'une requête fondée : ancienne note (version précédente de la même copie), nouvelle note, référence du
  // recalcul et documents à rééditer.
  private async correction(r: RequeteLue): Promise<CorrectionVue | null> {
    if (!r.noteExamenId || !r.traiteeLe) return null;
    const db = this.prisma.client;
    const creee = await db.noteExamen.findUnique({
      where: { id: r.noteExamenId },
      select: { copieId: true, version: true, note: true },
    });
    if (!creee) return null;
    const ancienne = await db.noteExamen.findUnique({
      where: { copieId_version: { copieId: creee.copieId, version: creee.version - 1 } },
      select: { note: true, presence: true },
    });
    const execution = r.executionId
      ? await db.executionCalcul.findUnique({ where: { id: r.executionId }, select: { reference: true } })
      : null;
    return {
      ancienneNote: ancienne?.note?.toFixed(2) ?? null,
      ancienneAbsent: ancienne?.presence === 'ABSENT',
      nouvelleNote: creee.note?.toFixed(2) ?? '',
      versionNote: creee.version,
      calcul: execution?.reference ?? null,
      documentsAReediter: await this.documentsAReediter(r, r.traiteeLe),
    };
  }

  // Documents édités avant la décision et touchés par la correction : ceux de la session de la requête (PV, listes,
  // résultats) dont les filtres éventuels (matière, UE, formation) désignent la matière ou la formation de l'étudiant,
  // et ceux de son inscription (relevé de notes…). Ils restent archivés tels quels ; la réédition se fait par É-17.
  private async documentsAReediter(r: RequeteLue, avant: Date): Promise<CorrectionVue['documentsAReediter']> {
    const db = this.prisma.client;
    const [matiere, inscription] = await Promise.all([
      db.matiere.findUniqueOrThrow({ where: { id: r.matiereId }, select: { ueId: true } }),
      db.inscription.findUniqueOrThrow({ where: { id: r.inscriptionId }, select: { formationId: true } }),
    ]);
    const documents = await db.documentEdite.findMany({
      where: {
        type: { in: DOCUMENTS_RESULTATS },
        editeLe: { lte: avant },
        OR: [
          { parametres: { path: ['session'], equals: r.sessionId } },
          { parametres: { path: ['inscription'], equals: r.inscriptionId } },
        ],
      },
      orderBy: { editeLe: 'desc' },
      select: { id: true, type: true, reference: true, definitif: true, editeLe: true, parametres: true },
    });
    const vise = (p: Record<string, unknown>, cle: string, valeur: string) => p[cle] === undefined || p[cle] === valeur;
    return documents
      .filter((d) => {
        const p = (d.parametres ?? {}) as Record<string, unknown>;
        return (
          vise(p, 'matiere', r.matiereId) &&
          vise(p, 'ue', matiere.ueId) &&
          vise(p, 'formation', inscription.formationId)
        );
      })
      .map((d) => ({
        id: d.id,
        type: d.type,
        reference: d.reference,
        definitif: d.definitif,
        editeLe: d.editeLe.toISOString(),
      }));
  }
}
