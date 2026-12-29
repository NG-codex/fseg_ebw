// Inscription annuelle (F-11) et situation financière d'une inscription (F-14, É-07). La situation est calculée
// à la volée à partir des paiements VALIDES (RG-08, RG-09, RG-24), des frais de l'année (RG-52), des moratoires
// (RG-29) et des résultats retenus (RG-30) ; l'historique couvre toutes les années de l'étudiant (RG-42).
import { Injectable } from '@nestjs/common';
import type {
  AnnulationEnAttente,
  InscriptionCreation,
  JeuRegles,
  Paiement,
  RappelReinscription,
  SituationFinanciere,
} from '@fseg/contrats';
import { montantsRecuDroits } from '@fseg/calcul';
import type { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { estNouvelEtudiant, evaluerAutorisation } from './autorisations.service.js';

const FORMATION = { include: { annee: true, niveau: true, filiere: true, specialite: true } } as const;
type FormationDetaillee = Prisma.FormationGetPayload<typeof FORMATION>;
type PaiementLu = Prisma.PaiementGetPayload<object>;

export const libelleFormation = (f: Pick<FormationDetaillee, 'niveau' | 'filiere' | 'specialite'>): string =>
  `${f.niveau.code} ${f.specialite?.code ?? f.filiere.code}`;

// Somme des droits universitaires VALIDES (une demande d'annulation non validée compte encore, É-07).
export const droitsPayes = (paiements: Pick<PaiementLu, 'nature' | 'statut' | 'montant'>[]): number =>
  paiements
    .filter((p) => p.statut === 'VALIDE' && p.nature === 'DROITS_UNIVERSITAIRES')
    .reduce((s, p) => s + p.montant, 0);

// Forme de l'API d'un paiement.
export function vuePaiement(p: PaiementLu, annee: string): Paiement {
  return {
    id: p.id,
    inscriptionId: p.inscriptionId,
    annee,
    nature: p.nature,
    tranche: p.tranche,
    montant: p.montant,
    numeroRecu: p.numeroRecu,
    banque: p.banque,
    datePaiement: p.datePaiement.toISOString().slice(0, 10),
    codeQr: p.codeQr,
    statut: p.statut,
    annulationEnAttente: p.statut === 'VALIDE' && p.annulationDemandeeLe !== null,
    motifAnnulation: p.motifAnnulation,
    motifRefusAnnulation: p.motifRefusAnnulation,
    motifDepassement: p.motifDepassement,
    certifieLe: p.certifieLe?.toISOString() ?? null,
    certifieParNom: p.certifieParNom,
    creeLe: p.creeLe.toISOString(),
    version: p.version,
  };
}

@Injectable()
export class InscriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
  ) {}

  // Jeu de règles en vigueur pour l'année d'une inscription ; pour une année reprise sans jeu de règles (arriéré
  // d'une année antérieure, RG-42), celui de l'année ouverte ; 422 si aucun (les seuils ne sont pas définis).
  async regles(anneeId: string): Promise<JeuRegles> {
    const jeu =
      (await this.annees.jeuReglesEnVigueur(anneeId)) ??
      (await this.annees.jeuReglesEnVigueur((await this.annees.anneeOuOuverte()).id));
    if (!jeu) throw erreurs.regleMetier('erreurs.autorisations.sansJeuRegles');
    return jeu.parametres;
  }

  // Inscription d'un étudiant existant pour l'année ouverte (réinscription d'un ancien ; les nouveaux viennent de
  // la préinscription ou de l'import). Unique par étudiant et par année (409 DOUBLON). Le statut REDOUBLANT ou
  // PASSAGE_CONDITIONNEL est enregistré tel quel : le programme se génère et se valide dans É-22 (I1-12).
  async creer(d: InscriptionCreation): Promise<SituationFinanciere> {
    const etudiant = await this.prisma.client.etudiant.findUnique({ where: { id: d.etudiantId } });
    if (!etudiant) throw erreurs.introuvable({ objet: 'Etudiant' });
    // RG-43 (proposée) : pas de nouvelle inscription d'un matricule bloqué.
    if (etudiant.bloque) throw erreurs.regleMetier('erreurs.inscription.etudiantBloque', undefined, 'etudiantId');
    const formation = await this.prisma.client.formation.findUnique({ where: { id: d.formationId }, ...FORMATION });
    if (!formation || formation.annee.statut !== 'OUVERTE')
      throw erreurs.regleMetier('erreurs.inscription.formationFermee', undefined, 'formationId');
    // Contrôlé avant l'écriture : sans règles d'évaluation, la situation renvoyée échouerait après l'inscription.
    await this.regles(formation.anneeId);

    const anneeLibelle = formation.annee.libelle;
    const existante = await this.prisma.client.inscription.findUnique({
      where: { etudiantId_anneeLibelle: { etudiantId: etudiant.id, anneeLibelle } },
      include: { formation: FORMATION },
    });
    if (existante) throw this.dejaInscrit(anneeLibelle, libelleFormation(existante.formation));

    // RG-52 : un nouvel étudiant a payé ses frais médicaux avec le bordereau de préinscription (dossier validé) ;
    // un ancien les paie à l'inscription (reçu FRAIS_MEDICAUX).
    const dossierValide =
      estNouvelEtudiant(etudiant.matricule, anneeLibelle) &&
      (await this.prisma.client.dossierPreinscription.count({ where: { etudiantId: etudiant.id, statut: 'VALIDE' } })) >
        0;
    const fraisMedicaux = dossierValide ? 'PAYES_PREINSCRIPTION' : 'NON_PAYES';

    const id = await this.prisma.client.$transaction(async (tx) => {
      const i = await tx.inscription.create({
        data: { etudiantId: etudiant.id, formationId: formation.id, anneeLibelle, statut: d.statut, fraisMedicaux },
      });
      await this.audit.ecrire(tx, {
        action: 'INSCRIPTION_CREEE',
        objet: 'Inscription',
        objetId: i.id,
        nouvelleValeur: {
          etudiantId: etudiant.id,
          formationId: formation.id,
          anneeLibelle,
          statut: d.statut,
          fraisMedicaux,
        },
      });
      return i.id;
    });
    return this.situation(id);
  }

  // Rappel de la fenêtre d'inscription (point 8.9-a) : la dernière année de l'étudiant avant l'année ouverte, son
  // bilan (crédits, décision du jury), sa présence sur une liste d'admis signée et ses arriérés. Lecture seule ; le
  // choix de la formation et du statut reste celui de la scolarité.
  async rappel(etudiantId: string): Promise<RappelReinscription> {
    const db = this.prisma.client;
    const etudiant = await db.etudiant.findUnique({ where: { id: etudiantId } });
    if (!etudiant) throw erreurs.introuvable({ objet: 'Etudiant' });
    const ouverte = await this.annees.anneeOuOuverte();
    const anterieures = await db.inscription.findMany({
      where: { etudiantId, anneeLibelle: { lt: ouverte.libelle } },
      include: { formation: FORMATION, paiements: true },
      orderBy: { anneeLibelle: 'desc' },
    });
    const courantes = (await this.annees.jeuReglesEnVigueur(ouverte.id))?.parametres ?? null;
    let arrieres = 0;
    if (courantes?.arrieres.reportes ?? true)
      for (const x of anterieures) {
        const jeu = (await this.annees.jeuReglesEnVigueur(x.formation.anneeId))?.parametres ?? courantes;
        if (jeu) arrieres += Math.max(0, jeu.droitsUniversitaires.total - droitsPayes(x.paiements));
      }
    const p = anterieures[0];
    if (!p) return { precedente: null, arrieres };
    const bilan = await db.resultat.findFirst({
      where: { inscriptionId: p.id, niveau: 'ANNEE' },
      orderBy: { execution: { creeLe: 'desc' } },
    });
    const listes = await db.listeJury.findMany({
      where: { statut: 'SIGNEE', jury: { anneeId: p.formation.anneeId } },
      select: { contenu: true },
    });
    const listeAdmis = listes.some((l) =>
      ((l.contenu as { lignes?: { matricule?: string }[] } | null)?.lignes ?? []).some(
        (x) => x.matricule === etudiant.matricule,
      ),
    );
    const nombre = (d: Prisma.Decimal | null | undefined) => (d === null || d === undefined ? null : Number(d));
    return {
      precedente: {
        annee: p.anneeLibelle,
        formation: libelleFormation(p.formation),
        statut: p.statut,
        creditsAcquis: nombre(bilan?.creditsAcquis),
        creditsTotal: nombre(bilan?.credits),
        decisionJury: !!bilan?.decisionId,
        listeAdmis,
      },
      arrieres,
    };
  }

  // Reçus dont l'annulation attend la décision (F-13 V, point 5.7-a), les plus anciennes demandes d'abord.
  async annulationsEnAttente(): Promise<AnnulationEnAttente[]> {
    const db = this.prisma.client;
    const lignes = await db.paiement.findMany({
      where: { statut: 'VALIDE', annulationDemandeeLe: { not: null } },
      include: { inscription: { include: { etudiant: true, formation: FORMATION } } },
      orderBy: { annulationDemandeeLe: 'asc' },
    });
    const auteurs = [...new Set(lignes.map((p) => p.annuleParId).filter((x): x is string => !!x))];
    const noms = new Map(
      (await db.utilisateur.findMany({ where: { id: { in: auteurs } } })).map((u) => [
        u.id,
        `${u.nom} ${u.prenoms}`.trim(),
      ]),
    );
    return lignes.map((p) => ({
      paiement: vuePaiement(p, p.inscription.anneeLibelle),
      inscriptionId: p.inscriptionId,
      matricule: p.inscription.etudiant.matricule,
      noms: p.inscription.etudiant.noms,
      prenoms: p.inscription.etudiant.prenoms,
      formation: libelleFormation(p.inscription.formation),
      demandeLe: p.annulationDemandeeLe!.toISOString(),
      demandeParNom: p.annuleParId ? (noms.get(p.annuleParId) ?? null) : null,
    }));
  }

  dejaInscrit(annee: string, formation: string): ErreurApi {
    return new ErreurApi(409, 'DOUBLON', {
      champ: 'etudiantId',
      cle: 'erreurs.inscription.dejaInscrit',
      params: { annee, formation },
    });
  }

  // Situation financière (F-14) : droits de l'année, frais, autorisations S1 / S2, historique et arriérés (RG-42),
  // paiements de toutes les années, moratoires et résultats retenus non levés.
  async situation(id: string): Promise<SituationFinanciere> {
    const i = await this.prisma.client.inscription.findUnique({
      where: { id },
      include: {
        etudiant: true,
        formation: FORMATION,
        moratoires: { orderBy: { creeLe: 'asc' } },
        retenues: { where: { leveeLe: null }, orderBy: { creeLe: 'asc' } },
      },
    });
    if (!i) throw erreurs.introuvable({ objet: 'Inscription' });
    const parametres = await this.regles(i.formation.anneeId);
    const toutes = await this.prisma.client.inscription.findMany({
      where: { etudiantId: i.etudiantId },
      include: {
        formation: FORMATION,
        paiements: { orderBy: [{ datePaiement: 'asc' }, { creeLe: 'asc' }] },
      },
      orderBy: { anneeLibelle: 'asc' },
    });
    const courante = toutes.find((x) => x.id === id)!;

    // Droits annuels de chaque année : jeu de règles de cette année, à défaut celui de l'inscription consultée.
    const totaux = new Map<string, JeuRegles['droitsUniversitaires']>();
    for (const x of toutes) {
      if (!totaux.has(x.formation.anneeId)) {
        const jeu =
          x.formation.anneeId === i.formation.anneeId
            ? null
            : await this.annees.jeuReglesEnVigueur(x.formation.anneeId);
        totaux.set(x.formation.anneeId, (jeu?.parametres ?? parametres).droitsUniversitaires);
      }
    }
    const historique = toutes.map((x) => {
      const droits = totaux.get(x.formation.anneeId)!;
      const droitsDus = droits.total;
      const paye = droitsPayes(x.paiements);
      return {
        inscriptionId: x.id,
        annee: x.anneeLibelle,
        formation: libelleFormation(x.formation),
        droitsDus,
        paye,
        solde: Math.max(0, droitsDus - paye),
        montantsRecu: montantsRecuDroits(droits, paye),
      };
    });
    const arrieres = parametres.arrieres.reportes
      ? historique.filter((h) => h.annee < i.anneeLibelle).reduce((s, h) => s + h.solde, 0)
      : 0;

    const entree = { ...i, paiements: courante.paiements };
    const maintenant = new Date();
    const [s1, s2] = ([1, 2] as const).map((semestre) => {
      const r = evaluerAutorisation(entree, i.etudiant.matricule, i.anneeLibelle, semestre, parametres, maintenant);
      return {
        autorise: r.autorise,
        seuil: r.seuil,
        resteAPayer: r.resteAPayer,
        motifs: r.motifs,
        parMoratoire: r.parMoratoire,
      };
    });
    const total = parametres.droitsUniversitaires.total;
    const paye = droitsPayes(courante.paiements);
    const recuFrais = courante.paiements.find((p) => p.nature === 'FRAIS_MEDICAUX' && p.statut === 'VALIDE');
    return {
      inscriptionId: i.id,
      etudiantId: i.etudiantId,
      matricule: i.etudiant.matricule,
      noms: i.etudiant.noms,
      prenoms: i.etudiant.prenoms,
      anneeId: i.formation.anneeId,
      annee: i.anneeLibelle,
      formationId: i.formationId,
      formation: libelleFormation(i.formation),
      statut: i.statut,
      date: i.date.toISOString(),
      droits: {
        total,
        paye,
        solde: Math.max(0, total - paye),
        montantsRecu: montantsRecuDroits(parametres.droitsUniversitaires, paye),
      },
      fraisAnnee: {
        statut: i.fraisMedicaux,
        recu:
          i.fraisMedicaux === 'PAYES' && recuFrais
            ? {
                numeroRecu: recuFrais.numeroRecu,
                banque: recuFrais.banque,
                datePaiement: recuFrais.datePaiement.toISOString().slice(0, 10),
              }
            : null,
        // RG-52 : seul un ancien paie ses frais médicaux par un reçu, une fois par année.
        montantRecu:
          i.fraisMedicaux === 'NON_PAYES' && !estNouvelEtudiant(i.etudiant.matricule, i.anneeLibelle)
            ? parametres.fraisMedicaux.ancien
            : null,
      },
      autorisations: { semestre1: s1!, semestre2: s2! },
      historique,
      arrieres,
      paiements: toutes.flatMap((x) => x.paiements.map((p) => vuePaiement(p, x.anneeLibelle))),
      moratoires: i.moratoires.map((m) => ({
        id: m.id,
        reference: m.reference,
        referenceDecision: m.referenceDecision,
        echeance: m.echeance.toISOString(),
        semestres: m.semestres,
        statut: m.statut === 'ACTIF' && m.valideParId === null ? 'EN_ATTENTE' : m.statut,
      })),
      retenues: i.retenues.map((r) => ({ id: r.id, sessionId: r.sessionId, motif: r.motif, montantDu: r.montantDu })),
    };
  }
}
