// Demandes de correction (RG-57, É-30 ; décision du chef de produit du 18/12/2026). Une donnée d'examen (en-tête
// d'une copie, note d'examen, note de TD) ou de référence (maquette, identité de l'établissement) se corrige sur
// demande motivée, déposée par un compte et traitée par un autre.
// - Droits par objet : section `demandes_correction` de docs/habilitations.yaml (déposer : l'un des droits listés ;
//   traiter : le droit indiqué), jamais un code de profil (invariant 11). Les routes sont ouvertes à tout compte
//   connecté ; le refus est 403 DROIT_INSUFFISANT avec la fonction et le niveau manquants.
// - Examens : dépôt et application tant que la session n'est ni publiée ni verrouillée et qu'aucun PV définitif
//   n'est édité (table des états : DEMANDER_CORRECTION, APPLIQUER_CORRECTION ; 409 ETAT_SESSION_INVALIDE).
//   L'application passe par les services des évaluations et des notes de TD, dans UNE transaction : nouvelle
//   version de la note (motif « Demande DC-… »), copie rattachée à l'inscription du matricule proposé, pointage
//   annulé (RG-31), journal. Appliquée après le calcul : `recalculRequis` (la session est à recalculer, F-27).
// - Maquette et établissement : la scolarité corrige par les écrans existants, puis marque la demande traitée. Le
//   dépôt d'une demande sur l'établissement renvoie en brouillon, dans sa transaction, la version soumise (É-21).
// - Anonymat (invariant 3, RG-39) : une demande de note d'examen désigne la copie par son numéro et sa vue ne porte
//   aucune identité (schéma strict) ; avant la levée, qui a vu la correspondance d'une épreuve ne dépose, ne lit ni
//   ne traite une demande sur ses notes, et qui en a saisi des notes ne dépose, ne lit ni ne traite une demande sur
//   ses en-têtes (403 SEPARATION_ANONYMAT) ; lire ou traiter une demande d'en-tête avant la levée est journalisé
//   comme une consultation de la correspondance.
// - Quatre yeux : celui qui traite (applique, marque traitée, refuse) n'est ni le demandeur ni l'auteur de la donnée
//   corrigée (422 REGLE_METIER, erreurs.validation.memeAuteur).
import { Injectable } from '@nestjs/common';
import {
  DemandeCorrectionSchema,
  type DemandeCorrection as DemandeVue,
  type DemandeCorrectionCreation,
  type DemandesCorrectionRequete,
  type ObjetDemandeCorrection,
} from '@fseg/contrats';
import {
  Prisma,
  type Copie,
  type DemandeCorrection,
  type Epreuve,
  type EtatSession,
  type Session,
  type TypeDocument,
} from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import {
  aSaisiDesNotes,
  aVuLaCorrespondance,
  CORRESPONDANCE_CONSULTEE,
  NOTE_COURANTE,
} from '../evaluations/copies.regles.js';
import { EtablissementService } from '../etablissement/etablissement.service.js';
import { EvaluationsService } from '../evaluations/evaluations.service.js';
import { NotesTdService, type MatiereTdComplete } from '../notes-td/notes-td.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ActionSession } from '../sessions/sessions.etats.js';
import { SessionsService } from '../sessions/sessions.service.js';

type Tx = Prisma.TransactionClient;
type Valeurs = Record<string, string | null>;

// Verrou consultatif de la numérotation DC-AAAA-NNNN (cf. journal : …001, références des éditions : …002).
const VERROU_NUMEROS = 7_202_612_003n;
const AUTOMATIQUES: readonly ObjetDemandeCorrection[] = ['EN_TETE', 'NOTE_EXAMEN', 'NOTE_TD'];
const EXAMEN: readonly ObjetDemandeCorrection[] = ['EN_TETE', 'NOTE_EXAMEN'];
// États après le calcul : une correction appliquée impose un nouveau calcul (F-27).
const APRES_CALCUL: readonly EtatSession[] = ['CALCULEE', 'PV_PROVISOIRE', 'DELIBEREE'];
// PV de la session : l'un d'eux édité en définitif clôt les demandes de correction.
const PV: TypeDocument[] = [
  'RESULTATS_MATIERE',
  'PV_UE',
  'PV_RECAPITULATIF',
  'PV_SYNTHESE_SEMESTRIELLE',
  'PV_SYNTHESE_GENERALE',
  'PV_RECAPITULATIF_CYCLE',
];

