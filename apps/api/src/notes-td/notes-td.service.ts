// Notes de TD (I2-03 ; É-09 ; F-16 à F-19 ; RG-01, RG-07, RG-20, RG-40, RG-51, RG-53 ; regles-de-gestion § 5).
// - Nominatives (RG-07) : la grille porte matricule, noms et prénoms ; les étudiants sont ceux dont le programme
//   utilisable porte la matière (RG-19), hors matière acquise ou dispensée (RG-20).
// - Chaque écriture crée une nouvelle version (invariant 1) ; la grille s'enregistre cellule par cellule : remplir une
//   cellule vide ne demande pas de motif, modifier ou effacer une valeur saisie en exige un. Bornes du jeu de règles
//   en vigueur (RG-01) ; note de TD calculée par `calculerNoteTd` (packages/calcul).
// - Session normale du semestre : saisie, import et fin de saisie tant qu'elle n'est pas au moins ANONYMAT_LEVE,
//   validation jusqu'à ANONYMAT_LEVE (sessions.etats.ts) ; sans session créée, aucun contrôle d'état.
// - État de la matière (`saisie_td`) : fin de saisie (RG-53, effacée par toute écriture ultérieure) et validation par
//   le responsable des examens ; après validation, seul RE corrige (F-18 V, motif), la matière reste validée.
// - Concurrence : verrou consultatif de la matière (partagé pour une note, exclusif pour la fin de saisie et la
//   validation) ; `version` lue de la note et de l'état de saisie (409 VERSION_PERIMEE).
// - Périmètre ENS (F-16, « matieres ») : affectation VALIDEE en cours sur la matière (RG-40) ; son droit d'écriture
//   n'existe que si la condition de habilitations.yaml est remplie (`saisieTdParEnseignant`, Q13).
import { Injectable } from '@nestjs/common';
import { calculerNoteTd, Decimal } from '@fseg/calcul';
import type { GrilleNotesTd, LigneNoteTd, ListeMatieresTdRequete, MatiereTd, VersionNoteTd } from '@fseg/contrats';
import { Prisma, type NoteTd, type SaisieTd, type Session } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { traduire } from '../commun/i18n.js';
import type { NiveauDroit } from '../comptes/droits.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { affectationEnCours } from '../enseignants/perimetre.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { INSCRIPTION_PROGRAMME_UTILISABLE, libelleFormation } from '../parcours/programme.regles.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { estPermise, type ActionSession } from '../sessions/sessions.etats.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { conditionRemplie } from './notes-td.regles.js';

type Tx = Prisma.TransactionClient;

const VERROU_NOTES_TD = 72_027; // espace des verrous consultatifs des matières (notes de TD)
const FORMATION = { include: { niveau: true, filiere: true, specialite: true } } as const;
const MATIERE = {
  include: {
    ue: { include: { formation: { include: { niveau: true, filiere: true, specialite: true, annee: true } } } },
    saisieTd: true,
  },
} satisfies Prisma.MatiereDefaultArgs;
export type MatiereTdComplete = Prisma.MatiereGetPayload<typeof MATIERE>;
export type InscritTd = Prisma.InscriptionGetPayload<{ include: { etudiant: true; formation: typeof FORMATION } }>;

export interface BornesTd {
  presenceMax: number;
  controleContinuMax: number;
  ccSeulMax: number;
}

// Écriture d'une ligne : champ absent = inchangé, null = effacé.
export interface EcritureNoteTd {
  inscriptionId: string;
  presenceParticipation?: string | null;
  controleContinu?: string | null;
  version: number; // version lue (0 : aucune note)
  motif?: string | null;
  lotImportId?: string;
}

// Valeurs d'une ligne à écrire, après contrôle (bornes, motif) ; `changement` false : identique à la courante.
export interface LigneControlee {
  presence: Prisma.Decimal | null;
  cc: Prisma.Decimal | null;
  total: Prisma.Decimal | null;
  correction: boolean;
  changement: boolean;
}

const matiereValidee = () => new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.notesTd.matiereValidee' });
const estDoublon = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
const texte = (d: Prisma.Decimal | null | undefined) => d?.toFixed(2) ?? null;
const egal = (a: Prisma.Decimal | null, b: Prisma.Decimal | null) => (a === null ? b === null : b !== null && a.eq(b));

