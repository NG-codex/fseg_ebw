// Calcul d'une session (I2-07, É-13 ; partie 30 A1 ; partie 35 § 7.1) : le service lit les données de la session
// (programmes, notes de TD, copies, acquis, décisions du jury), les remet au moteur `calculerSession` de
// packages/calcul avec le jeu de règles en vigueur de l'année, et enregistre ce que le moteur renvoie, sans rien
// recalculer (invariant 6). Une anomalie bloquante n'enregistre rien (409 CALCUL_IMPOSSIBLE, avec la liste) ; sinon
// l'exécution (numéro, référence imprimable, empreintes SHA-256 des entrées et des sorties) et ses résultats sont
// écrits dans une seule transaction, avec le journal, sous le verrou de la session ; un recalcul crée une nouvelle
// exécution et conserve l'ancienne. Le suivi (É-13) et la création de la session de rattrapage (§ 7.2) sont ici.
import { Injectable } from '@nestjs/common';
import {
  calculerSession,
  Decimal,
  empreinte,
  type AcquisCalcul,
  type Anomalie,
  type CopieExamen,
  type DecisionJury as DecisionCalcul,
  type EntreeCalcul,
  type InscriptionCalcul,
  type MatiereCalcul,
  type ResultatCalcule,
  type SaisieTd,
  type SortieCalcul,
  type UeCalcul,
} from '@fseg/calcul';
import type {
  AnomalieCalcul,
  ChangementModeCalcul,
  ExecutionCalcul as ExecutionVue,
  Session as SessionVue,
  SuiviSession,
} from '@fseg/contrats';
import { Prisma, type ExecutionCalcul, type Session } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { NOTE_COURANTE } from '../evaluations/copies.regles.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { programmeUtilisable } from '../parcours/programme.regles.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { nomComplet, pourcentage, versJson } from './resultats.outils.js';

type Tx = Prisma.TransactionClient;
type Client = Tx | PrismaService['client'];

export type AdmisRattrapage = SortieCalcul['admisRattrapage'];

const dec = (v: Prisma.Decimal | null | undefined): Decimal | null => (v == null ? null : new Decimal(v.toString()));
const texte = (v: Decimal | null): string | null => (v === null ? null : v.toFixed());

interface Identite {
  matricule: string;
  nom: string;
}

// Entrée du moteur et ce qu'il faut pour rendre ses anomalies lisibles (matricule, nom, code de matière).
interface Preparation {
  entree: EntreeCalcul;
  identites: Map<string, Identite>;
  codes: Map<string, string>; // matiereId → code
  anomalies: AnomalieCalcul[]; // relevées par le service (en-têtes non rattachés, copies absentes)
}

// Une ligne de la table resultat pour un résultat du moteur (valeurs décimales en chaînes exactes).
function ligneResultat(
  r: ResultatCalcule,
  commun: { sessionId: string; executionId: string },
): Prisma.ResultatCreateManyInput {
  const base = { ...commun, inscriptionId: r.inscriptionId, referenceId: r.referenceId };
  if (r.niveau === 'ANNEE')
    return {
      ...base,
      niveau: 'ANNEE',
      statut: null, // passage RG-12 non défini (Q7)
      creditsCalcules: texte(r.creditsCalcules),
      creditsAcquis: texte(r.creditsAcquis),
      decisionId: r.decisionId,
    };
  const a = r.appreciation;
  const commune = {
    ...base,
    niveau: r.niveau,
    noteCalculee: texte(r.noteCalculee),
    noteDeliberee: texte(r.noteDeliberee),
    decisionId: r.decisionId,
    statut: r.statut,
    credits: texte(r.credits),
    creditsAcquis: texte(r.creditsAcquis),
    lettre: a?.cote ?? null,
    points: a ? a.points.toFixed() : null,
    mention: a?.mentionFr ?? null,
    mentionEn: a?.mentionEn ?? null,
  };
  if (r.niveau === 'MATIERE')
    return {
      ...commune,
      ueId: r.ueId,
      typeLigne: r.type,
      dispensee: r.dispensee,
      noteTd: texte(r.noteTd),
      noteTpe: texte(r.noteTpe),
      noteExamen: texte(r.noteExamen),
      noteExamenDeliberee: texte(r.noteExamenDeliberee),
      acquisition: r.acquisition,
      mentionRattrapage: r.mentionRattrapage,
    };
  if (r.niveau === 'UE') return { ...commune, acquisition: r.parDecisionJury ? 'DECISION_JURY' : null };
  return { ...commune, mgp: texte(r.mgp) };
}