const texte = (d: Prisma.Decimal | null | undefined) => d?.toFixed(2) ?? null;
// Mêmes valeurs, quel que soit l'ordre des clés (le JSONB de PostgreSQL ne le conserve pas).
const memesValeurs = (a: Valeurs | null, b: Valeurs | null) =>
  a === null || b === null
    ? a === b
    : Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k]);
const separation = () => new ErreurApi(403, 'SEPARATION_ANONYMAT');
const dejaTraitee = () => new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.demandeCorrection.dejaTraitee' });
const identique = () => erreurs.regleMetier('erreurs.demandeCorrection.identique');
const memeAuteur = (objet: ObjetDemandeCorrection) => erreurs.regleMetier('erreurs.validation.memeAuteur', { objet });

// Donnée visée par une demande, relue dans la transaction.
interface Cible {
  session: Session | null;
  epreuve?: Epreuve;
  copie?: Copie;
  matiere?: MatiereTdComplete;
  valeurActuelle: Valeurs | null;
  auteurs: (string | null)[]; // auteurs de la donnée corrigée (quatre yeux)
}

@Injectable()
export class DemandesCorrectionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly habilitations: HabilitationsService,
    private readonly sessions: SessionsService,
    private readonly evaluations: EvaluationsService,
    private readonly notesTd: NotesTdService,
    private readonly etablissement: EtablissementService,
  ) {}

  // ── Dépôt

  async deposer(d: DemandeCorrectionCreation): Promise<DemandeVue> {
    const id = await this.prisma.client.$transaction(async (tx) => {
      const moi = this.auteur();
      let cible: Cible;
      let valeurProposee: Valeurs;
      const refs: Partial<Record<'epreuveId' | 'copieId' | 'matiereId' | 'inscriptionId' | 'cible', string>> = {};
      if (d.objet === 'EN_TETE' || d.objet === 'NOTE_EXAMEN') {
        this.exigerDepot(d.objet);
        const copie = await this.copieDesignee(tx, d);
        cible = await this.cibleExamen(tx, d.objet, copie, 'DEMANDER_CORRECTION');
        const c = cible.copie!;
        refs.epreuveId = c.epreuveId;
        refs.copieId = c.id;
        if (d.objet === 'EN_TETE') {
          valeurProposee = {
            numeroAnonymat: d.nouveauNumeroAnonymat ?? c.numeroAnonymat,
            matricule: d.matricule ?? c.matriculeSaisi,
          };
          if (valeurProposee.numeroAnonymat === c.numeroAnonymat && valeurProposee.matricule === c.matriculeSaisi)
            throw identique();
          if (valeurProposee.numeroAnonymat !== c.numeroAnonymat)
            await this.evaluations.verifierNumeroLibre(tx, c.epreuveId, valeurProposee.numeroAnonymat!);
          if (valeurProposee.matricule !== c.matriculeSaisi)
            await this.evaluations.inscriptionPourEnTete(
              tx,
              cible.session!,
              cible.epreuve!,
              c,
              valeurProposee.matricule!,
            );
        } else {
          if (!cible.valeurActuelle)
            throw erreurs.regleMetier('erreurs.demandeCorrection.sansNote', undefined, 'copieId');
          valeurProposee = {
            note: d.absent || d.note == null ? null : new Prisma.Decimal(d.note).toFixed(2),
            presence: d.absent ? 'ABSENT' : 'PRESENT',
          };
          if (this.memesNotes(valeurProposee, cible.valeurActuelle)) throw identique();
        }
      } else if (d.objet === 'NOTE_TD') {
        const m = await this.notesTd.matiere(tx, d.matiereId);
        await this.exigerDepotTd(m);
        cible = await this.cibleTd(tx, m, d.inscriptionId, 'DEMANDER_CORRECTION');
        if (!cible.valeurActuelle)
          throw erreurs.regleMetier('erreurs.demandeCorrection.sansNote', undefined, 'inscriptionId');
        const courante = (await this.notesTd.courantes(tx, m.id, [d.inscriptionId])).get(d.inscriptionId)!;
        const l = this.notesTd.controler(m, await this.notesTd.bornes(m.ue.formation.anneeId), courante, {
          presenceParticipation: d.presenceParticipation,
          controleContinu: d.controleContinu,
          motif: d.motif,
        });
        if (!l.changement) throw identique();
        valeurProposee = {
          presenceParticipation: texte(l.presence),
          controleContinu: texte(l.cc),
          total: texte(l.total),
        };
        refs.matiereId = m.id;
        refs.inscriptionId = d.inscriptionId;
      } else {
        this.exigerDepot(d.objet);
        cible = { session: null, valeurActuelle: null, auteurs: [] };
        valeurProposee = { texte: d.valeurProposee };
        refs.cible = d.cible;
      }
      const demande = await tx.demandeCorrection.create({
        data: {
          numero: await this.numero(tx),
          objet: d.objet,
          sessionId: cible.session?.id ?? null,
          ...refs,
          valeurActuelle: cible.valeurActuelle ?? Prisma.DbNull,
          valeurProposee,
          motif: d.motif,
          pieceReference: d.pieceReference ?? null,
          demandeParId: moi,
        },
      });
      // Le journal ne porte ni matricule ni valeur d'une copie : l'objet et sa référence suffisent.
      await this.audit.ecrire(tx, {
        action: 'DEMANDE_CORRECTION_DEPOSEE',
        objet: 'DemandeCorrection',
        objetId: demande.id,
        nouvelleValeur: {
          numero: demande.numero,
          objet: d.objet,
          epreuveId: refs.epreuveId ?? null,
          copieId: refs.copieId ?? null,
          matiereId: refs.matiereId ?? null,
        },
        motif: d.motif,
      });
      if (d.objet === 'ETABLISSEMENT') await this.etablissement.renvoyerSoumise(tx, demande);
      return demande.id;
    });
    return this.lire(id);
  }

  // ── Lecture

  // Demandes que le compte a déposées, plus celles dont il peut traiter l'objet ; séparation appliquée épreuve par
  // épreuve avant la levée d'anonymat.
  async lister(r: DemandesCorrectionRequete): Promise<DemandeVue[]> {
    const moi = this.auteur();
    const traitables = this.objetsTraitables();
    const demandes = await this.prisma.client.demandeCorrection.findMany({
      where: {
        ...(r.statut ? { statut: r.statut } : {}),
        ...(r.objet ? { objet: r.objet } : {}),
        ...(r.epreuve ? { epreuveId: r.epreuve } : {}),
        ...(r.matiere ? { matiereId: r.matiere } : {}),
        ...(r.mien ? { demandeParId: moi } : { OR: [{ demandeParId: moi }, { objet: { in: traitables } }] }),
      },
      orderBy: [{ demandeLe: 'desc' }, { numero: 'desc' }],
      take: 500,
    });
    const visibles: DemandeCorrection[] = [];
    for (const d of demandes) if ((await this.refusLecture(d)) === null) visibles.push(d);
    await this.journaliserConsultations(visibles);
    return this.vues(visibles);
  }

  async consulter(id: string): Promise<DemandeVue> {
    const d = await this.demande(this.prisma.client, id);
    const refus = await this.refusLecture(d);
    if (refus) throw refus;
    await this.journaliserConsultations([d]);
    return (await this.vues([d]))[0]!;
  }

  // ── Traitement

  // Application par le serveur (en-tête, note d'examen, note de TD), dans une seule transaction.
  async appliquer(id: string, version: number, motif?: string): Promise<DemandeVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const d = await this.ouvrirTraitement(tx, id, version);
      if (!AUTOMATIQUES.includes(d.objet))
        throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.demandeCorrection.nonAutomatique' });
      const cible = await this.cibleDe(tx, d, 'APPLIQUER_CORRECTION');
      this.exigerAutreAuteur(d, cible);
      if (!memesValeurs(cible.valeurActuelle, d.valeurActuelle as Valeurs | null))
        throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.demandeCorrection.donneeModifiee' });
      const p = d.valeurProposee as Valeurs;
      const motifNote = `Demande ${d.numero} : ${d.motif}`;
      if (d.objet === 'EN_TETE')
        await this.evaluations.corrigerEnTeteSurDemande(
          tx,
          cible.session!,
          cible.epreuve!,
          cible.copie!,
          { numeroAnonymat: p.numeroAnonymat!, matricule: p.matricule! },
          motifNote,
        );
      else if (d.objet === 'NOTE_EXAMEN')
        await this.evaluations.corrigerNoteSurDemande(
          tx,
          cible.epreuve!,
          cible.copie!,
          { note: p.note ?? null, absent: p.presence === 'ABSENT' },
          motifNote,
        );
      else await this.appliquerTd(tx, d, p, motifNote);
      const recalculRequis = cible.session !== null && APRES_CALCUL.includes(cible.session.etat);
      await this.clore(tx, d, 'APPLIQUEE', motif, { recalculRequis });
    });
    return this.lire(id);
  }

  // Maquette et établissement : la correction est faite par les écrans existants ; la demande est marquée traitée.
  async traiter(id: string, version: number, motif?: string): Promise<DemandeVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const d = await this.ouvrirTraitement(tx, id, version);
      if (AUTOMATIQUES.includes(d.objet))
        throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.demandeCorrection.automatique' });
      this.exigerAutreAuteur(d, { session: null, valeurActuelle: null, auteurs: [] });
      await this.clore(tx, d, 'TRAITEE', motif);
    });
    return this.lire(id);
  }

  // Refus motivé, à tout moment tant que la demande est en attente (même session publiée : la demande est close).
  async refuser(id: string, version: number, motif: string): Promise<DemandeVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const d = await this.ouvrirTraitement(tx, id, version);
      if (EXAMEN.includes(d.objet) && (await this.separe(tx, d.objet, d.epreuveId!))) throw separation();
      this.exigerAutreAuteur(d, { session: null, valeurActuelle: null, auteurs: await this.auteursDonnee(tx, d) });
      await this.clore(tx, d, 'REFUSEE', motif);
    });
    return this.lire(id);
  }

  // Annulation par le demandeur seul, tant que la demande est en attente.
  async annuler(id: string, version: number): Promise<DemandeVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const d = await this.demandeVerrouillee(tx, id);
      if (d.demandeParId !== this.auteur())
        throw new ErreurApi(403, 'DROIT_INSUFFISANT', { cle: 'erreurs.demandeCorrection.demandeurSeul' });
      if (d.statut !== 'EN_ATTENTE') throw dejaTraitee();
      if (d.version !== version) throw erreurs.versionPerimee();
      await this.clore(tx, d, 'ANNULEE', undefined, { parDemandeur: true });
    });
    return this.lire(id);
  }

  // ── Droits

  private profils(): string[] {
    return contexteCourant()?.profils ?? [];
  }

  private auteur(): string {
    return contexteCourant()!.utilisateurId!;
  }

  private objetsTraitables(): ObjetDemandeCorrection[] {
    return this.habilitations
      .objetsDemandeCorrection()
      .filter((o) => this.habilitations.peutTraiterCorrection(this.profils(), o));
  }

  private exigerDepot(objet: ObjetDemandeCorrection): void {
    if (this.habilitations.peutDemanderCorrection(this.profils(), objet)) return;
    const premier = this.habilitations.regleDemandeCorrection(objet).demander[0];
    throw erreurs.droitInsuffisant({ ...premier, objet });
  }

  // Note de TD : périmètre et condition des droits (ENS sur ses matières, si le jeu de règles l'y autorise, Q13).
  private async exigerDepotTd(m: MatiereTdComplete): Promise<void> {
    const droits = this.habilitations.regleDemandeCorrection('NOTE_TD').demander;
    for (const d of droits) if (await this.notesTd.peut(m, d.fonction, d.niveau)) return;
    throw erreurs.droitInsuffisant({ ...droits[0], objet: 'NOTE_TD' });
  }

  private exigerTraitement(objet: ObjetDemandeCorrection): void {
    if (this.habilitations.peutTraiterCorrection(this.profils(), objet)) return;
    const t = this.habilitations.regleDemandeCorrection(objet).traiter;
    throw erreurs.droitInsuffisant({ ...t, objet });
  }

  // Quatre yeux : ni le demandeur, ni l'auteur de la donnée corrigée.
  private exigerAutreAuteur(d: DemandeCorrection, cible: Cible): void {
    const moi = this.auteur();
    if (d.demandeParId === moi || cible.auteurs.includes(moi)) throw memeAuteur(d.objet);
  }

  // Refus de lecture d'une demande : ni demandeur ni droit de traitement (403), ou séparation (RG-39).
  private async refusLecture(d: DemandeCorrection): Promise<ErreurApi | null> {
    const moi = this.auteur();
    if (d.demandeParId !== moi && !this.habilitations.peutTraiterCorrection(this.profils(), d.objet)) {
      const t = this.habilitations.regleDemandeCorrection(d.objet).traiter;
      return erreurs.droitInsuffisant({ ...t, objet: d.objet });
    }
    if (EXAMEN.includes(d.objet) && d.epreuveId && (await this.separe(this.prisma.client, d.objet, d.epreuveId)))
      return separation();
    return null;
  }

  // Séparation (RG-39) avant la levée : note d'examen ↔ correspondance consultée ; en-tête ↔ notes saisies.
  private async separe(tx: Tx, objet: ObjetDemandeCorrection, epreuveId: string): Promise<boolean> {
    const e = await tx.epreuve.findUniqueOrThrow({ where: { id: epreuveId }, select: { anonymatLeve: true } });
    if (e.anonymatLeve) return false;
    return objet === 'NOTE_EXAMEN'
      ? aVuLaCorrespondance(tx, epreuveId, this.auteur())
      : aSaisiDesNotes(tx, epreuveId, this.auteur());
  }

  // Lire une demande d'en-tête avant la levée, c'est voir une correspondance anonymat ↔ matricule : journalisé (une
  // fois par épreuve), comme la vue complète des copies.
  private async journaliserConsultations(demandes: DemandeCorrection[]): Promise<void> {
    const epreuves = new Set(demandes.filter((d) => d.objet === 'EN_TETE' && d.epreuveId).map((d) => d.epreuveId!));
    for (const epreuveId of epreuves) await this.consultation(this.prisma.client, epreuveId, null);
  }

  private async consultation(db: Tx, epreuveId: string, tx: Tx | null): Promise<void> {
    const e = await db.epreuve.findUniqueOrThrow({ where: { id: epreuveId }, select: { anonymatLeve: true } });
    if (e.anonymatLeve || (await aVuLaCorrespondance(db, epreuveId, this.auteur()))) return;
    const entree = { action: CORRESPONDANCE_CONSULTEE, objet: 'Epreuve', objetId: epreuveId };
    if (tx) await this.audit.ecrire(tx, entree);
    else await this.audit.ecrireSeul(entree);
  }

  // ── Cibles

  private async copieDesignee(
    tx: Tx,
    d: { copieId?: string; epreuveId?: string; numeroAnonymat?: string },
  ): Promise<Copie> {
    const c = d.copieId
      ? await tx.copie.findUnique({ where: { id: d.copieId } })
      : await tx.copie.findFirst({
          where: { epreuveId: d.epreuveId!, numeroAnonymat: d.numeroAnonymat!, annulee: false },
        });
    if (!c) throw erreurs.introuvable({ objet: 'Copie' });
    return c;
  }

  // Copie d'une demande d'examen : verrou partagé et état de la session (si `action`), PV définitif, copie non
  // annulée, séparation, valeur actuelle et auteur.
  private async cibleExamen(
    tx: Tx,
    objet: ObjetDemandeCorrection,
    copie: Copie,
    action: ActionSession,
  ): Promise<Cible> {
    const avant = await tx.epreuve.findUniqueOrThrow({ where: { id: copie.epreuveId } });
    const session = await this.ouvrirSession(tx, avant.sessionId, action);
    const epreuve = await tx.epreuve.findUniqueOrThrow({ where: { id: copie.epreuveId } });
    const c = await tx.copie.findUniqueOrThrow({ where: { id: copie.id }, include: NOTE_COURANTE });
    if (c.annulee) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.copie.annulee' });
    if (await this.separe(tx, objet, epreuve.id)) throw separation();
    if (objet === 'EN_TETE') {
      await this.consultation(tx, epreuve.id, tx);
      return {
        session,
        epreuve,
        copie: c,
        valeurActuelle: { numeroAnonymat: c.numeroAnonymat, matricule: c.matriculeSaisi },
        auteurs: [c.creeParId],
      };
    }
    const n = c.notes[0];
    return {
      session,
      epreuve,
      copie: c,
      valeurActuelle: n ? { note: texte(n.note), presence: n.presence } : null,
      auteurs: n ? [n.auteurId] : [],
    };
  }

  // Note de TD : session normale du semestre (si créée) vérifiée, étudiant au programme, note courante.
  private async cibleTd(tx: Tx, m: MatiereTdComplete, inscriptionId: string, action: ActionSession): Promise<Cible> {
    const s = await this.notesTd.sessionDe(tx, m);
    const session = s ? await this.ouvrirSession(tx, s.id, action) : null;
    await this.notesTd.verifierEtudiant(tx, m, inscriptionId);
    const n = (await this.notesTd.courantes(tx, m.id, [inscriptionId])).get(inscriptionId);
    return {
      session,
      matiere: m,
      valeurActuelle: n
        ? {
            presenceParticipation: texte(n.presenceParticipation),
            controleContinu: texte(n.controleContinu),
            total: texte(n.total),
          }
        : null,
      auteurs: n ? [n.auteurId] : [],
    };
  }

  // Auteurs de la donnée visée, sans autre contrôle (refus d'une demande).
  private async auteursDonnee(tx: Tx, d: DemandeCorrection): Promise<string[]> {
    if (d.objet === 'EN_TETE') return [(await tx.copie.findUniqueOrThrow({ where: { id: d.copieId! } })).creeParId];
    const n =
      d.objet === 'NOTE_EXAMEN'
        ? await tx.noteExamen.findFirst({ where: { copieId: d.copieId! }, orderBy: { version: 'desc' } })
        : d.objet === 'NOTE_TD'
          ? await tx.noteTd.findFirst({
              where: { matiereId: d.matiereId!, inscriptionId: d.inscriptionId! },
              orderBy: { version: 'desc' },
            })
          : null;
    return n ? [n.auteurId] : [];
  }

  private async cibleDe(tx: Tx, d: DemandeCorrection, action: ActionSession): Promise<Cible> {
    if (d.objet === 'NOTE_TD')
      return this.cibleTd(tx, await this.notesTd.matiere(tx, d.matiereId!), d.inscriptionId!, action);
    const copie = await tx.copie.findUniqueOrThrow({ where: { id: d.copieId! } });
    return this.cibleExamen(tx, d.objet, copie, action);
  }

  // Verrou partagé de la session, état vérifié (table des états), aucun PV définitif édité.
  private async ouvrirSession(tx: Tx, sessionId: string, action: ActionSession): Promise<Session> {
    const s = await this.sessions.ouvrir(tx, sessionId, action, { exclusif: false });
    const pv = await tx.documentEdite.findFirst({
      where: { type: { in: PV }, definitif: true, parametres: { path: ['session'], equals: sessionId } },
      select: { id: true },
    });
    if (pv)
      throw new ErreurApi(409, 'ETAT_SESSION_INVALIDE', {
        cle: 'erreurs.demandeCorrection.pvDefinitif',
        params: { action, etat: s.etat, pvDefinitif: true },
      });
    return s;
  }

  // Note de TD : écriture par le service des notes de TD (verrou de la matière, bornes, fin de saisie rouverte) ;
  // la nouvelle version est validée si la matière l'est (correction après validation, F-18 V).
  private async appliquerTd(tx: Tx, d: DemandeCorrection, p: Valeurs, motif: string): Promise<void> {
    const { m, saisie } = await this.notesTd.ouvrirEcriture(tx, d.matiereId!, 'APPLIQUER_CORRECTION', false);
    const courante = (await this.notesTd.courantes(tx, m.id, [d.inscriptionId!])).get(d.inscriptionId!)!;
    await this.notesTd.ecrireNote(
      tx,
      m,
      saisie,
      await this.notesTd.bornes(m.ue.formation.anneeId),
      {
        inscriptionId: d.inscriptionId!,
        presenceParticipation: m.modeTd === 'CC_SEUL' ? undefined : p.presenceParticipation,
        controleContinu: p.controleContinu,
        version: courante.version,
        motif,
      },
      { validee: saisie.valideeLe !== null },
    );
  }

  // ── Écriture

  private async demande(db: Tx, id: string): Promise<DemandeCorrection> {
    const d = await db.demandeCorrection.findUnique({ where: { id } });
    if (!d) throw erreurs.introuvable({ objet: 'DemandeCorrection' });
    return d;
  }

  // Ligne verrouillée (FOR UPDATE) : deux traitements simultanés ne s'appliquent jamais tous deux.
  private async demandeVerrouillee(tx: Tx, id: string): Promise<DemandeCorrection> {
    await tx.$queryRaw`SELECT id FROM demande_correction WHERE id = ${id} FOR UPDATE`;
    return this.demande(tx, id);
  }

  private async ouvrirTraitement(tx: Tx, id: string, version: number): Promise<DemandeCorrection> {
    const d = await this.demandeVerrouillee(tx, id);
    this.exigerTraitement(d.objet);
    if (d.statut !== 'EN_ATTENTE') throw dejaTraitee();
    if (d.version !== version) throw erreurs.versionPerimee();
    return d;
  }

  private async clore(
    tx: Tx,
    d: DemandeCorrection,
    statut: 'APPLIQUEE' | 'TRAITEE' | 'REFUSEE' | 'ANNULEE',
    motif: string | undefined,
    o: { recalculRequis?: boolean; parDemandeur?: boolean } = {},
  ): Promise<void> {
    const n = await tx.demandeCorrection.updateMany({
      where: { id: d.id, version: d.version, statut: 'EN_ATTENTE' },
      data: {
        statut,
        traiteParId: this.auteur(),
        traiteLe: new Date(),
        motifDecision: motif ?? null,
        recalculRequis: o.recalculRequis ?? false,
        version: { increment: 1 },
      },
    });
    if (n.count === 0) throw erreurs.versionPerimee();
    await this.audit.ecrire(tx, {
      action: `DEMANDE_CORRECTION_${statut}`,
      objet: 'DemandeCorrection',
      objetId: d.id,
      ancienneValeur: { statut: d.statut },
      nouvelleValeur: { numero: d.numero, statut, recalculRequis: o.recalculRequis ?? false },
      motif: motif ?? null,
    });
  }

  // Numéro DC-AAAA-NNNN, attribué sous verrou consultatif (deux dépôts simultanés n'ont jamais le même).
  private async numero(tx: Tx): Promise<string> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU_NUMEROS})`;
    const prefixe = `DC-${new Date().getUTCFullYear()}-`;
    const dernier = await tx.demandeCorrection.findFirst({
      where: { numero: { startsWith: prefixe } },
      orderBy: { numero: 'desc' },
      select: { numero: true },
    });
    return `${prefixe}${String(Number(dernier?.numero.slice(prefixe.length) ?? '0') + 1).padStart(4, '0')}`;
  }

  private memesNotes(a: Valeurs, b: Valeurs): boolean {
    const n = (v: string | null | undefined) => (v == null ? null : Number(v).toFixed(2));
    return a.presence === b.presence && n(a.note) === n(b.note);
  }

  // ── Vues

  private async lire(id: string): Promise<DemandeVue> {
    return (await this.vues([await this.demande(this.prisma.client, id)]))[0]!;
  }

  // Vue validée par le schéma strict. Note d'examen : numéro d'anonymat et note seulement. En-tête : le matricule
  // actuel n'est montré qu'au droit de contrôle (F-20 V) ou à l'auteur de l'en-tête.
  private async vues(demandes: DemandeCorrection[]): Promise<DemandeVue[]> {
    const db = this.prisma.client;
    const moi = this.auteur();
    const profils = this.profils();
    const [copies, epreuves, matieres, noms] = await Promise.all([
      db.copie.findMany({ where: { id: { in: this.ids(demandes, 'copieId') } } }),
      db.epreuve.findMany({ where: { id: { in: this.ids(demandes, 'epreuveId') } } }),
      db.matiere.findMany({ where: { id: { in: this.ids(demandes, 'matiereId') } } }),
      this.noms(demandes.flatMap((d) => [d.demandeParId, d.traiteParId])),
    ]);
    const copie = new Map(copies.map((c) => [c.id, c]));
    const epreuve = new Map(epreuves.map((e) => [e.id, e]));
    const matiere = new Map(matieres.map((m) => [m.id, m]));
    const controle = this.habilitations.autorise(profils, 'F-20', 'V');
    return demandes.map((d) => {
      const c = d.copieId ? copie.get(d.copieId) : undefined;
      const enAttente = d.statut === 'EN_ATTENTE';
      const traitant =
        enAttente && d.demandeParId !== moi && this.habilitations.peutTraiterCorrection(profils, d.objet);
      const automatique = AUTOMATIQUES.includes(d.objet);
      let actuelle = d.valeurActuelle as Valeurs | null;
      if (d.objet === 'EN_TETE' && actuelle && !controle && c?.creeParId !== moi)
        actuelle = { ...actuelle, matricule: null };
      return DemandeCorrectionSchema.parse({
        id: d.id,
        numero: d.numero,
        objet: d.objet,
        statut: d.statut,
        sessionId: d.sessionId,
        epreuveId: d.epreuveId,
        copieId: d.copieId,
        matiereId: d.matiereId,
        inscriptionId: d.objet === 'NOTE_TD' ? d.inscriptionId : null,
        codeMatiere:
          (d.epreuveId ? epreuve.get(d.epreuveId)?.codeMatiere : undefined) ??
          (d.matiereId ? matiere.get(d.matiereId)?.code : undefined) ??
          null,
        numeroAnonymat: c?.numeroAnonymat ?? null,
        cible: d.cible,
        valeurActuelle: actuelle,
        valeurProposee: d.valeurProposee as Valeurs,
        motif: d.motif,
        pieceReference: d.pieceReference,
        recalculRequis: d.recalculRequis,
        demandePar: noms.get(d.demandeParId) ?? null,
        demandeLe: d.demandeLe.toISOString(),
        traitePar: d.traiteParId ? (noms.get(d.traiteParId) ?? null) : null,
        traiteLe: d.traiteLe?.toISOString() ?? null,
        motifDecision: d.motifDecision,
        actions: {
          annuler: enAttente && d.demandeParId === moi,
          appliquer: traitant && automatique,
          traiter: traitant && !automatique,
          refuser: traitant,
        },
        version: d.version,
      });
    });
  }

  private ids(demandes: DemandeCorrection[], champ: 'copieId' | 'epreuveId' | 'matiereId'): string[] {
    return [...new Set(demandes.map((d) => d[champ]).filter((x): x is string => x !== null))];
  }

  private async noms(ids: (string | null)[]): Promise<Map<string, string>> {
    const uniques = [...new Set(ids.filter((x): x is string => x !== null))];
    if (!uniques.length) return new Map();
    const u = await this.prisma.client.utilisateur.findMany({ where: { id: { in: uniques } } });
    return new Map(u.map((x) => [x.id, `${x.prenoms} ${x.nom}`.trim()]));
  }
}