@Injectable()
export class NotesTdService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
    private readonly sessions: SessionsService,
    private readonly habilitations: HabilitationsService,
  ) {}

  // ── Lecture

  // GET /notes-td (F-16 L) : matières avec TD de l'année (sélecteur d'É-09), limitées au périmètre ENS.
  async lister(r: ListeMatieresTdRequete): Promise<MatiereTd[]> {
    const annee = await this.annees.anneeOuOuverte(r.annee);
    const perimetres = this.habilitations.perimetres(this.profils(), 'F-16', 'L');
    if (perimetres !== null && !perimetres.has('matieres')) return [];
    const matieres = await this.prisma.client.matiere.findMany({
      where: {
        avecTd: true,
        poidsTd: { gt: 0 },
        ue: {
          formation: { anneeId: annee.id, ...(r.formation ? { id: r.formation } : {}) },
          ...(r.semestre ? { semestre: r.semestre } : {}),
        },
        ...(perimetres === null ? {} : { affectations: { some: this.affectationEnCours() } }),
      },
      ...MATIERE,
      orderBy: [{ ue: { semestre: 'asc' } }, { ue: { code: 'asc' } }, { code: 'asc' }],
    });
    const noms = await this.noms(matieres.flatMap((m) => [m.saisieTd?.termineeParId, m.saisieTd?.valideeParId]));
    return Promise.all(
      matieres.map(async (m) => {
        const inscrits = await this.inscrits(this.prisma.client, m);
        const notes = await this.courantes(
          this.prisma.client,
          m.id,
          inscrits.map((i) => i.id),
        );
        return {
          id: m.id,
          code: m.code,
          intitule: m.intitule,
          intituleEn: m.intituleEn,
          ue: m.ue.code,
          semestre: m.ue.semestre,
          formation: libelleFormation(m.ue.formation),
          formationId: m.ue.formationId,
          modeTd: m.modeTd,
          compteurs: this.compteurs(inscrits, notes),
          terminee: this.trace(m.saisieTd?.termineeLe, m.saisieTd?.termineeParId, noms),
          validee: this.trace(m.saisieTd?.valideeLe, m.saisieTd?.valideeParId, noms),
        };
      }),
    );
  }

  // GET /matieres/{id}/notes-td (F-16 L) : grille d'É-09.
  async grille(matiereId: string): Promise<GrilleNotesTd> {
    const db = this.prisma.client;
    const m = await this.matiere(db, matiereId);
    await this.exiger(m, 'F-16', 'L');
    const bornes = await this.bornes(m.ue.formation.anneeId);
    const [inscrits, session, affectations] = await Promise.all([
      this.inscrits(db, m),
      this.sessionDe(db, m),
      db.affectationEnseignement.findMany({
        where: { matiereId, statut: 'VALIDEE', dateFin: null, role: { in: ['RESPONSABLE', 'CHARGE_TD'] } },
        include: { enseignant: true },
        orderBy: { dateDebut: 'asc' },
      }),
    ]);
    const notes = await this.courantes(
      db,
      matiereId,
      inscrits.map((i) => i.id),
    );
    const s = m.saisieTd;
    const noms = await this.noms([s?.termineeParId, s?.valideeParId, ...[...notes.values()].map((n) => n.auteurId)]);
    const compteurs = this.compteurs(inscrits, notes);
    const etat = session?.etat;
    const permis = (a: ActionSession) => etat === undefined || estPermise(a, etat);
    const ouverte = m.ue.formation.annee.statut !== 'CLOTUREE';
    const validee = Boolean(s?.valideeLe);
    const langue = contexteCourant()?.langue ?? 'FR';
    const raisons: { code: string; params?: Record<string, unknown> }[] = [];
    if (validee) raisons.push({ code: 'DEJA_VALIDEE' });
    if (!inscrits.length) raisons.push({ code: 'AUCUN_ETUDIANT' });
    if (compteurs.manquants > 0) raisons.push({ code: 'NOTES_MANQUANTES', params: { manquants: compteurs.manquants } });
    if (!validee && !s?.termineeLe) raisons.push({ code: 'SAISIE_NON_TERMINEE' });
    if (!permis('VALIDER_NOTES_TD')) raisons.push({ code: 'ETAT_SESSION', params: { etat } });
    if (!ouverte) raisons.push({ code: 'ANNEE_CLOTUREE' });
    const re = this.habilitations.autorise(this.profils(), 'F-18', 'V');
    const nom = (e: { nom: string; prenoms: string }) => `${e.prenoms} ${e.nom}`.trim();
    const responsable = affectations.find((a) => a.role === 'RESPONSABLE');
    return {
      matiere: {
        id: m.id,
        code: m.code,
        intitule: m.intitule,
        intituleEn: m.intituleEn,
        ue: { code: m.ue.code, intitule: m.ue.intitule },
        semestre: m.ue.semestre,
        formation: libelleFormation(m.ue.formation),
        annee: { id: m.ue.formation.anneeId, libelle: m.ue.formation.annee.libelle },
        modeTd: m.modeTd,
        bornes:
          m.modeTd === 'CC_SEUL'
            ? { presenceMax: null, controleContinuMax: bornes.ccSeulMax }
            : { presenceMax: bornes.presenceMax, controleContinuMax: bornes.controleContinuMax },
      },
      enseignants: {
        responsable: responsable ? nom(responsable.enseignant) : null,
        chargesTd: [...new Set(affectations.filter((a) => a.role === 'CHARGE_TD').map((a) => nom(a.enseignant)))],
      },
      session: session ? { id: session.id, etat: session.etat, modeCalcul: session.modeCalcul } : null,
      etat: {
        statut: validee ? 'VALIDEE' : 'EN_SAISIE',
        terminee: this.trace(s?.termineeLe, s?.termineeParId, noms),
        validee: this.trace(s?.valideeLe, s?.valideeParId, noms),
        version: s?.version ?? 0,
      },
      droits: {
        saisir: ouverte && !validee && permis('SAISIR_NOTE_TD') && (await this.peut(m, 'F-16', 'E')),
        importer: ouverte && !validee && permis('IMPORTER_NOTES_TD') && (await this.peut(m, 'F-17', 'E')),
        terminer: ouverte && permis('TERMINER_NOTES_TD') && (await this.peut(m, 'F-16', 'E')),
        valider: re && raisons.length === 0,
        corrigerApresValidation: ouverte && re && validee && permis('CORRIGER_NOTE_TD_VALIDEE'),
      },
      raisonsNonValidable: raisons.map((r) => ({
        code: r.code,
        message: traduire(`notesTd.raisons.${r.code}`, langue, r.params ?? {}),
      })),
      compteurs,
      lignes: inscrits.map((i) => this.ligne(i, notes.get(i.id), noms)),
    };
  }

  // GET /matieres/{id}/notes-td/{inscriptionId}/historique (F-16 L) : versions, auteurs, motifs (critère 3).
  async historique(matiereId: string, inscriptionId: string): Promise<VersionNoteTd[]> {
    const m = await this.matiere(this.prisma.client, matiereId);
    await this.exiger(m, 'F-16', 'L');
    const versions = await this.prisma.client.noteTd.findMany({
      where: { matiereId, inscriptionId },
      orderBy: { version: 'asc' },
    });
    const noms = await this.noms(versions.map((v) => v.auteurId));
    return versions.map((v) => ({
      version: v.version,
      presenceParticipation: texte(v.presenceParticipation),
      controleContinu: texte(v.controleContinu),
      total: texte(v.total),
      motif: v.motif,
      auteur: noms.get(v.auteurId) ?? null,
      le: v.creeLe.toISOString(),
      validee: v.validee,
      importee: v.lotImportId !== null,
    }));
  }

  // ── Écritures

  // PUT /matieres/{id}/notes-td/{inscriptionId} (F-16 E) : saisie ou correction avant validation.
  async saisir(matiereId: string, d: EcritureNoteTd): Promise<LigneNoteTd> {
    return this.ecrireLigne(matiereId, d, 'SAISIR_NOTE_TD');
  }

  // PUT /matieres/{id}/notes-td (F-16 E) : plusieurs lignes en une transaction (bouton « Enregistrer » d'É-09,
  // recette 6.8-a). Tout ou rien : chaque ligne garde son contrôle de version (une ligne modifiée entre-temps par un
  // autre compte renvoie 409 VERSION_PERIMEE) ; l'erreur d'une ligne nomme son matricule.
  async saisirLot(matiereId: string, lignes: EcritureNoteTd[]): Promise<LigneNoteTd[]> {
    try {
      await this.prisma.client.$transaction(
        async (tx) => {
          const { m, saisie } = await this.ouvrirEcriture(tx, matiereId, 'SAISIR_NOTE_TD', false);
          await this.exiger(m, 'F-16', 'E');
          if (saisie.valideeLe) throw matiereValidee();
          const bornes = await this.bornes(m.ue.formation.anneeId);
          for (const d of lignes) {
            try {
              await this.verifierEtudiant(tx, m, d.inscriptionId);
              await this.ecrireNote(tx, m, saisie, bornes, d, { validee: false });
            } catch (e) {
              throw await this.erreurDeLigne(tx, e, d.inscriptionId);
            }
          }
        },
        { maxWait: 10_000, timeout: 120_000 },
      );
    } catch (e) {
      if (estDoublon(e)) throw erreurs.versionPerimee(); // saisie simultanée de la même version
      throw e;
    }
    const ids = lignes.map((d) => d.inscriptionId);
    const db = this.prisma.client;
    const [inscriptions, notes] = await Promise.all([
      db.inscription.findMany({ where: { id: { in: ids } }, include: { etudiant: true, formation: FORMATION } }),
      this.courantes(db, matiereId, ids),
    ]);
    const noms = await this.noms([...notes.values()].map((n) => n.auteurId));
    const parId = new Map(inscriptions.map((i) => [i.id, i]));
    return ids.map((id) => this.ligne(parId.get(id)!, notes.get(id), noms));
  }

  // POST /matieres/{id}/notes-td/{inscriptionId}/corriger (F-18 V) : correction motivée après validation ; la
  // nouvelle version est validée, la matière reste validée et la liste est à réimprimer (RG-53).
  async corriger(matiereId: string, d: EcritureNoteTd): Promise<LigneNoteTd> {
    return this.ecrireLigne(matiereId, d, 'CORRIGER_NOTE_TD_VALIDEE');
  }

  // POST /matieres/{id}/notes-td/terminer (F-16 E) : « Terminer la saisie » (RG-53). La clôture est enregistrée ;
  // la liste des notes de TD (E-04) est imprimée par le service des éditions (gabarit NOTES_TD, I2-09).
  async terminer(matiereId: string, version?: number): Promise<GrilleNotesTd> {
    await this.prisma.client.$transaction(async (tx) => {
      const { m, saisie } = await this.ouvrirEcriture(tx, matiereId, 'TERMINER_NOTES_TD', true);
      await this.exiger(m, 'F-16', 'E');
      if (version !== undefined && version !== saisie.version) throw erreurs.versionPerimee();
      const inscrits = await this.inscrits(tx, m);
      const compteurs = this.compteurs(
        inscrits,
        await this.courantes(
          tx,
          m.id,
          inscrits.map((i) => i.id),
        ),
      );
      // RG-53 (décision de l'utilisateur du 29/12/2026, recette 6.10-a) : la saisie ne se termine que complète.
      if (compteurs.manquants > 0)
        throw erreurs.regleMetier('erreurs.notesTd.terminerManquantes', { manquants: compteurs.manquants });
      await this.majSaisie(tx, saisie, { termineeLe: new Date(), termineeParId: this.auteur() });
      await this.audit.ecrire(tx, {
        action: 'NOTES_TD_TERMINEES',
        objet: 'Matiere',
        objetId: m.id,
        nouvelleValeur: compteurs,
      });
    });
    return this.grille(matiereId);
  }

  // POST /matieres/{id}/notes-td/valider (F-18 V) : toutes les notes saisies, saisie terminée (liste imprimée).
  async valider(matiereId: string, version?: number): Promise<GrilleNotesTd> {
    await this.prisma.client.$transaction(async (tx) => {
      const { m, saisie } = await this.ouvrirEcriture(tx, matiereId, 'VALIDER_NOTES_TD', true);
      if (version !== undefined && version !== saisie.version) throw erreurs.versionPerimee();
      if (saisie.valideeLe) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.notesTd.dejaValidee' });
      const inscrits = await this.inscrits(tx, m);
      if (!inscrits.length) throw erreurs.regleMetier('erreurs.notesTd.aucunEtudiant');
      const notes = await this.courantes(
        tx,
        m.id,
        inscrits.map((i) => i.id),
      );
      const { manquants, etudiants } = this.compteurs(inscrits, notes);
      if (manquants > 0) throw erreurs.regleMetier('erreurs.notesTd.manquantes', { manquants });
      if (!saisie.termineeLe) throw erreurs.regleMetier('erreurs.notesTd.nonTerminee');
      // Quatre yeux (F-18) : refusée à l'auteur de l'une des notes validées (version courante de chaque ligne).
      this.habilitations.exigerAutreAuteur(
        'F-18',
        [...notes.values()].map((n) => n.auteurId),
      );
      await tx.noteTd.updateMany({
        where: { id: { in: [...notes.values()].map((n) => n.id) } },
        data: { validee: true, valideeParId: this.auteur() },
      });
      await this.majSaisie(tx, saisie, { valideeLe: new Date(), valideeParId: this.auteur() });
      await this.audit.ecrire(tx, {
        action: 'NOTES_TD_VALIDEES',
        objet: 'Matiere',
        objetId: m.id,
        nouvelleValeur: { etudiants },
      });
    });
    return this.grille(matiereId);
  }

  // ── Outils partagés avec l'import NOTES_TD (imports/notes-td.ts)

  async matiere(db: Tx, id: string): Promise<MatiereTdComplete> {
    const m = await db.matiere.findUnique({ where: { id }, ...MATIERE });
    if (!m) throw erreurs.introuvable({ objet: 'Matiere' });
    if (!m.avecTd || m.poidsTd === 0) throw erreurs.regleMetier('erreurs.notesTd.sansTd');
    return m;
  }

  async bornes(anneeId: string): Promise<BornesTd> {
    const jeu = await this.annees.jeuReglesEnVigueur(anneeId);
    if (!jeu) throw erreurs.regleMetier('erreurs.autorisations.sansJeuRegles');
    return jeu.parametres.td;
  }

  // Étudiants de la grille : programme utilisable portant la matière (RG-19), hors dispense et hors acquis (RG-20).
  async inscrits(db: Tx, m: MatiereTdComplete): Promise<InscritTd[]> {
    const lignes = await db.ligneProgramme.findMany({
      where: { matiereId: m.id, annulee: false, dispensee: false, inscription: INSCRIPTION_PROGRAMME_UTILISABLE },
      include: { inscription: { include: { etudiant: true, formation: FORMATION } } },
    });
    const acquis = await this.acquis(
      db,
      m,
      lignes.map((l) => l.inscription.etudiantId),
    );
    return lignes
      .map((l) => l.inscription)
      .filter((i) => !acquis.has(i.etudiantId))
      .sort(
        (a, b) =>
          a.etudiant.noms.localeCompare(b.etudiant.noms, 'fr') ||
          a.etudiant.prenoms.localeCompare(b.etudiant.prenoms, 'fr') ||
          a.etudiant.matricule.localeCompare(b.etudiant.matricule),
      );
  }

  // Étudiants ayant acquis la matière ou son UE (acquis calculé, ou historique validé) : RG-20.
  async acquis(db: Tx, m: MatiereTdComplete, etudiantIds: string[]): Promise<Set<string>> {
    if (!etudiantIds.length) return new Set();
    const acquis = await db.acquis.findMany({
      where: {
        etudiantId: { in: etudiantIds },
        annule: false,
        OR: [{ origine: 'CALCUL' }, { valideParId: { not: null } }],
        AND: [
          {
            OR: [
              { niveau: 'MATIERE', code: m.code },
              { niveau: 'UE', code: m.ue.code },
            ],
          },
        ],
      },
      select: { etudiantId: true },
    });
    return new Set(acquis.map((a) => a.etudiantId));
  }

  // Version courante de chaque ligne : la plus haute.
  async courantes(db: Tx, matiereId: string, inscriptionIds: string[]): Promise<Map<string, NoteTd>> {
    if (!inscriptionIds.length) return new Map();
    const notes = await db.noteTd.findMany({
      where: { matiereId, inscriptionId: { in: inscriptionIds } },
      orderBy: [{ inscriptionId: 'asc' }, { version: 'desc' }],
      distinct: ['inscriptionId'],
    });
    return new Map(notes.map((n) => [n.inscriptionId, n]));
  }

  // Droit sur une fonction pour cette matière : au moins un profil qui l'accorde, dans son périmètre et dont la
  // condition est remplie (condition appliquée aux écritures seulement : ENS lit ses matières, Q13).
  async peut(m: MatiereTdComplete, fonction: string, niveau: NiveauDroit): Promise<boolean> {
    for (const profil of this.profils()) {
      if (!this.habilitations.autorise([profil], fonction, niveau)) continue;
      const { perimetre, condition } = this.habilitations.restriction(profil, fonction);
      if (condition && niveau !== 'L') {
        const jeu = await this.annees.jeuReglesEnVigueur(m.ue.formation.anneeId);
        if (!conditionRemplie(condition, (jeu?.parametres as Record<string, unknown> | undefined) ?? null)) continue;
      }
      if (perimetre !== null && !(await this.dansPerimetre(perimetre, m.id))) continue;
      return true;
    }
    return false;
  }

  async exiger(m: MatiereTdComplete, fonction: string, niveau: NiveauDroit): Promise<void> {
    if (!(await this.peut(m, fonction, niveau))) throw erreurs.droitInsuffisant({ fonction, niveau });
  }

  // Ouvre une écriture sur la matière : année non close, état de la session vérifié (verrou partagé), verrou de la
  // matière (exclusif pour les actions sur toute la matière), état de saisie relu (créé au besoin).
  async ouvrirEcriture(
    tx: Tx,
    matiereId: string,
    action: ActionSession,
    exclusif: boolean,
  ): Promise<{ m: MatiereTdComplete; saisie: SaisieTd }> {
    const m = await this.matiere(tx, matiereId);
    if (m.ue.formation.annee.statut === 'CLOTUREE')
      throw erreurs.regleMetier('erreurs.notesTd.anneeCloturee', { annee: m.ue.formation.annee.libelle });
    const session = await this.sessionDe(tx, m);
    if (session) await this.sessions.ouvrir(tx, session.id, action, { exclusif: false });
    if (exclusif) await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU_NOTES_TD}::int, hashtext(${matiereId}))`;
    else await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(${VERROU_NOTES_TD}::int, hashtext(${matiereId}))`;
    await tx.saisieTd.createMany({ data: [{ matiereId }], skipDuplicates: true });
    const saisie = await tx.saisieTd.findUniqueOrThrow({ where: { matiereId } });
    return { m, saisie };
  }

  // Contrôle d'une ligne (bornes RG-01, motif, note de TD) sans rien écrire : partagé par la saisie et l'import.
  controler(
    m: Pick<MatiereTdComplete, 'modeTd'>,
    bornes: BornesTd,
    courante: Pick<NoteTd, 'presenceParticipation' | 'controleContinu'> | undefined,
    d: Pick<EcritureNoteTd, 'presenceParticipation' | 'controleContinu' | 'motif'>,
  ): LigneControlee {
    const lire = (v: string | null | undefined, avant: Prisma.Decimal | null | undefined) =>
      v === undefined ? (avant ?? null) : v === null ? null : new Prisma.Decimal(v);
    const ccSeul = m.modeTd === 'CC_SEUL';
    if (ccSeul && d.presenceParticipation != null)
      throw erreurs.regleMetier('erreurs.notesTd.presenceSansObjet', undefined, 'presenceParticipation');
    const presence = ccSeul ? null : lire(d.presenceParticipation, courante?.presenceParticipation);
    const cc = lire(d.controleContinu, courante?.controleContinu);
    const maxCc = ccSeul ? bornes.ccSeulMax : bornes.controleContinuMax;
    if (presence?.gt(bornes.presenceMax))
      throw erreurs.regleMetier('erreurs.notesTd.maximum', { max: bornes.presenceMax }, 'presenceParticipation');
    if (cc?.gt(maxCc)) throw erreurs.regleMetier('erreurs.notesTd.maximum', { max: maxCc }, 'controleContinu');
    const avantP = courante?.presenceParticipation ?? null;
    const avantC = courante?.controleContinu ?? null;
    // Correction : une valeur déjà saisie est modifiée ou effacée (remplir une cellule vide n'en est pas une).
    const correction = (avantP !== null && !egal(avantP, presence)) || (avantC !== null && !egal(avantC, cc));
    if (correction && !d.motif) throw erreurs.validation({ champ: 'motif', cle: 'erreurs.notesTd.motifCorrection' });
    const complete = cc !== null && (ccSeul || presence !== null);
    const verdict = complete
      ? calculerNoteTd(
          { presence: presence === null ? null : new Decimal(presence.toString()), cc: new Decimal(cc.toString()) },
          m.modeTd,
          { td: bornes },
        )
      : null;
    const total = verdict?.ok ? new Prisma.Decimal(verdict.valeur.toString()) : null;
    return { presence, cc, total, correction, changement: !egal(avantP, presence) || !egal(avantC, cc) };
  }

  // Écrit la nouvelle version d'une ligne contrôlée (version lue vérifiée), rouvre la saisie terminée (RG-53), fige
  // le jeu de règles de l'année dès la première note (RG-45 § 6) et journalise. Renvoie null si rien ne change.
  async ecrireNote(
    tx: Tx,
    m: MatiereTdComplete,
    saisie: SaisieTd,
    bornes: BornesTd,
    d: EcritureNoteTd,
    o: { validee: boolean },
  ): Promise<NoteTd | null> {
    const courante = await tx.noteTd.findFirst({
      where: { matiereId: m.id, inscriptionId: d.inscriptionId },
      orderBy: { version: 'desc' },
    });
    if (d.version !== (courante?.version ?? 0)) throw erreurs.versionPerimee();
    // Correction après validation (F-18 V) : quatre yeux, pas par l'auteur de la note corrigée.
    if (o.validee && courante) this.habilitations.exigerAutreAuteur('F-18', [courante.auteurId]);
    const l = this.controler(m, bornes, courante ?? undefined, d);
    if (!l.changement) return null;
    const auteur = this.auteur();
    const nouvelle = await tx.noteTd.create({
      data: {
        inscriptionId: d.inscriptionId,
        matiereId: m.id,
        version: (courante?.version ?? 0) + 1,
        presenceParticipation: l.presence,
        controleContinu: l.cc,
        total: l.total,
        motif: d.motif ?? null,
        validee: o.validee,
        valideeParId: o.validee ? auteur : null,
        auteurId: auteur,
        lotImportId: d.lotImportId ?? null,
      },
    });
    await this.majSaisie(tx, saisie, {});
    if (!courante)
      await tx.jeuRegles.updateMany({
        where: { anneeId: m.ue.formation.anneeId, statut: 'VALIDE', fige: false, dateEffet: { lte: new Date() } },
        data: { fige: true },
      });
    await this.audit.ecrire(tx, {
      action: l.correction ? 'NOTE_TD_CORRIGEE' : 'NOTE_TD_SAISIE',
      objet: 'NoteTd',
      objetId: nouvelle.id,
      ancienneValeur: courante
        ? {
            presenceParticipation: texte(courante.presenceParticipation),
            controleContinu: texte(courante.controleContinu),
            total: texte(courante.total),
          }
        : null,
      nouvelleValeur: {
        inscriptionId: d.inscriptionId,
        matiereId: m.id,
        version: nouvelle.version,
        presenceParticipation: texte(l.presence),
        controleContinu: texte(l.cc),
        total: texte(l.total),
        validee: o.validee,
        lotImportId: d.lotImportId ?? null,
      },
      motif: d.motif ?? null,
    });
    return nouvelle;
  }

  // Met à jour l'état de saisie ; une écriture de note efface la fin de saisie (RG-53). La version de l'état de
  // saisie n'est vérifiée que pour la fin de saisie et la validation (verrou exclusif) : une écriture de note se
  // contente de l'incrémenter, la concurrence d'une ligne se réglant par la version de sa note. Sinon deux lignes
  // différentes enregistrées en même temps se périmaient l'une l'autre (recette 6.8-a).
  async majSaisie(
    tx: Tx,
    s: SaisieTd,
    data: Partial<Pick<SaisieTd, 'termineeLe' | 'termineeParId' | 'valideeLe' | 'valideeParId'>>,
  ): Promise<void> {
    if (!('termineeLe' in data) && !('valideeLe' in data)) return this.majSaisieParNote(tx, s);
    const n = await tx.saisieTd.updateMany({
      where: { id: s.id, version: s.version },
      data: { ...data, version: { increment: 1 } },
    });
    if (n.count === 0) throw erreurs.versionPerimee();
    Object.assign(s, data, { version: s.version + 1 });
  }

  // Écriture d'une note : rouvre la saisie terminée (une seule fois, même si plusieurs lignes s'écrivent en même
  // temps : la condition est relue sous le verrou de la ligne) et incrémente la version sans la vérifier.
  private async majSaisieParNote(tx: Tx, s: SaisieTd): Promise<void> {
    const rouverte = await tx.saisieTd.updateMany({
      where: { id: s.id, termineeLe: { not: null } },
      data: { termineeLe: null, termineeParId: null },
    });
    const maj = await tx.saisieTd.update({ where: { id: s.id }, data: { version: { increment: 1 } } });
    if (rouverte.count > 0)
      await this.audit.ecrire(tx, {
        action: 'NOTES_TD_ROUVERTES',
        objet: 'Matiere',
        objetId: s.matiereId,
        ancienneValeur: { termineeLe: s.termineeLe },
      });
    Object.assign(s, { termineeLe: maj.termineeLe, termineeParId: maj.termineeParId, version: maj.version });
  }

  ligne(i: InscritTd, n: NoteTd | undefined, noms: Map<string, string>): LigneNoteTd {
    return {
      inscriptionId: i.id,
      matricule: i.etudiant.matricule,
      noms: i.etudiant.noms,
      prenoms: i.etudiant.prenoms,
      formation: libelleFormation(i.formation),
      presenceParticipation: texte(n?.presenceParticipation),
      controleContinu: texte(n?.controleContinu),
      total: texte(n?.total),
      version: n?.version ?? 0,
      validee: n?.validee ?? false,
      saisiPar: n ? (noms.get(n.auteurId) ?? null) : null,
      saisiLe: n?.creeLe.toISOString() ?? null,
    };
  }

  // ── Interne

  private async ecrireLigne(
    matiereId: string,
    d: EcritureNoteTd,
    action: 'SAISIR_NOTE_TD' | 'CORRIGER_NOTE_TD_VALIDEE',
  ): Promise<LigneNoteTd> {
    const apresValidation = action === 'CORRIGER_NOTE_TD_VALIDEE';
    try {
      await this.prisma.client.$transaction(async (tx) => {
        const { m, saisie } = await this.ouvrirEcriture(tx, matiereId, action, false);
        if (!apresValidation) await this.exiger(m, 'F-16', 'E');
        if (apresValidation && !saisie.valideeLe)
          throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.notesTd.nonValidee' });
        if (!apresValidation && saisie.valideeLe) throw matiereValidee();
        await this.verifierEtudiant(tx, m, d.inscriptionId);
        await this.ecrireNote(tx, m, saisie, await this.bornes(m.ue.formation.anneeId), d, {
          validee: apresValidation,
        });
      });
    } catch (e) {
      if (estDoublon(e)) throw erreurs.versionPerimee(); // saisie simultanée de la même version
      throw e;
    }
    return this.ligneLue(matiereId, d.inscriptionId);
  }

  // L'étudiant suit la matière : programme utilisable (RG-19), matière ni acquise ni dispensée (RG-20).
  async verifierEtudiant(tx: Tx, m: MatiereTdComplete, inscriptionId: string): Promise<void> {
    const ligne = await tx.ligneProgramme.findFirst({
      where: { matiereId: m.id, inscriptionId, annulee: false, inscription: INSCRIPTION_PROGRAMME_UTILISABLE },
      include: { inscription: { include: { etudiant: true } } },
    });
    if (!ligne) throw erreurs.regleMetier('erreurs.notesTd.horsProgramme', undefined, 'inscriptionId');
    const { matricule } = ligne.inscription.etudiant;
    if (ligne.dispensee || (await this.acquis(tx, m, [ligne.inscription.etudiantId])).size)
      throw new ErreurApi(422, 'MATIERE_ACQUISE', {
        champ: 'inscriptionId',
        cle: 'erreurs.notesTd.matiereAcquise',
        params: { matricule, code: m.code },
      });
  }

  // Erreur d'une ligne d'un lot : même statut et même code, message précédé du matricule de la ligne. Une erreur de
  // la base (transaction interrompue) repart telle quelle.
  private async erreurDeLigne(tx: Tx, e: unknown, inscriptionId: string): Promise<unknown> {
    if (!(e instanceof ErreurApi)) return e;
    const i = await tx.inscription.findUnique({ where: { id: inscriptionId }, include: { etudiant: true } });
    const langue = contexteCourant()?.langue ?? 'FR';
    return new ErreurApi(e.statut, e.code, {
      champ: e.options.champ,
      cle: 'erreurs.notesTd.ligne',
      params: {
        ...e.options.params,
        inscriptionId,
        matricule: i?.etudiant.matricule ?? inscriptionId,
        detail: traduire(e.cle, langue, e.options.params ?? {}),
      },
      details: e.options.details,
    });
  }

  private async ligneLue(matiereId: string, inscriptionId: string): Promise<LigneNoteTd> {
    const i = await this.prisma.client.inscription.findUniqueOrThrow({
      where: { id: inscriptionId },
      include: { etudiant: true, formation: FORMATION },
    });
    const n = (await this.courantes(this.prisma.client, matiereId, [inscriptionId])).get(inscriptionId);
    return this.ligne(i, n, await this.noms([n?.auteurId]));
  }

  sessionDe(db: Tx, m: MatiereTdComplete): Promise<Session | null> {
    return db.session.findUnique({
      where: {
        anneeId_semestre_type: { anneeId: m.ue.formation.anneeId, semestre: m.ue.semestre, type: 'NORMALE' },
      },
    });
  }

  private affectationEnCours(): Prisma.AffectationEnseignementWhereInput {
    return affectationEnCours(this.auteur());
  }

  // Périmètre « matieres » (ENS) : une affectation validée en cours sur la matière (RG-40). Tout autre périmètre
  // est inconnu de cette fonction : refusé.
  private async dansPerimetre(perimetre: string, matiereId: string): Promise<boolean> {
    if (perimetre !== 'matieres') return false;
    const n = await this.prisma.client.affectationEnseignement.count({
      where: { matiereId, ...this.affectationEnCours() },
    });
    return n > 0;
  }

  private compteurs(inscrits: InscritTd[], notes: Map<string, NoteTd>) {
    const saisis = inscrits.filter((i) => notes.get(i.id)?.total != null).length;
    return { etudiants: inscrits.length, saisis, manquants: inscrits.length - saisis };
  }

  private trace(le: Date | null | undefined, par: string | null | undefined, noms: Map<string, string>) {
    return le ? { le: le.toISOString(), par: par ? (noms.get(par) ?? null) : null } : null;
  }

  private async noms(ids: (string | null | undefined)[]): Promise<Map<string, string>> {
    const uniques = [...new Set(ids.filter((x): x is string => typeof x === 'string'))];
    if (!uniques.length) return new Map();
    const utilisateurs = await this.prisma.client.utilisateur.findMany({ where: { id: { in: uniques } } });
    return new Map(utilisateurs.map((u) => [u.id, `${u.prenoms} ${u.nom}`.trim()]));
  }

  private profils(): string[] {
    return contexteCourant()?.profils ?? [];
  }

  private auteur(): string {
    return contexteCourant()!.utilisateurId!;
  }
}