@Injectable()
export class CalculService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
    private readonly sessions: SessionsService,
  ) {}

  // ── POST /sessions/{id}/calculer (F-27 E)

  async calculer(id: string, version?: number): Promise<SuiviSession> {
    await this.prisma.client.$transaction(
      async (tx) => {
        const s = await this.sessions.ouvrir(tx, id, 'CALCULER', { exclusif: true, version });
        await this.executer(tx, s);
        await this.sessions.changerEtat(tx, s, 'CALCULER');
      },
      { maxWait: 10_000, timeout: 120_000 },
    );
    return this.suivi(id);
  }

  // ── POST /sessions/{id}/mode-calcul (F-76 E) : mode de calcul de la note finale (RG-65), changé avec un motif
  // jusqu'à la publication, sur la session normale seulement (le rattrapage reprend le sien). Une session déjà
  // calculée est recalculée dans la même transaction (nouvelle exécution, l'ancienne conservée, état inchangé) :
  // si le recalcul est impossible (anomalie bloquante), rien n'est changé (409 CALCUL_IMPOSSIBLE).

  async changerModeCalcul(id: string, d: ChangementModeCalcul): Promise<SessionVue> {
    await this.prisma.client.$transaction(
      async (tx) => {
        const s = await this.sessions.ouvrir(tx, id, 'CHANGER_MODE_CALCUL', { exclusif: true, version: d.version });
        if (s.type !== 'NORMALE')
          throw erreurs.regleMetier('erreurs.session.modeCalculRattrapage', undefined, 'modeCalcul');
        if (s.modeCalcul === d.modeCalcul)
          throw erreurs.regleMetier('erreurs.session.modeCalculInchange', undefined, 'modeCalcul');
        const n = await tx.session.updateMany({
          where: { id, version: s.version },
          data: { modeCalcul: d.modeCalcul, version: { increment: 1 } },
        });
        if (n.count === 0) throw erreurs.versionPerimee();
        const recalcul = (await this.derniere(tx, id))
          ? await this.executer(tx, { ...s, modeCalcul: d.modeCalcul })
          : null;
        await this.audit.ecrire(tx, {
          action: 'SESSION_MODE_CALCUL_CHANGE',
          objet: 'Session',
          objetId: id,
          ancienneValeur: { modeCalcul: s.modeCalcul },
          nouvelleValeur: { modeCalcul: d.modeCalcul, recalcul },
          motif: d.motif,
        });
      },
      { maxWait: 10_000, timeout: 120_000 },
    );
    return this.sessions.lire(id);
  }

  // Exécute le moteur sur la session et enregistre l'exécution et ses résultats, avec le journal ; ne change pas
  // l'état de la session. Renvoie la référence de l'exécution.
  async executer(tx: Tx, s: Session): Promise<string> {
    const id = s.id;
    const jeu = await this.annees.jeuReglesEnVigueur(s.anneeId);
    if (!jeu) throw erreurs.regleMetier('erreurs.resultats.sansJeuRegles');
    const p = await this.preparer(tx, s);
    const sortie = calculerSession(p.entree, jeu.parametres);
    const anomalies = [...sortie.anomalies.map((a) => this.lisible(a, p)), ...p.anomalies];
    const bloquantes = anomalies.filter((a) => a.bloquante);
    if (bloquantes.length)
      throw new ErreurApi(409, 'CALCUL_IMPOSSIBLE', {
        params: {
          n: bloquantes.length,
          notesManquantes: bloquantes.filter((a) => a.code === 'NOTE_MANQUANTE').length,
          anomalies: bloquantes,
        },
      });
    const { empreinteEntrees, ...sorties } = sortie;
    const empreinteSorties = empreinte(sorties);
    const annee = await tx.anneeAcademique.findUniqueOrThrow({ where: { id: s.anneeId } });
    const precedente = await tx.executionCalcul.findFirst({
      where: { sessionId: id },
      orderBy: { numero: 'desc' },
      select: { numero: true },
    });
    const numero = (precedente?.numero ?? 0) + 1;
    const reference = `CALC-${annee.libelle}-S${s.semestre}${s.type === 'NORMALE' ? 'N' : 'R'}-${String(numero).padStart(3, '0')}`;
    const execution = await tx.executionCalcul.create({
      data: {
        sessionId: id,
        numero,
        reference,
        jeuReglesId: jeu.id,
        empreinteEntrees,
        empreinteSorties,
        anomalies: versJson(anomalies),
        statistiques: versJson(sortie.statistiques),
        classement: versJson(sortie.classement),
        admisRattrapage: versJson(sortie.admisRattrapage),
        acquisACreer: versJson(sortie.acquisACreer),
        lanceParId: this.auteur(),
      },
    });
    await tx.resultat.createMany({
      data: sortie.resultats.map((r) => ligneResultat(r, { sessionId: id, executionId: execution.id })),
    });
    // Le jeu de règles utilisé est figé (regles-de-gestion § 4) : une modification créera une nouvelle version.
    await tx.jeuRegles.updateMany({ where: { id: jeu.id, fige: false }, data: { fige: true } });
    await this.audit.ecrire(tx, {
      action: 'CALCUL_EXECUTE',
      objet: 'Session',
      objetId: id,
      nouvelleValeur: {
        executionId: execution.id,
        numero,
        reference,
        jeuRegles: jeu.version,
        modeCalcul: s.modeCalcul,
        empreinteEntrees,
        empreinteSorties,
        inscriptions: p.entree.inscriptions.length,
        resultats: sortie.resultats.length,
        anomalies: anomalies.length,
      },
    });
    return reference;
  }

  // ── POST /sessions/{id}/rattrapage (F-32 V) : session de rattrapage et ses épreuves, seulement pour les matières
  // qui ont au moins un admis au rattrapage (critère 4 d'É-13) ; une épreuve par code de matière.

  async creerRattrapage(id: string, version?: number): Promise<SessionVue> {
    let creee: string;
    try {
      creee = await this.prisma.client.$transaction(async (tx) => {
        const s = await this.sessions.ouvrir(tx, id, 'CREER_RATTRAPAGE', { exclusif: true, version });
        if (s.type !== 'NORMALE') throw erreurs.regleMetier('erreurs.resultats.rattrapageNormale');
        const execution = await this.derniere(tx, id);
        const admis = (execution?.admisRattrapage ?? []) as AdmisRattrapage;
        if (!admis.length) throw erreurs.regleMetier('erreurs.resultats.sansAdmisRattrapage');
        const matieres = await tx.matiere.findMany({
          where: { id: { in: [...new Set(admis.flatMap((a) => a.matiereIds))] } },
          select: { id: true, code: true },
          orderBy: { id: 'asc' },
        });
        const parCode = new Map<string, string>();
        for (const m of matieres) if (!parCode.has(m.code)) parCode.set(m.code, m.id);
        // RG-65 : le rattrapage reprend le mode de calcul de la session normale (figé à sa publication).
        const sr = await tx.session.create({
          data: { anneeId: s.anneeId, semestre: s.semestre, type: 'RATTRAPAGE', modeCalcul: s.modeCalcul },
        });
        await tx.historiqueEtatSession.create({
          data: { sessionId: sr.id, etatAvant: null, etat: sr.etat, action: 'CREER', parId: this.auteur() },
        });
        await tx.epreuve.createMany({
          data: [...parCode].map(([codeMatiere, matiereId]) => ({ sessionId: sr.id, codeMatiere, matiereId })),
        });
        await this.audit.ecrire(tx, {
          action: 'SESSION_RATTRAPAGE_CREEE',
          objet: 'Session',
          objetId: sr.id,
          nouvelleValeur: {
            sessionNormaleId: id,
            execution: execution!.reference,
            etudiants: admis.length,
            epreuves: [...parCode.keys()],
          },
        });
        return sr.id;
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw erreurs.doublon('type');
      throw e;
    }
    return this.sessions.lire(creee);
  }

  // ── GET /sessions/{id}/suivi (F-28 L) : complétude, dernier calcul, synthèse par matière, rattrapage.

  async suivi(id: string): Promise<SuiviSession> {
    const db = this.prisma.client;
    const s = await db.session.findUnique({ where: { id } });
    if (!s) throw erreurs.introuvable({ objet: 'Session' });
    const executions = await db.executionCalcul.findMany({
      where: { sessionId: id },
      orderBy: { numero: 'desc' },
      include: { jeuRegles: { select: { id: true, version: true } } },
    });
    const derniere = executions[0] ?? null;
    const noms = await this.noms(executions.map((e) => e.lanceParId));
    const resume = (e: ExecutionCalcul) => ({
      id: e.id,
      numero: e.numero,
      reference: e.reference,
      date: e.creeLe.toISOString(),
      auteur: noms.get(e.lanceParId) ?? null,
    });

    let calcul: ExecutionVue | null = null;
    let synthese: SuiviSession['synthese'] = [];
    let rattrapage: SuiviSession['rattrapage'] = null;
    if (derniere) {
      const resultats = await db.resultat.findMany({
        where: { executionId: derniere.id, niveau: 'MATIERE', dispensee: false, NOT: { typeLigne: 'DETTE' } },
        select: { inscriptionId: true, referenceId: true, statut: true },
      });
      calcul = {
        ...resume(derniere),
        jeuRegles: { id: derniere.jeuRegles.id, numero: derniere.jeuRegles.version },
        empreinteEntrees: derniere.empreinteEntrees,
        empreinteSorties: derniere.empreinteSorties,
        anomalies: derniere.anomalies as AnomalieCalcul[],
        inscriptions: await db.resultat
          .groupBy({ by: ['inscriptionId'], where: { executionId: derniere.id } })
          .then((g) => g.length),
        resultats: await db.resultat.count({ where: { executionId: derniere.id } }),
      };
      synthese = await this.synthese(resultats);
      if (s.type === 'NORMALE') rattrapage = await this.rattrapage(s, derniere.admisRattrapage as AdmisRattrapage);
    }
    return {
      sessionId: s.id,
      etat: s.etat,
      type: s.type,
      version: s.version,
      completude: await this.completude(s),
      calcul,
      executions: executions.map(resume),
      synthese,
      rattrapage,
    };
  }

  // Dernière exécution de la session (celle qui fait foi), ou null.
  derniere(client: Client, sessionId: string): Promise<ExecutionCalcul | null> {
    return client.executionCalcul.findFirst({ where: { sessionId }, orderBy: { numero: 'desc' } });
  }

  // ── Entrée du moteur

  private async preparer(tx: Tx, s: Session): Promise<Preparation> {
    const lignes = await tx.ligneProgramme.findMany({
      where: {
        annulee: false,
        matiere: { ue: { semestre: s.semestre } },
        inscription: { formation: { anneeId: s.anneeId } },
      },
      include: { acquisSource: true },
      orderBy: [{ inscriptionId: 'asc' }, { matiereId: 'asc' }],
    });
    const inscriptionIds = [...new Set(lignes.map((l) => l.inscriptionId))];
    const inscriptions = await tx.inscription.findMany({
      where: { id: { in: inscriptionIds } },
      include: { etudiant: true },
      orderBy: { id: 'asc' },
    });
    const matieres = await tx.matiere.findMany({
      where: { id: { in: [...new Set(lignes.map((l) => l.matiereId))] } },
      include: { ue: true },
      orderBy: { id: 'asc' },
    });
    const codes = new Map(matieres.map((m) => [m.id, m.code]));
    const ues = new Map<string, UeCalcul>();
    for (const m of matieres)
      ues.set(m.ueId, {
        id: m.ue.id,
        code: m.ue.code,
        credits: dec(m.ue.credits)!,
        semestre: m.ue.semestre as 1 | 2,
      });

    // Notes de TD : dernière version de chaque (inscription, matière).
    const notesTd = new Map<string, SaisieTd>();
    const modes = new Map(matieres.map((m) => [m.id, m.modeTd]));
    for (const n of await tx.noteTd.findMany({
      where: { inscriptionId: { in: inscriptionIds } },
      orderBy: [{ version: 'desc' }],
    })) {
      const cle = `${n.inscriptionId}|${n.matiereId}`;
      if (notesTd.has(cle)) continue;
      // CC_SEUL : la note de TD sur 20 est la seule saisie (RG-01, RG-51).
      notesTd.set(
        cle,
        modes.get(n.matiereId) === 'CC_SEUL'
          ? { presence: null, cc: dec(n.total) }
          : { presence: dec(n.presenceParticipation), cc: dec(n.controleContinu) },
      );
    }

    // Copies : session normale (examens) et, pour une session de rattrapage, ses propres copies.
    const normale =
      s.type === 'NORMALE'
        ? s
        : await tx.session.findUnique({
            where: { anneeId_semestre_type: { anneeId: s.anneeId, semestre: s.semestre, type: 'NORMALE' } },
          });
    const anomalies: AnomalieCalcul[] = [];
    const lireCopies = async (sessionId: string | undefined, signaler: boolean) => {
      const parCle = new Map<string, CopieExamen | undefined>();
      if (!sessionId) return parCle;
      const copies = await tx.copie.findMany({
        where: { annulee: false, epreuve: { sessionId } },
        include: { epreuve: { select: { codeMatiere: true } }, ...NOTE_COURANTE },
      });
      const nonRattachees = new Map<string, number>();
      for (const c of copies) {
        if (!c.inscriptionId) {
          nonRattachees.set(c.epreuve.codeMatiere, (nonRattachees.get(c.epreuve.codeMatiere) ?? 0) + 1);
          continue;
        }
        const n = c.notes[0];
        parCle.set(
          `${c.inscriptionId}|${c.epreuve.codeMatiere}`,
          n ? { presence: n.presence, note: dec(n.note) } : undefined,
        );
      }
      if (signaler)
        for (const [code, nombre] of [...nonRattachees].sort())
          anomalies.push(this.anomalieService('EN_TETE_NON_RATTACHE', code, nombre));
      return parCle;
    };
    const examens = await lireCopies(normale?.id, s.type === 'NORMALE');
    const rattrapage = s.type === 'RATTRAPAGE' ? await lireCopies(s.id, true) : null;
    const sansCopie = new Map<string, number>();
    // Inscrit à la matière sans copie : il n'a pas composé, compté ABSENT (RG-06) et signalé.
    const copie = (copies: Map<string, CopieExamen | undefined>, cle: string, code: string, signaler: boolean) => {
      if (copies.has(cle)) return copies.get(cle);
      if (signaler) sansCopie.set(code, (sansCopie.get(code) ?? 0) + 1);
      return { presence: 'ABSENT', note: null } satisfies CopieExamen;
    };

    // Acquis des matières dispensées (RG-20) : celui qui justifie la dispense, sinon l'acquis du code.
    const etudiantsDispenses = inscriptions
      .filter((i) => lignes.some((l) => l.inscriptionId === i.id && l.dispensee))
      .map((i) => i.etudiantId);
    const acquisDuCode = await tx.acquis.findMany({
      where: { etudiantId: { in: etudiantsDispenses }, niveau: 'MATIERE', annule: false },
      orderBy: { creeLe: 'desc' },
    });

    // Session du semestre 2 : crédits acquis au semestre 1 (dernière exécution, rattrapage s'il a été calculé).
    const autres = s.semestre === 2 ? await this.creditsSemestre1(tx, s.anneeId) : new Map<string, Decimal>();

    const identites = new Map<string, Identite>();
    const entrees: InscriptionCalcul[] = inscriptions.map((i) => {
      const nom = nomComplet(i.etudiant);
      identites.set(i.id, { matricule: i.etudiant.matricule, nom });
      const propres = lignes.filter((l) => l.inscriptionId === i.id);
      const entree: InscriptionCalcul = {
        id: i.id,
        nom,
        formationId: i.formationId, // décisions SEMESTRE et CREDITS_ANNUELS, fiche des crédits (RG-13, RG-28)
        statut: i.statut,
        programmeValide: programmeUtilisable(i),
        programme: propres.map((l) => ({
          matiereId: l.matiereId,
          type: l.type,
          dispensee: l.dispensee,
          noteTdReportee: dec(l.noteTdReportee),
        })),
        notesTd: {},
        examens: {},
        acquis: {},
        ...(autres.has(i.id) ? { creditsAutresSemestres: autres.get(i.id)! } : {}),
      };
      if (rattrapage) entree.examensRattrapage = {};
      for (const l of propres) {
        const code = codes.get(l.matiereId)!;
        const cle = `${i.id}|${code}`;
        if (l.dispensee) {
          const a =
            l.acquisSource && !l.acquisSource.annule
              ? l.acquisSource
              : acquisDuCode.find((x) => x.etudiantId === i.etudiantId && x.code === code);
          if (a?.noteFinale)
            entree.acquis[l.matiereId] = {
              noteFinale: dec(a.noteFinale)!,
              creditsAcquis: dec(a.creditsAcquis),
            } satisfies AcquisCalcul;
          continue;
        }
        entree.notesTd[l.matiereId] = notesTd.get(`${i.id}|${l.matiereId}`);
        entree.examens[l.matiereId] = copie(examens, cle, code, !rattrapage);
        if (rattrapage) entree.examensRattrapage![l.matiereId] = copie(rattrapage, cle, code, false);
      }
      return entree;
    });
    for (const [code, nombre] of [...sansCopie].sort())
      anomalies.push(this.anomalieService('SANS_COPIE', code, nombre));

    const decisions = await tx.decisionJury.findMany({
      where: { sessionId: s.id },
      orderBy: [{ ordre: 'asc' }, { creeLe: 'asc' }],
    });
    const entree: EntreeCalcul = {
      session: { id: s.id, semestre: s.semestre as 1 | 2, type: s.type, modeCalcul: s.modeCalcul },
      matieres: matieres.map((m): MatiereCalcul => ({
        id: m.id,
        code: m.code,
        ueId: m.ueId,
        credits: dec(m.credits)!,
        coefficient: dec(m.coefficient),
        poidsEe: new Decimal(m.poidsEe),
        poidsTd: new Decimal(m.poidsTd),
        poidsTpe: new Decimal(m.poidsTpe),
        modeTd: m.modeTd,
      })),
      ues: [...ues.values()].sort((a, b) => a.id.localeCompare(b.id)),
      inscriptions: entrees,
      decisions: decisions.map((d): DecisionCalcul => ({
        id: d.id,
        type: d.type,
        portee: d.portee,
        referenceId: d.referenceId,
        inscriptionId: d.inscriptionId,
        borneInferieure: dec(d.borneInferieure),
        borneSuperieure: dec(d.borneSuperieure),
        noteAttribuee: dec(d.noteAttribuee),
        creditsAttribues: d.creditsAttribues === null ? null : new Decimal(d.creditsAttribues),
        ordre: d.ordre,
        statut: d.statut,
      })),
    };
    return { entree, identites, codes, anomalies };
  }

  // Crédits acquis au semestre 1 de l'année, par inscription : bilan du semestre de la dernière exécution de la
  // session de rattrapage si elle a été calculée, sinon de la session normale.
  private async creditsSemestre1(tx: Tx, anneeId: string): Promise<Map<string, Decimal>> {
    for (const type of ['RATTRAPAGE', 'NORMALE'] as const) {
      const execution = await tx.executionCalcul.findFirst({
        where: { session: { anneeId, semestre: 1, type } },
        orderBy: { numero: 'desc' },
      });
      if (!execution) continue;
      const semestres = await tx.resultat.findMany({
        where: { executionId: execution.id, niveau: 'SEMESTRE' },
        select: { inscriptionId: true, creditsAcquis: true },
      });
      return new Map(semestres.map((r) => [r.inscriptionId, dec(r.creditsAcquis) ?? new Decimal(0)]));
    }
    return new Map();
  }

  private lisible(a: Anomalie, p: Preparation): AnomalieCalcul {
    const qui = a.inscriptionId ? p.identites.get(a.inscriptionId) : undefined;
    return {
      code: a.code,
      bloquante: a.bloquante,
      inscriptionId: a.inscriptionId ?? null,
      matricule: qui?.matricule ?? null,
      nomsPrenoms: qui?.nom ?? null,
      matiereId: a.matiereId ?? null,
      codeMatiere: a.matiereId ? (p.codes.get(a.matiereId) ?? null) : null,
      nombre: null,
      detail: a.detail,
    };
  }

  private anomalieService(code: 'EN_TETE_NON_RATTACHE' | 'SANS_COPIE', codeMatiere: string, nombre: number) {
    return {
      code,
      bloquante: false,
      inscriptionId: null,
      matricule: null,
      nomsPrenoms: null,
      matiereId: null,
      codeMatiere,
      nombre,
      detail:
        code === 'EN_TETE_NON_RATTACHE' ? 'en-têtes non rattachés ignorés' : 'inscrits sans copie comptés absents',
    } satisfies AnomalieCalcul;
  }

  // ── Suivi : complétude par épreuve (É-13, panneau 2)

  // Inscrits attendus à chaque épreuve (par code de matière) : lignes du programme du semestre (session normale)
  // ou admis au rattrapage de la dernière exécution de la session normale (session de rattrapage).
  private async inscritsParCode(s: Session): Promise<Map<string, { inscriptionId: string; matiereId: string }[]>> {
    const db = this.prisma.client;
    const parCode = new Map<string, { inscriptionId: string; matiereId: string }[]>();
    const ajouter = (code: string, inscriptionId: string, matiereId: string) =>
      parCode.set(code, [...(parCode.get(code) ?? []), { inscriptionId, matiereId }]);
    if (s.type === 'NORMALE') {
      const lignes = await db.ligneProgramme.findMany({
        where: {
          annulee: false,
          dispensee: false,
          matiere: { ue: { semestre: s.semestre, formation: { anneeId: s.anneeId } } },
          inscription: { formation: { anneeId: s.anneeId } },
        },
        select: { inscriptionId: true, matiereId: true, matiere: { select: { code: true } } },
      });
      for (const l of lignes) ajouter(l.matiere.code, l.inscriptionId, l.matiereId);
      return parCode;
    }
    const normale = await db.session.findUnique({
      where: { anneeId_semestre_type: { anneeId: s.anneeId, semestre: s.semestre, type: 'NORMALE' } },
    });
    const execution = normale ? await this.derniere(db, normale.id) : null;
    const admis = (execution?.admisRattrapage ?? []) as AdmisRattrapage;
    const codes = await this.codesMatieres(admis.flatMap((a) => a.matiereIds));
    for (const a of admis) for (const m of a.matiereIds) ajouter(codes.get(m)!, a.inscriptionId, m);
    return parCode;
  }

  private async completude(s: Session): Promise<SuiviSession['completude']> {
    const db = this.prisma.client;
    const epreuves = await db.epreuve.findMany({
      where: { sessionId: s.id },
      include: {
        matiere: { select: { intitule: true } },
        copies: { where: { annulee: false }, include: NOTE_COURANTE },
      },
      orderBy: { codeMatiere: 'asc' },
    });
    const inscrits = await this.inscritsParCode(s);
    const attendus = [...inscrits.values()].flat();
    const avecTd = new Set(
      (
        await db.matiere.findMany({
          where: { id: { in: [...new Set(attendus.map((a) => a.matiereId))] }, poidsTd: { gt: 0 } },
          select: { id: true },
        })
      ).map((m) => m.id),
    );
    const td = new Set(
      (
        await db.noteTd.findMany({
          where: { inscriptionId: { in: [...new Set(attendus.map((a) => a.inscriptionId))] } },
          select: { inscriptionId: true, matiereId: true },
        })
      ).map((n) => `${n.inscriptionId}|${n.matiereId}`),
    );
    const lignes = epreuves.map((e) => {
      const avecCopie = new Set(e.copies.map((c) => c.inscriptionId));
      const attendusEpreuve = inscrits.get(e.codeMatiere) ?? [];
      const note = (c: (typeof e.copies)[number]) => c.notes[0];
      return {
        epreuveId: e.id,
        code: e.codeMatiere,
        intitule: e.matiere.intitule,
        copies: e.copies.length,
        notees: e.copies.filter((c) => note(c)?.presence === 'PRESENT').length,
        absentes: e.copies.filter((c) => note(c)?.presence === 'ABSENT').length,
        sansNote: e.copies.filter((c) => !note(c)).length,
        nonRattachees: e.copies.filter((c) => c.inscriptionId === null).length,
        sansCopie: attendusEpreuve.filter((a) => !avecCopie.has(a.inscriptionId)).length,
        tdManquants: attendusEpreuve.filter(
          (a) => avecTd.has(a.matiereId) && !td.has(`${a.inscriptionId}|${a.matiereId}`),
        ).length,
      };
    });
    return { epreuves: lignes, anomalies: lignes.reduce((n, l) => n + l.sansNote + l.tdManquants, 0) };
  }

  // ── Suivi : synthèse par matière (É-13, panneau 4), comptée sur les résultats enregistrés

  private async synthese(
    resultats: { inscriptionId: string; referenceId: string; statut: string | null }[],
  ): Promise<SuiviSession['synthese']> {
    const matieres = await this.prisma.client.matiere.findMany({
      where: { id: { in: [...new Set(resultats.map((r) => r.referenceId))] } },
      include: { ue: { include: { formation: { include: { niveau: true, filiere: true, specialite: true } } } } },
    });
    return matieres
      .map((m) => {
        const propres = resultats.filter((r) => r.referenceId === m.id);
        const n = (statut: string) => propres.filter((r) => r.statut === statut).length;
        const f = m.ue.formation;
        return {
          matiereId: m.id,
          code: m.code,
          intitule: m.intitule,
          formation: `${f.niveau.code} ${f.specialite?.code ?? f.filiere.code}`,
          inscrits: propres.length,
          valides: n('VALIDE'),
          nonValides: n('NON_VALIDE'),
          absents: n('ABSENT'),
          tauxReussite: pourcentage(n('VALIDE'), propres.length),
        };
      })
      .sort((a, b) => a.formation.localeCompare(b.formation) || a.code.localeCompare(b.code));
  }

  // ── Suivi : rattrapage (É-13, panneau 5)

  private async rattrapage(s: Session, admis: AdmisRattrapage): Promise<SuiviSession['rattrapage']> {
    const db = this.prisma.client;
    const ids = [...new Set(admis.flatMap((a) => a.matiereIds))];
    const matieres = await db.matiere.findMany({
      where: { id: { in: ids } },
      select: { id: true, code: true, intitule: true },
    });
    const parCode = new Map<string, { intitule: string; etudiants: Set<string> }>();
    for (const a of admis)
      for (const id of a.matiereIds) {
        const m = matieres.find((x) => x.id === id)!;
        const e = parCode.get(m.code) ?? { intitule: m.intitule, etudiants: new Set<string>() };
        e.etudiants.add(a.inscriptionId);
        parCode.set(m.code, e);
      }
    const sr = await db.session.findUnique({
      where: { anneeId_semestre_type: { anneeId: s.anneeId, semestre: s.semestre, type: 'RATTRAPAGE' } },
      select: { id: true },
    });
    return {
      etudiants: admis.length,
      matieres: parCode.size,
      parMatiere: [...parCode]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([code, e]) => ({ code, intitule: e.intitule, etudiants: e.etudiants.size })),
      sessionRattrapageId: sr?.id ?? null,
    };
  }

  // ── outils

  private async codesMatieres(ids: string[]): Promise<Map<string, string>> {
    const matieres = await this.prisma.client.matiere.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, code: true },
    });
    return new Map(matieres.map((m) => [m.id, m.code]));
  }

  private async noms(ids: string[]): Promise<Map<string, string>> {
    const utilisateurs = await this.prisma.client.utilisateur.findMany({ where: { id: { in: [...new Set(ids)] } } });
    return new Map(utilisateurs.map((u) => [u.id, `${u.prenoms} ${u.nom}`.trim()]));
  }

  private auteur(): string {
    return contexteCourant()!.utilisateurId!;
  }
}
