// Épreuves, en-têtes de copies et notes par anonymat (I2-04, I2-05, I2-06 ; É-10, É-11, É-12 ; RG-18, RG-20,
// RG-31, RG-39, RG-53). Anonymat (invariant 3) :
//  - l'opérateur des en-têtes ne reçoit que l'en-tête qu'il vient de saisir, avec le nom pour le contrôle visuel ;
//    sa liste ne porte que les numéros et « a une note » ;
//  - la grille des notes ne porte aucune identité (schéma strict VueNotesSchema, vérifié à chaque réponse) ;
//  - la correspondance complète n'est servie qu'au droit de contrôle (F-20 V), par GET /epreuves/{id}/copies et
//    les réponses d'annulation et de rattachement ; sa consultation avant la levée est journalisée ;
//  - séparation épreuve par épreuve, quel que soit le mode (RG-39, RG-50) : qui a vu la correspondance d'une
//    épreuve n'en saisit ni n'en lit les notes avant la levée, et qui en a saisi les notes n'en voit pas la
//    correspondance ni n'en saisit les en-têtes (403 SEPARATION_ANONYMAT) ;
//  - le journal d'audit de ce circuit ne porte jamais l'identité de l'étudiant à côté d'une copie.
// Chaque écriture prend le verrou (partagé) de la session et vérifie son état (sessions.etats.ts).
import { Injectable } from '@nestjs/common';
import {
  CopieAnonymeSchema,
  CopieMasqueeSchema,
  EnTeteSaisiSchema,
  InscritEpreuveSchema,
  VueNotesSchema,
  type CopieAnonyme,
  type CopieDetaillee,
  type CopieMasquee,
  type EnTeteSaisi,
  type EnTeteSaisie,
  type Epreuve as EpreuveVue,
  type InscritEpreuve,
  type Intervalle,
  type AlerteEpreuve,
  type CibleRenvoi,
  type PresentsSaisie,
  type SaisieNote,
  type VueNotes,
} from '@fseg/contrats';
import { Prisma, type Copie, type Epreuve, type Session } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { EditionsService } from '../editions/editions.service.js';
import { AutorisationsService } from '../inscriptions/autorisations.service.js';
import { libelleFormation, lignesComposant, programmeUtilisable } from '../parcours/programme.regles.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { compteOuDroit, DROIT_CONTROLE, DROIT_EN_TETES, DROIT_NOTES, notifier } from '../notifications/notifier.js';
import type { ActionSession } from '../sessions/sessions.etats.js';
import { SessionsService } from '../sessions/sessions.service.js';
import {
  aSaisiDesNotes,
  aVuLaCorrespondance,
  alertesEpreuve,
  CORRESPONDANCE_CONSULTEE,
  ecartPresents,
  horsPlage,
  lirePlages,
  NOTE_COURANTE,
  type PlageNumeros,
} from './copies.regles.js';

type Tx = Prisma.TransactionClient;

const FORMATION = { include: { niveau: true, filiere: true, specialite: true } } as const;
const AVEC_IDENTITE = {
  ...NOTE_COURANTE,
  inscription: { include: { etudiant: true, formation: FORMATION } },
} satisfies Prisma.CopieInclude;
type CopieIdentifiee = Prisma.CopieGetPayload<{ include: typeof AVEC_IDENTITE }>;
type InscriptionFormee = Prisma.InscriptionGetPayload<{ include: { etudiant: true; formation: typeof FORMATION } }>;

interface ChangementEpreuve {
  data: Prisma.EpreuveUpdateManyMutationInput;
  audit: { action: string; ancienneValeur?: unknown; nouvelleValeur?: unknown };
}
interface ChangementCopie {
  data: Prisma.CopieUncheckedUpdateManyInput;
  audit: { action: string; nouvelleValeur?: unknown; motif: string };
}
interface NoteLue {
  note: Prisma.Decimal | null;
  presence: string;
  version: number;
}

const separation = () => new ErreurApi(403, 'SEPARATION_ANONYMAT');
const epreuveControlee = () => new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.epreuve.controlee' });
const copieAnnulee = () => new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.copie.annulee' });
// Fin de saisie des en-têtes (RG-56, RG-59) : le nombre d'émargés doit être saisi ; un écart avec les copies n'est
// plus qu'une alerte (décision de l'utilisateur du 23/12/2026).
function verifierPresents(presents: number | null): void {
  if (presents === null) throw erreurs.regleMetier('erreurs.epreuve.presentsNonSaisis', undefined, 'nombrePresents');
}
const estDoublon = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

@Injectable()
export class EvaluationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionsService,
    private readonly autorisations: AutorisationsService,
    private readonly habilitations: HabilitationsService,
    private readonly editions: EditionsService,
  ) {}

  // ── Lecture des épreuves (É-10 à É-13)

  async listerEpreuves(sessionId: string): Promise<EpreuveVue[]> {
    const session = await this.prisma.client.session.findUnique({ where: { id: sessionId } });
    if (!session) throw erreurs.introuvable({ objet: 'Session' });
    const epreuves = await this.prisma.client.epreuve.findMany({
      where: { sessionId },
      orderBy: { codeMatiere: 'asc' },
    });
    return Promise.all(epreuves.map((e) => this.vueEpreuve(e, session)));
  }

  async lireEpreuve(id: string): Promise<EpreuveVue> {
    const e = await this.prisma.client.epreuve.findUnique({ where: { id }, include: { session: true } });
    if (!e) throw erreurs.introuvable({ objet: 'Epreuve' });
    return this.vueEpreuve(e, e.session);
  }

  // ── Écritures sur l'épreuve

  // Plage de numéros tamponnés (É-10) : générale, ou propre à une formation (matière commune, RG-31).
  async fixerIntervalle(id: string, d: Intervalle): Promise<EpreuveVue> {
    await this.ecrireEpreuve(id, 'FIXER_INTERVALLE', d.version, async (tx, e, s) => {
      if (d.formationId && !(await this.formationsDe(tx, e, s)).some((f) => f.id === d.formationId))
        throw erreurs.regleMetier('erreurs.epreuve.formationHorsEpreuve', undefined, 'formationId');
      const plages: PlageNumeros[] = [
        ...lirePlages(e.intervalles).filter((p) => p.formationId !== d.formationId),
        { debut: d.debut, fin: d.fin, formationId: d.formationId },
      ];
      return {
        data: { intervalles: plages as unknown as Prisma.InputJsonValue },
        audit: { action: 'EPREUVE_INTERVALLE_FIXE', ancienneValeur: e.intervalles, nouvelleValeur: plages },
      };
    });
    return this.lireEpreuve(id);
  }

  // « Terminer la saisie » (RG-53) : la clôture et la commande de la liste de contrôle (E-05 anonymats – matricules
  // – noms, confidentielle ; E-06 anonymats – notes) sont enregistrées dans la même transaction ; le PDF, toujours
  // définitif, est produit par la file des tâches (listesControle de l'épreuve). La liste E-05 commandée par
  // l'opérateur des en-têtes ne se télécharge qu'au droit F-20 V (remise sous pli au responsable des examens).
  // Une écriture ultérieure rouvre la saisie (clôture effacée, journal) et impose une nouvelle fin de saisie.
  async terminerEnTetes(id: string, version?: number): Promise<EpreuveVue> {
    await this.ecrireEpreuve(id, 'TERMINER_EN_TETES', version, async (tx, e) => {
      if (e.notesValidees) throw epreuveControlee();
      const copies = await tx.copie.count({ where: { epreuveId: e.id, annulee: false } });
      verifierPresents(e.nombrePresents);
      const le = new Date();
      const liste = await this.editions.commanderListeControle(tx, 'LISTE_ANONYMATS', e.id, le);
      await notifier(tx, this.auteur(), [DROIT_CONTROLE], {
        type: 'EN_TETES_VALIDES',
        cle: 'notifications.enTetesValides',
        params: { matiere: e.codeMatiere },
        lien: `/sessions/${e.sessionId}/controle`,
      });
      return {
        data: { enTetesTerminesLe: le, enTetesTerminesParId: this.auteur() },
        audit: { action: 'EPREUVE_EN_TETES_TERMINES', nouvelleValeur: { copies, editionId: liste.editionId } },
      };
    });
    return this.lireEpreuve(id);
  }

  // Nombre de présents relevé sur la feuille d'émargement ou le PV de surveillance (RG-56). Comme un en-tête, une
  // saisie après « Terminer la saisie » rouvre la saisie des en-têtes et annule le pointage des associations.
  async saisirPresents(id: string, d: PresentsSaisie): Promise<EpreuveVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const { epreuve: e } = await this.ouvrirEpreuve(tx, id, 'SAISIR_PRESENTS', d.version);
      if (e.notesValidees) throw epreuveControlee();
      // RG-59 : la présence fait foi ; corrigée tant que l'opérateur n'a pas validé sa saisie, ensuite seulement après
      // un renvoi en saisie par le responsable des examens.
      if (e.enTetesTerminesLe) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.epreuve.presentsValides' });
      const avant = e.nombrePresents === null ? null : { nombre: e.nombrePresents, reference: e.referencePresents };
      const apres = { nombre: d.nombre, reference: d.reference ?? null };
      if (avant?.nombre === apres.nombre && avant.reference === apres.reference) return; // rien ne change
      const n = await tx.epreuve.updateMany({
        where: { id, version: e.version },
        data: {
          nombrePresents: apres.nombre,
          referencePresents: apres.reference,
          presentsSaisisParId: this.auteur(),
          presentsSaisisLe: new Date(),
          version: { increment: 1 },
        },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      await this.rouvrirEnTetes(tx, e);
      await this.audit.ecrire(tx, {
        action: 'EPREUVE_PRESENTS_SAISIS',
        objet: 'Epreuve',
        objetId: id,
        ancienneValeur: avant,
        nouvelleValeur: apres,
      });
    });
    return this.lireEpreuve(id);
  }

  async terminerNotes(id: string, version?: number): Promise<EpreuveVue> {
    await this.ecrireEpreuve(id, 'TERMINER_NOTES', version, async (tx, e) => {
      if (e.notesValidees) throw epreuveControlee();
      if (await aVuLaCorrespondance(tx, e.id, this.auteur())) throw separation();
      const copies = await tx.copie.count({ where: { epreuveId: e.id, annulee: false } });
      const le = new Date();
      const liste = await this.editions.commanderListeControle(tx, 'LISTE_NOTES_ANONYMAT', e.id, le);
      await notifier(tx, this.auteur(), [DROIT_CONTROLE], {
        type: 'NOTES_VALIDEES',
        cle: 'notifications.notesValidees',
        params: { matiere: e.codeMatiere },
        lien: `/sessions/${e.sessionId}/controle`,
      });
      return {
        data: { notesTermineesLe: le, notesTermineesParId: this.auteur() },
        audit: { action: 'EPREUVE_NOTES_TERMINEES', nouvelleValeur: { copies, editionId: liste.editionId } },
      };
    });
    return this.lireEpreuve(id);
  }

  // Double contrôle (RG-31) : pointage enregistré sur la vérification de la commission de contrôle.
  async pointerAssociations(id: string, reference: string | undefined, version?: number): Promise<EpreuveVue> {
    // Qui enregistre le pointage des associations doit pouvoir les lire (F-20 L : la saisie des notes ne le peut pas)
    // et n'en est pas l'auteur : ni en-tête saisi, ni fin de saisie (quatre yeux, audit des accès du 18/12/2026).
    if (!this.habilitations.autorise(contexteCourant()?.profils ?? [], 'F-20', 'L'))
      throw erreurs.droitInsuffisant({ fonction: 'F-20', niveau: 'L' });
    await this.ecrireEpreuve(id, 'POINTER_ASSOCIATIONS', version, async (tx, e) => {
      if (!e.enTetesTerminesLe) throw erreurs.regleMetier('erreurs.epreuve.enTetesNonTermines');
      const auteur = this.auteur();
      const saisi = await tx.copie.findFirst({ where: { epreuveId: e.id, creeParId: auteur }, select: { id: true } });
      this.habilitations.exigerAutreAuteur(
        'F-25',
        saisi || e.enTetesTerminesParId === auteur ? [auteur] : [],
        'erreurs.epreuve.pointagePropre',
      );
      return {
        data: {
          associationsPointeesLe: new Date(),
          associationsPointeesParId: this.auteur(),
          referencePointageAssociations: reference ?? null,
        },
        audit: { action: 'EPREUVE_ASSOCIATIONS_POINTEES', nouvelleValeur: { reference: reference ?? null } },
      };
    });
    return this.lireEpreuve(id);
  }

  async pointerNotes(id: string, referenceFicheReport: string, version?: number): Promise<EpreuveVue> {
    await this.ecrireEpreuve(id, 'POINTER_NOTES', version, async (tx, e) => {
      if (!e.notesTermineesLe) throw erreurs.regleMetier('erreurs.epreuve.notesNonTerminees');
      // Quatre yeux (F-25) : pas par l'auteur d'une note de l'épreuve (ni de sa fin de saisie).
      const moi = this.auteur();
      this.habilitations.exigerAutreAuteur(
        'F-25',
        (await aSaisiDesNotes(tx, e.id, moi)) ? [moi] : [],
        'erreurs.epreuve.pointagePropre',
      );
      return {
        data: { notesPointeesLe: new Date(), notesPointeesParId: this.auteur(), referenceFicheReport },
        audit: { action: 'EPREUVE_NOTES_POINTEES', nouvelleValeur: { referenceFicheReport } },
      };
    });
    return this.lireEpreuve(id);
  }

  // Renvoi en saisie d'un opérateur (RG-60) : le responsable des examens rouvre la saisie des en-têtes ou celle des
  // notes d'une épreuve (fin de saisie, pointage et contrôle effacés), avec un motif ; l'autre opérateur garde sa
  // validation. Une session CONTROLEE revient en SAISIE. Journalisé dans la transaction (invariant 2).
  async renvoyerOperateur(id: string, cible: CibleRenvoi, motif: string, version?: number): Promise<EpreuveVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const { session, epreuve: e } = await this.ouvrirEpreuve(tx, id, 'RENVOYER_OPERATEUR', version);
      if (e.anonymatLeve) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.epreuve.anonymatDejaLeve' });
      const termine = cible === 'EN_TETES' ? e.enTetesTerminesLe : e.notesTermineesLe;
      if (!termine) throw erreurs.regleMetier('erreurs.epreuve.renvoiSansValidation');
      const data: Prisma.EpreuveUpdateManyMutationInput =
        cible === 'EN_TETES'
          ? {
              enTetesTerminesLe: null,
              enTetesTerminesParId: null,
              associationsPointeesLe: null,
              associationsPointeesParId: null,
              referencePointageAssociations: null,
            }
          : { notesTermineesLe: null, notesTermineesParId: null, notesPointeesLe: null, notesPointeesParId: null };
      const n = await tx.epreuve.updateMany({
        where: { id, version: e.version },
        data: {
          ...data,
          notesValidees: false,
          notesValideesParId: null,
          notesValideesLe: null,
          version: { increment: 1 },
        },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      if (session.etat === 'CONTROLEE') await this.sessions.changerEtat(tx, session, 'RENVOYER_OPERATEUR', motif, true);
      await this.notifierRenvoi(tx, e, cible, motif);
      await this.audit.ecrire(tx, {
        action: cible === 'EN_TETES' ? 'EPREUVE_EN_TETES_RENVOYES' : 'EPREUVE_NOTES_RENVOYEES',
        objet: 'Epreuve',
        objetId: id,
        ancienneValeur: { termineLe: termine, controlee: e.notesValidees },
        motif,
      });
    });
    return this.lireEpreuve(id);
  }

  // Renvoi (RG-60, DA-64) : l'opérateur renvoyé (le compte qui avait validé) et l'autre opérateur (qui garde sa
  // validation) sont notifiés ; à défaut de compte, le droit de la saisie (F-20 E ou F-23 E).
  private async notifierRenvoi(tx: Tx, e: Epreuve, cible: CibleRenvoi, motif: string): Promise<void> {
    const enTetes = compteOuDroit(e.enTetesTerminesParId, DROIT_EN_TETES);
    const notes = compteOuDroit(e.notesTermineesParId, DROIT_NOTES);
    const [renvoye, autre] = cible === 'EN_TETES' ? [enTetes, notes] : [notes, enTetes];
    const lienRenvoye =
      cible === 'EN_TETES'
        ? `/sessions/${e.sessionId}/epreuves/${e.id}/anonymats`
        : `/sessions/${e.sessionId}/epreuves/${e.id}/notes`;
    const params = { matiere: e.codeMatiere, cible, motif };
    await notifier(tx, this.auteur(), [renvoye], {
      type: 'SAISIE_RENVOYEE',
      cle: 'notifications.saisieRenvoyee',
      params,
      lien: lienRenvoye,
    });
    await notifier(tx, this.auteur(), [autre], {
      type: 'SAISIE_RENVOYEE',
      cle: 'notifications.autreRenvoye',
      params,
      lien: null,
    });
  }

  // ── Vues des copies

  // GET /epreuves/{id}/copies (F-20 L) : vue complète pour le droit de contrôle (F-20 V), sinon numéros seuls.
  async copies(epreuveId: string, numero?: string): Promise<CopieDetaillee[] | CopieMasquee[]> {
    const e = await this.prisma.client.epreuve.findUnique({ where: { id: epreuveId } });
    if (!e) throw erreurs.introuvable({ objet: 'Epreuve' });
    const filtre = { epreuveId, ...(numero ? { numeroAnonymat: numero } : {}) };
    if (!this.habilitations.autorise(contexteCourant()?.profils ?? [], 'F-20', 'V')) {
      const copies = await this.prisma.client.copie.findMany({
        where: { ...filtre, annulee: false },
        include: NOTE_COURANTE,
        orderBy: { numeroAnonymat: 'asc' },
      });
      return CopieMasqueeSchema.array().parse(
        copies.map((c) => ({ numeroAnonymat: c.numeroAnonymat, aNote: c.notes.length > 0 })),
      );
    }
    if (!e.anonymatLeve) {
      if (await aSaisiDesNotes(this.prisma.client, e.id, this.auteur())) throw separation();
      await this.audit.ecrireSeul({ action: CORRESPONDANCE_CONSULTEE, objet: 'Epreuve', objetId: e.id });
    }
    const copies = await this.prisma.client.copie.findMany({
      where: filtre,
      include: AVEC_IDENTITE,
      orderBy: [{ numeroAnonymat: 'asc' }, { creeLe: 'asc' }],
    });
    return this.detaillees(copies, e);
  }

  // GET /epreuves/{id}/notes (F-23 L) : grille d'É-11, sans aucune identité.
  async notes(epreuveId: string): Promise<VueNotes> {
    const e = await this.prisma.client.epreuve.findUnique({
      where: { id: epreuveId },
      include: { session: true, matiere: { include: { ue: true } } },
    });
    if (!e) throw erreurs.introuvable({ objet: 'Epreuve' });
    if (!e.anonymatLeve && (await aVuLaCorrespondance(this.prisma.client, e.id, this.auteur()))) throw separation();
    const copies = await this.prisma.client.copie.findMany({
      where: { epreuveId, annulee: false },
      include: NOTE_COURANTE,
      orderBy: { numeroAnonymat: 'asc' },
    });
    const lignes = copies.map((c) => this.anonyme(c, c.notes[0]));
    return VueNotesSchema.parse({
      contexte: {
        epreuveId: e.id,
        codeMatiere: e.codeMatiere,
        intitule: e.matiere.intitule,
        intituleEn: e.matiere.intituleEn,
        ue: e.matiere.ue.code,
        semestre: e.session.semestre,
        typeSession: e.session.type,
        etatSession: e.session.etat,
        notesValidees: e.notesValidees,
        notesTerminees: e.notesTermineesLe !== null,
      },
      compteurs: {
        copies: lignes.length,
        notees: lignes.filter((l) => l.note !== null).length,
        absentes: lignes.filter((l) => l.absent).length,
        sansNote: lignes.filter((l) => l.version === 0).length,
        emarges: e.nombrePresents,
      },
      copies: lignes,
    });
  }

  // Encart d'identification d'É-10 : inscrits à la matière (programme utilisable) dont le matricule commence
  // par la saisie ; aucun numéro d'anonymat n'y figure.
  async inscrits(epreuveId: string, matricule: string): Promise<InscritEpreuve[]> {
    const e = await this.prisma.client.epreuve.findUnique({ where: { id: epreuveId }, include: { session: true } });
    if (!e) throw erreurs.introuvable({ objet: 'Epreuve' });
    const lignes = await this.prisma.client.ligneProgramme.findMany({
      where: lignesComposant(e.session.anneeId, e.session.semestre, e.codeMatiere, {
        etudiant: { matricule: { startsWith: matricule } },
      }),
      include: { inscription: { include: { etudiant: true, formation: FORMATION } } },
      orderBy: { inscription: { etudiant: { matricule: 'asc' } } },
      take: 20,
    });
    const ids = lignes.map((l) => l.inscriptionId);
    const autorisations = ids.length
      ? await this.autorisations.autorisationsDe(e.session.anneeId, ids, this.semestre(e.session))
      : new Map<string, { autorise: boolean }>();
    const avecCopie = new Set(
      (
        await this.prisma.client.copie.findMany({
          where: { epreuveId, annulee: false, inscriptionId: { in: ids } },
          select: { inscriptionId: true },
        })
      ).map((c) => c.inscriptionId),
    );
    return InscritEpreuveSchema.array().parse(
      lignes.map((l) => ({
        matricule: l.inscription.etudiant.matricule,
        noms: l.inscription.etudiant.noms,
        prenoms: l.inscription.etudiant.prenoms,
        formation: libelleFormation(l.inscription.formation),
        autorise: autorisations.get(l.inscriptionId)?.autorise ?? false,
        aDejaUneCopie: avecCopie.has(l.inscriptionId),
      })),
    );
  }

  // ── En-têtes de copies (É-10, RG-39)

  async saisirEnTete(epreuveId: string, d: EnTeteSaisie): Promise<EnTeteSaisi> {
    try {
      return await this.prisma.client.$transaction(async (tx) => {
        const { session, epreuve } = await this.ouvrirEpreuve(tx, epreuveId, 'SAISIR_EN_TETE');
        if (epreuve.notesValidees) throw epreuveControlee();
        // RG-59 : aucun en-tête avant le nombre d'émargés de la feuille de présence.
        if (epreuve.nombrePresents === null)
          throw erreurs.regleMetier('erreurs.epreuve.presentsAvantEnTete', undefined, 'nombrePresents');
        if (await aSaisiDesNotes(tx, epreuve.id, this.auteur())) throw separation();
        const pris = await tx.copie.findFirst({
          where: { epreuveId, numeroAnonymat: d.numeroAnonymat, annulee: false },
        });
        if (pris) throw this.numeroPris(d.numeroAnonymat);
        // Matricule inconnu (aucun étudiant, ou pas inscrit cette année) : en-tête enregistré, non rattaché.
        const inscription = await tx.inscription.findFirst({
          where: { etudiant: { matricule: d.matricule }, formation: { anneeId: session.anneeId } },
          include: { etudiant: true, formation: FORMATION },
        });
        if (inscription) await this.verifierCandidat(tx, session, epreuve, inscription);
        const autorise = inscription ? await this.autorise(session, inscription.id) : true;
        const hors = horsPlage(d.numeroAnonymat, lirePlages(epreuve.intervalles), inscription?.formationId ?? null);
        const copie = await tx.copie.create({
          data: {
            epreuveId,
            numeroAnonymat: d.numeroAnonymat,
            matriculeSaisi: d.matricule,
            inscriptionId: inscription?.id ?? null,
            rattachement: inscription ? 'RATTACHEE' : 'MATRICULE_INCONNU',
            composeSansAutorisation: !autorise,
            creeParId: this.auteur(),
          },
        });
        if (session.etat === 'OUVERTE') await this.sessions.changerEtat(tx, session, 'SAISIR_EN_TETE', undefined, true);
        await this.rouvrirEnTetes(tx, epreuve);
        await this.audit.ecrire(tx, {
          action: 'COPIE_EN_TETE_SAISI',
          objet: 'Copie',
          objetId: copie.id,
          nouvelleValeur: {
            epreuveId,
            numeroAnonymat: copie.numeroAnonymat,
            rattachement: copie.rattachement,
            composeSansAutorisation: copie.composeSansAutorisation,
            horsIntervalle: hors,
          },
        });
        return EnTeteSaisiSchema.parse({
          id: copie.id,
          numeroAnonymat: copie.numeroAnonymat,
          matriculeSaisi: copie.matriculeSaisi,
          rattachement: copie.rattachement,
          etudiant: inscription
            ? {
                noms: inscription.etudiant.noms,
                prenoms: inscription.etudiant.prenoms,
                formation: libelleFormation(inscription.formation),
              }
            : null,
          composeSansAutorisation: copie.composeSansAutorisation,
          horsIntervalle: hors,
        });
      });
    } catch (e) {
      // Saisie simultanée du même numéro ou du même étudiant : l'index unique partiel tranche (RG-18).
      if (estDoublon(e)) throw this.numeroPris(d.numeroAnonymat);
      throw e;
    }
  }

  // Annulation motivée d'une association erronée (É-10) : par le droit de contrôle, avant toute note.
  async annulerCopie(copieId: string, motif: string, version?: number): Promise<CopieDetaillee> {
    await this.ecrireCopie(copieId, 'ANNULER_EN_TETE', version, async (tx, c) => {
      if ((await tx.noteExamen.count({ where: { copieId } })) > 0) throw erreurs.regleMetier('erreurs.copie.dejaNotee');
      // Quatre yeux (F-20) : pas par celui qui a saisi l'en-tête.
      this.habilitations.exigerAutreAuteur('F-20', [c.creeParId]);
      return {
        data: { annulee: true, motifAnnulation: motif, annuleeParId: this.auteur(), annuleeLe: new Date() },
        audit: { action: 'COPIE_ANNULEE', nouvelleValeur: { numeroAnonymat: c.numeroAnonymat }, motif },
      };
    });
    return this.copieDetaillee(copieId);
  }

  // Rattachement motivé d'un en-tête au matricule inconnu (RG-39) : mêmes contrôles qu'à la saisie.
  async rattacherCopie(
    copieId: string,
    inscriptionId: string,
    motif: string,
    version?: number,
  ): Promise<CopieDetaillee> {
    try {
      await this.ecrireCopie(copieId, 'RATTACHER_EN_TETE', version, async (tx, c, e, s) => {
        if (c.rattachement !== 'MATRICULE_INCONNU')
          throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.copie.dejaRattachee' });
        this.habilitations.exigerAutreAuteur('F-20', [c.creeParId]);
        const inscription = await tx.inscription.findFirst({
          where: { id: inscriptionId, formation: { anneeId: s.anneeId } },
          include: { etudiant: true, formation: FORMATION },
        });
        if (!inscription) throw erreurs.introuvable({ objet: 'Inscription' });
        await this.verifierCandidat(tx, s, e, inscription);
        return {
          data: {
            inscriptionId,
            rattachement: 'RATTACHEE',
            composeSansAutorisation: !(await this.autorise(s, inscription.id)),
            rattacheeParId: this.auteur(),
            rattacheeLe: new Date(),
            motifRattachement: motif,
          },
          audit: { action: 'COPIE_RATTACHEE', nouvelleValeur: { numeroAnonymat: c.numeroAnonymat }, motif },
        };
      });
    } catch (e) {
      if (estDoublon(e)) throw this.etudiantDejaSaisi();
      throw e;
    }
    return this.copieDetaillee(copieId);
  }

  // ── Notes par anonymat (É-11) : chaque saisie ou correction est une nouvelle version (invariant 1).

  async saisirNote(copieId: string, d: SaisieNote): Promise<CopieAnonyme> {
    try {
      return await this.prisma.client.$transaction(async (tx) => {
        const c = await tx.copie.findUnique({ where: { id: copieId } });
        if (!c) throw erreurs.introuvable({ objet: 'Copie' });
        const { epreuve } = await this.ouvrirEpreuve(tx, c.epreuveId, 'SAISIR_NOTE');
        if (epreuve.notesValidees) throw epreuveControlee();
        if (c.annulee) throw copieAnnulee();
        if (await aVuLaCorrespondance(tx, epreuve.id, this.auteur())) throw separation();
        const courante = await tx.noteExamen.findFirst({ where: { copieId }, orderBy: { version: 'desc' } });
        if (d.version !== (courante?.version ?? 0)) throw erreurs.versionPerimee();
        if (courante && !d.motif) throw erreurs.validation({ champ: 'motif', cle: 'erreurs.note.motifCorrection' });
        const presence = d.absent ? ('ABSENT' as const) : ('PRESENT' as const);
        const note = d.absent || d.note == null ? null : new Prisma.Decimal(d.note);
        // Même valeur que la note courante : rien à écrire.
        if (courante?.presence === presence && courante.note?.toFixed(2) === note?.toFixed(2))
          return this.anonyme(c, courante);
        const nouvelle = await tx.noteExamen.create({
          data: {
            copieId,
            version: (courante?.version ?? 0) + 1,
            presence,
            note,
            motif: d.motif ?? null,
            auteurId: this.auteur(),
          },
        });
        await this.rouvrirNotes(tx, epreuve);
        await this.audit.ecrire(tx, {
          action: courante ? 'NOTE_EXAMEN_CORRIGEE' : 'NOTE_EXAMEN_SAISIE',
          objet: 'NoteExamen',
          objetId: nouvelle.id,
          ancienneValeur: courante ? { note: courante.note?.toFixed(2) ?? null, presence: courante.presence } : null,
          nouvelleValeur: { copieId, version: nouvelle.version, note: note?.toFixed(2) ?? null, presence },
          motif: d.motif ?? null,
        });
        return this.anonyme(c, nouvelle);
      });
    } catch (e) {
      if (estDoublon(e)) throw erreurs.versionPerimee(); // saisie simultanée de la même version
      throw e;
    }
  }

  // ── Demandes de correction (RG-57) : contrôles au dépôt et application, dans la transaction de la demande (le
  // service des demandes a pris le verrou de la session et vérifié son état, ses droits et la séparation).

  // Inscription à rattacher à une copie : matricule inscrit dans l'année de la session et candidat à l'épreuve
  // (programme, acquis, une seule copie) ; la copie déjà rattachée à cette inscription ne compte pas.
  async inscriptionPourEnTete(tx: Tx, s: Session, e: Epreuve, c: Copie, matricule: string): Promise<string> {
    const inscription = await tx.inscription.findFirst({
      where: { etudiant: { matricule }, formation: { anneeId: s.anneeId } },
      include: { etudiant: true, formation: FORMATION },
    });
    if (!inscription)
      throw erreurs.regleMetier('erreurs.demandeCorrection.matriculeInconnu', { matricule }, 'matricule');
    if (inscription.id !== c.inscriptionId) await this.verifierCandidat(tx, s, e, inscription);
    return inscription.id;
  }

  // Le numéro proposé est-il libre dans l'épreuve (copies non annulées) ?
  async verifierNumeroLibre(tx: Tx, epreuveId: string, numero: string): Promise<void> {
    const pris = await tx.copie.findFirst({ where: { epreuveId, numeroAnonymat: numero, annulee: false } });
    if (pris) throw this.numeroPris(numero);
  }

  // Correction de l'en-tête (numéro d'anonymat, matricule et rattachement) : nouvelle version de la copie, pointage
  // des associations annulé (RG-31) ; tant que l'épreuve n'est pas contrôlée, la saisie des en-têtes est rouverte
  // (RG-53), comme pour une correction directe. Le journal ne porte que le numéro, jamais l'identité.
  async corrigerEnTeteSurDemande(
    tx: Tx,
    s: Session,
    e: Epreuve,
    c: Copie,
    p: { numeroAnonymat: string; matricule: string },
    motif: string,
  ): Promise<void> {
    const data: Prisma.CopieUncheckedUpdateManyInput = {};
    if (p.numeroAnonymat !== c.numeroAnonymat) {
      await this.verifierNumeroLibre(tx, e.id, p.numeroAnonymat);
      data.numeroAnonymat = p.numeroAnonymat;
    }
    if (p.matricule !== c.matriculeSaisi) {
      const inscriptionId = await this.inscriptionPourEnTete(tx, s, e, c, p.matricule);
      Object.assign(data, {
        matriculeSaisi: p.matricule,
        inscriptionId,
        rattachement: 'RATTACHEE',
        composeSansAutorisation: !(await this.autorise(s, inscriptionId)),
        rattacheeParId: this.auteur(),
        rattacheeLe: new Date(),
        motifRattachement: motif,
      } satisfies Prisma.CopieUncheckedUpdateManyInput);
    }
    try {
      const n = await tx.copie.updateMany({
        where: { id: c.id, version: c.version },
        data: { ...data, version: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
    } catch (err) {
      if (estDoublon(err)) throw data.numeroAnonymat ? this.numeroPris(p.numeroAnonymat) : this.etudiantDejaSaisi();
      throw err;
    }
    if (e.notesValidees) await this.annulerPointage(tx, e, 'ASSOCIATIONS');
    else await this.rouvrirEnTetes(tx, e);
    await this.audit.ecrire(tx, {
      action: 'COPIE_CORRIGEE_SUR_DEMANDE',
      objet: 'Copie',
      objetId: c.id,
      ancienneValeur: { numeroAnonymat: c.numeroAnonymat },
      nouvelleValeur: { numeroAnonymat: p.numeroAnonymat, rattachementModifie: data.inscriptionId !== undefined },
      motif,
    });
  }

  // Correction d'une note d'examen : nouvelle version (invariant 1), pointage des notes annulé (RG-31) ; tant que
  // l'épreuve n'est pas contrôlée, la saisie des notes est rouverte (RG-53).
  async corrigerNoteSurDemande(
    tx: Tx,
    e: Epreuve,
    c: Copie,
    p: { note: string | null; absent: boolean },
    motif: string,
  ): Promise<void> {
    const courante = await tx.noteExamen.findFirst({ where: { copieId: c.id }, orderBy: { version: 'desc' } });
    const presence = p.absent ? ('ABSENT' as const) : ('PRESENT' as const);
    const note = p.absent || p.note === null ? null : new Prisma.Decimal(p.note);
    const nouvelle = await tx.noteExamen.create({
      data: {
        copieId: c.id,
        version: (courante?.version ?? 0) + 1,
        presence,
        note,
        motif,
        auteurId: this.auteur(),
      },
    });
    if (e.notesValidees) await this.annulerPointage(tx, e, 'NOTES');
    else await this.rouvrirNotes(tx, e);
    await this.audit.ecrire(tx, {
      action: 'NOTE_EXAMEN_CORRIGEE',
      objet: 'NoteExamen',
      objetId: nouvelle.id,
      ancienneValeur: courante ? { note: courante.note?.toFixed(2) ?? null, presence: courante.presence } : null,
      nouvelleValeur: { copieId: c.id, version: nouvelle.version, note: note?.toFixed(2) ?? null, presence },
      motif,
    });
  }

  // Épreuve contrôlée : la saisie reste close, seul le pointage de la donnée corrigée est annulé (à refaire avant la
  // levée d'anonymat). Après la levée, le pointage n'a plus d'objet : rien n'est annulé.
  private async annulerPointage(tx: Tx, e: Epreuve, quoi: 'ASSOCIATIONS' | 'NOTES'): Promise<void> {
    const pointe = quoi === 'ASSOCIATIONS' ? e.associationsPointeesLe : e.notesPointeesLe;
    if (e.anonymatLeve || !pointe) return;
    await tx.epreuve.update({
      where: { id: e.id },
      data:
        quoi === 'ASSOCIATIONS'
          ? {
              associationsPointeesLe: null,
              associationsPointeesParId: null,
              referencePointageAssociations: null,
              version: { increment: 1 },
            }
          : { notesPointeesLe: null, notesPointeesParId: null, version: { increment: 1 } },
    });
    await this.audit.ecrire(tx, {
      action: quoi === 'ASSOCIATIONS' ? 'EPREUVE_ASSOCIATIONS_DEPOINTEES' : 'EPREUVE_NOTES_DEPOINTEES',
      objet: 'Epreuve',
      objetId: e.id,
      ancienneValeur: { pointeLe: pointe },
    });
  }

  // ── Outils

  private auteur(): string {
    return contexteCourant()!.utilisateurId!;
  }

  private semestre(s: Session): 1 | 2 {
    return s.semestre === 2 ? 2 : 1;
  }

  private numeroPris(numero: string): ErreurApi {
    return new ErreurApi(409, 'DOUBLON', {
      champ: 'numeroAnonymat',
      cle: 'erreurs.copie.numeroPris',
      params: { numero },
    });
  }

  private etudiantDejaSaisi(): ErreurApi {
    return new ErreurApi(409, 'DOUBLON', { champ: 'matricule', cle: 'erreurs.copie.etudiantDejaSaisi' });
  }

  // Verrou partagé de la session, état vérifié pour l'action, épreuve relue dans la transaction.
  private async ouvrirEpreuve(
    tx: Tx,
    epreuveId: string,
    action: ActionSession,
    version?: number,
  ): Promise<{ session: Session; epreuve: Epreuve }> {
    const avant = await tx.epreuve.findUnique({ where: { id: epreuveId }, select: { sessionId: true } });
    if (!avant) throw erreurs.introuvable({ objet: 'Epreuve' });
    const session = await this.sessions.ouvrir(tx, avant.sessionId, action, { exclusif: false });
    const epreuve = await tx.epreuve.findUniqueOrThrow({ where: { id: epreuveId } });
    if (version !== undefined && version !== epreuve.version) throw erreurs.versionPerimee();
    return { session, epreuve };
  }

  private async ecrireEpreuve(
    id: string,
    action: ActionSession,
    version: number | undefined,
    changement: (tx: Tx, e: Epreuve, s: Session) => Promise<ChangementEpreuve>,
  ): Promise<void> {
    await this.prisma.client.$transaction(async (tx) => {
      const { session, epreuve } = await this.ouvrirEpreuve(tx, id, action, version);
      const { data, audit } = await changement(tx, epreuve, session);
      const n = await tx.epreuve.updateMany({
        where: { id, version: epreuve.version },
        data: { ...data, version: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      await this.audit.ecrire(tx, { ...audit, objet: 'Epreuve', objetId: id });
    });
  }

  private async ecrireCopie(
    copieId: string,
    action: ActionSession,
    version: number | undefined,
    changement: (tx: Tx, c: Copie, e: Epreuve, s: Session) => Promise<ChangementCopie>,
  ): Promise<void> {
    await this.prisma.client.$transaction(async (tx) => {
      const c = await tx.copie.findUnique({ where: { id: copieId } });
      if (!c) throw erreurs.introuvable({ objet: 'Copie' });
      const { session, epreuve } = await this.ouvrirEpreuve(tx, c.epreuveId, action);
      if (c.annulee) throw copieAnnulee();
      if (version !== undefined && version !== c.version) throw erreurs.versionPerimee();
      if (!epreuve.anonymatLeve && (await aSaisiDesNotes(tx, epreuve.id, this.auteur()))) throw separation();
      const { data, audit } = await changement(tx, c, epreuve, session);
      const n = await tx.copie.updateMany({
        where: { id: copieId, version: c.version },
        data: { ...data, version: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      await this.rouvrirEnTetes(tx, epreuve);
      await this.audit.ecrire(tx, { ...audit, objet: 'Copie', objetId: copieId });
    });
  }

  // Une association modifiée rouvre la saisie des en-têtes et annule le pointage des associations (RG-31, RG-53).
  private async rouvrirEnTetes(tx: Tx, e: Epreuve): Promise<void> {
    if (!e.enTetesTerminesLe && !e.associationsPointeesLe) return;
    await tx.epreuve.update({
      where: { id: e.id },
      data: {
        enTetesTerminesLe: null,
        enTetesTerminesParId: null,
        associationsPointeesLe: null,
        associationsPointeesParId: null,
        referencePointageAssociations: null,
        version: { increment: 1 },
      },
    });
    await this.audit.ecrire(tx, {
      action: 'EPREUVE_EN_TETES_ROUVERTS',
      objet: 'Epreuve',
      objetId: e.id,
      ancienneValeur: { enTetesTerminesLe: e.enTetesTerminesLe, associationsPointeesLe: e.associationsPointeesLe },
    });
  }

  // Une note modifiée rouvre la saisie des notes et annule le pointage des notes (RG-31, RG-53).
  private async rouvrirNotes(tx: Tx, e: Epreuve): Promise<void> {
    if (!e.notesTermineesLe && !e.notesPointeesLe) return;
    await tx.epreuve.update({
      where: { id: e.id },
      data: {
        notesTermineesLe: null,
        notesTermineesParId: null,
        notesPointeesLe: null,
        notesPointeesParId: null,
        version: { increment: 1 },
      },
    });
    await this.audit.ecrire(tx, {
      action: 'EPREUVE_NOTES_ROUVERTES',
      objet: 'Epreuve',
      objetId: e.id,
      ancienneValeur: { notesTermineesLe: e.notesTermineesLe, notesPointeesLe: e.notesPointeesLe },
    });
  }

  // Candidat à l'épreuve : matière au programme (RG-19), non acquise (RG-20), programme utilisable, une seule
  // copie par épreuve (RG-18).
  private async verifierCandidat(tx: Tx, s: Session, e: Epreuve, i: InscriptionFormee): Promise<void> {
    const matricule = i.etudiant.matricule;
    const lignes = await tx.ligneProgramme.findMany({
      where: {
        inscriptionId: i.id,
        annulee: false,
        matiere: { code: e.codeMatiere, ue: { semestre: s.semestre, formation: { anneeId: s.anneeId } } },
      },
      include: { matiere: { include: { ue: true } } },
    });
    if (!lignes.length) throw erreurs.regleMetier('erreurs.copie.horsProgramme', { matricule }, 'matricule');
    const acquis = await tx.acquis.findFirst({
      where: {
        etudiantId: i.etudiantId,
        annule: false,
        OR: [{ origine: 'CALCUL' }, { valideParId: { not: null } }],
        AND: [
          {
            OR: [
              { niveau: 'MATIERE', code: e.codeMatiere },
              { niveau: 'UE', code: { in: lignes.map((l) => l.matiere.ue.code) } },
            ],
          },
        ],
      },
    });
    if (acquis || lignes.some((l) => l.dispensee))
      throw new ErreurApi(422, 'MATIERE_ACQUISE', { champ: 'matricule', params: { matricule, code: e.codeMatiere } });
    if (!programmeUtilisable(i))
      throw erreurs.regleMetier('erreurs.copie.programmeNonValide', { matricule }, 'matricule');
    const deja = await tx.copie.findFirst({ where: { epreuveId: e.id, inscriptionId: i.id, annulee: false } });
    if (deja) throw this.etudiantDejaSaisi();
  }

  private async autorise(s: Session, inscriptionId: string): Promise<boolean> {
    const a = await this.autorisations.autorisationsDe(s.anneeId, [inscriptionId], this.semestre(s));
    return a.get(inscriptionId)?.autorise ?? false;
  }

  // Ligne de la grille d'É-11 : validée par le schéma strict (aucun champ d'identité ne peut sortir).
  private anonyme(c: { id: string; numeroAnonymat: string }, n: NoteLue | undefined): CopieAnonyme {
    return CopieAnonymeSchema.parse({
      id: c.id,
      numeroAnonymat: c.numeroAnonymat,
      note: n?.note?.toFixed(2) ?? null,
      absent: n?.presence === 'ABSENT',
      version: n?.version ?? 0,
    });
  }

  private async copieDetaillee(copieId: string): Promise<CopieDetaillee> {
    const c = await this.prisma.client.copie.findUniqueOrThrow({ where: { id: copieId }, include: AVEC_IDENTITE });
    const e = await this.prisma.client.epreuve.findUniqueOrThrow({ where: { id: c.epreuveId } });
    return (await this.detaillees([c], e))[0]!;
  }

  private async detaillees(copies: CopieIdentifiee[], e: Epreuve): Promise<CopieDetaillee[]> {
    const noms = await this.noms(copies.map((c) => c.creeParId));
    const plages = lirePlages(e.intervalles);
    return copies.map((c) => {
      const n = c.notes[0];
      const i = c.inscription;
      return {
        id: c.id,
        numeroAnonymat: c.numeroAnonymat,
        matriculeSaisi: c.matriculeSaisi,
        rattachement: c.rattachement,
        inscriptionId: c.inscriptionId,
        matricule: i?.etudiant.matricule ?? null,
        noms: i?.etudiant.noms ?? null,
        prenoms: i?.etudiant.prenoms ?? null,
        formation: i ? libelleFormation(i.formation) : null,
        composeSansAutorisation: c.composeSansAutorisation,
        horsIntervalle: horsPlage(c.numeroAnonymat, plages, i?.formationId ?? null),
        note: n?.note?.toFixed(2) ?? null,
        absent: n?.presence === 'ABSENT',
        versionNote: n?.version ?? 0,
        annulee: c.annulee,
        motifAnnulation: c.motifAnnulation,
        motifRattachement: c.motifRattachement,
        saisiPar: noms.get(c.creeParId) ?? null,
        saisiLe: c.creeLe.toISOString(),
        version: c.version,
      };
    });
  }

  private async noms(ids: (string | null)[]): Promise<Map<string, string>> {
    const uniques = [...new Set(ids.filter((x): x is string => x !== null))];
    const utilisateurs = await this.prisma.client.utilisateur.findMany({ where: { id: { in: uniques } } });
    return new Map(utilisateurs.map((u) => [u.id, `${u.prenoms} ${u.nom}`.trim()]));
  }

  // Formations qui composent l'épreuve : celles dont la maquette de l'année porte la matière au semestre.
  private formationsDe(tx: Tx, e: Epreuve, s: Session) {
    return tx.formation.findMany({
      where: {
        anneeId: s.anneeId,
        ues: { some: { semestre: s.semestre, matieres: { some: { code: e.codeMatiere } } } },
      },
      include: { niveau: true, filiere: true, specialite: true },
      orderBy: [{ niveau: { ordre: 'asc' } }, { id: 'asc' }],
    });
  }

  private async vueEpreuve(e: Epreuve, s: Session): Promise<EpreuveVue> {
    const db = this.prisma.client;
    const [matiere, formations, inscrits, copies, listeEnTetes, listeNotes] = await Promise.all([
      db.matiere.findUniqueOrThrow({ where: { id: e.matiereId }, include: { ue: true } }),
      this.formationsDe(db, e, s),
      db.ligneProgramme.count({ where: lignesComposant(s.anneeId, s.semestre, e.codeMatiere) }),
      db.copie.findMany({
        where: { epreuveId: e.id },
        include: { ...NOTE_COURANTE, inscription: { select: { formationId: true } } },
      }),
      this.editions.derniereListeControle('LISTE_ANONYMATS', e.id),
      this.editions.derniereListeControle('LISTE_NOTES_ANONYMAT', e.id),
    ]);
    const plages = lirePlages(e.intervalles);
    const actives = copies.filter((c) => !c.annulee);
    const noms = await this.noms([
      e.enTetesTerminesParId,
      e.notesTermineesParId,
      e.notesValideesParId,
      e.associationsPointeesParId,
      e.notesPointeesParId,
      e.presentsSaisisParId,
    ]);
    const trace = (le: Date | null, par: string | null) =>
      le ? { le: le.toISOString(), par: par ? (noms.get(par) ?? null) : null } : null;
    const pointage = (le: Date | null, par: string | null) => trace(le, par) ?? { le: '', par: null };
    return {
      id: e.id,
      sessionId: e.sessionId,
      codeMatiere: e.codeMatiere,
      intitule: matiere.intitule,
      intituleEn: matiere.intituleEn,
      ue: matiere.ue.code,
      semestre: s.semestre,
      formations: formations.map(libelleFormation),
      inscrits,
      compteurs: {
        copies: actives.length,
        notees: actives.filter((c) => c.notes[0]?.presence === 'PRESENT').length,
        absentes: actives.filter((c) => c.notes[0]?.presence === 'ABSENT').length,
        sansNote: actives.filter((c) => !c.notes.length).length,
        annulees: copies.length - actives.length,
        nonRattachees: actives.filter((c) => c.rattachement === 'MATRICULE_INCONNU').length,
        sansAutorisation: actives.filter((c) => c.composeSansAutorisation).length,
        horsIntervalle: actives.filter((c) => horsPlage(c.numeroAnonymat, plages, c.inscription?.formationId ?? null))
          .length,
        presents: e.nombrePresents,
        ecart: ecartPresents(e.nombrePresents, actives.length),
      },
      presents:
        e.nombrePresents === null
          ? null
          : {
              nombre: e.nombrePresents,
              reference: e.referencePresents,
              saisiPar: e.presentsSaisisParId ? (noms.get(e.presentsSaisisParId) ?? null) : null,
              saisiLe: e.presentsSaisisLe?.toISOString() ?? '',
            },
      intervalles: plages.map((p) => ({ ...p, effectif: Number(p.fin) - Number(p.debut) + 1 })),
      enTetesTermines: trace(e.enTetesTerminesLe, e.enTetesTerminesParId),
      notesTerminees: trace(e.notesTermineesLe, e.notesTermineesParId),
      controlee: e.notesValidees ? trace(e.notesValideesLe, e.notesValideesParId) : null,
      associationsPointees: e.associationsPointeesLe
        ? {
            ...pointage(e.associationsPointeesLe, e.associationsPointeesParId),
            reference: e.referencePointageAssociations,
          }
        : null,
      notesPointees: e.notesPointeesLe
        ? { ...pointage(e.notesPointeesLe, e.notesPointeesParId), referenceFicheReport: e.referenceFicheReport }
        : null,
      anonymatLeve: e.anonymatLeve,
      alertes: alertesEpreuve(e.nombrePresents, actives),
      levee: e.anonymatLeve
        ? {
            le: e.anonymatLeveLe?.toISOString() ?? null,
            motif: e.motifLevee,
            alertes: (Array.isArray(e.alertesLevee) ? e.alertesLevee : []) as AlerteEpreuve[],
          }
        : null,
      listesControle: { enTetes: listeEnTetes, notes: listeNotes },
      version: e.version,
    };
  }
}
