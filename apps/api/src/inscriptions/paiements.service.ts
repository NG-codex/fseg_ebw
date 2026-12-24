// Reçus de paiement (É-07) : enregistrement (F-12, RG-08, RG-18, RG-52), certification par le service financier
// (RG-37b), annulation en deux temps — demande motivée de la scolarité, validation ou refus par le responsable de
// la faculté (F-13). Un paiement n'est jamais supprimé (invariant 1) ; chaque écriture est journalisée dans sa
// transaction (invariant 2) et vérifie la version lue (invariant 10).
// L'enregistrement d'un reçu qui porte les droits au seuil de publication lève, dans la même transaction, les
// résultats retenus de l'inscription (RG-30, É-25 critère 3) et régularise ses moratoires validés (RG-29).
import { Injectable } from '@nestjs/common';
import type { Certification, JeuRegles, Paiement, PaiementCreation, SituationFinanciere } from '@fseg/contrats';
import { montantsRecuDroits } from '@fseg/calcul';
import type { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { estNouvelEtudiant, evaluerAutorisation } from './autorisations.service.js';
import { droitsPayes, InscriptionsService, vuePaiement } from './inscriptions.service.js';

type Tx = Prisma.TransactionClient;
type PaiementLu = Prisma.PaiementGetPayload<{ include: { inscription: true } }>;

// É-07 : un reçu ne peut dater de plus de 60 jours avant le début de l'année académique (règle de saisie de
// l'écran, et non règle de gestion du jeu de règles).
const JOURS_AVANT_ANNEE = 60;
const JOUR = 86_400_000;

const jjmmaaaa = (d: Date): string => d.toISOString().slice(0, 10).split('-').reverse().join('/');

@Injectable()
export class PaiementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly inscriptions: InscriptionsService,
    private readonly habilitations: HabilitationsService,
  ) {}

  private auteur(): string {
    return contexteCourant()!.utilisateurId!;
  }

  async enregistrer(inscriptionId: string, d: PaiementCreation): Promise<SituationFinanciere> {
    const i = await this.prisma.client.inscription.findUnique({
      where: { id: inscriptionId },
      include: { etudiant: true, formation: { include: { annee: true } } },
    });
    if (!i) throw erreurs.introuvable({ objet: 'Inscription' });
    // Un reçu peut être imputé à une année antérieure (arriéré, RG-42) : seuils et droits de l'année de l'inscription.
    const parametres = await this.inscriptions.regles(i.formation.anneeId);
    const plusTot = new Date(i.formation.annee.dateDebut.getTime() - JOURS_AVANT_ANNEE * JOUR);
    if (d.datePaiement < plusTot)
      throw erreurs.regleMetier(
        'erreurs.paiement.dateAncienne',
        { date: jjmmaaaa(plusTot), jours: JOURS_AVANT_ANNEE },
        'datePaiement',
      );
    if (d.nature === 'FRAIS_MEDICAUX') {
      // RG-52 : le nouvel étudiant a payé avec le bordereau de préinscription ; un seul reçu de frais par année.
      if (estNouvelEtudiant(i.etudiant.matricule, i.anneeLibelle))
        throw erreurs.regleMetier('erreurs.paiement.fraisMedicauxNouvel', undefined, 'nature');
      if (i.fraisMedicaux !== 'NON_PAYES')
        throw erreurs.regleMetier('erreurs.paiement.fraisMedicauxDejaPayes', undefined, 'nature');
      const attendu = parametres.fraisMedicaux.ancien;
      if (d.montant !== attendu)
        throw erreurs.regleMetier('erreurs.paiement.montantFrais', { montant: d.montant, attendu }, 'montant');
    }

    await this.prisma.client.$transaction(async (tx) => {
      // Inscription verrouillée : deux reçus simultanés ne peuvent pas dépasser ensemble les droits annuels.
      await tx.$queryRaw`SELECT id FROM inscription WHERE id = ${inscriptionId} FOR UPDATE`;
      await this.verifierUnicite(tx, d);
      const avant = await tx.paiement.findMany({ where: { inscriptionId } });
      if (d.nature === 'DROITS_UNIVERSITAIRES')
        this.verifierMontantDroits(d.montant, droitsPayes(avant), parametres.droitsUniversitaires);

      const p = await tx.paiement.create({
        data: {
          inscriptionId,
          nature: d.nature,
          tranche: d.tranche,
          montant: d.montant,
          numeroRecu: d.numeroRecu,
          banque: d.banque,
          datePaiement: d.datePaiement,
          codeQr: d.codeQr ?? null,
          saisiParId: this.auteur(),
        },
      });
      if (d.nature === 'FRAIS_MEDICAUX')
        await tx.inscription.update({ where: { id: inscriptionId }, data: { fraisMedicaux: 'PAYES' } });
      await this.audit.ecrire(tx, {
        action: 'PAIEMENT_ENREGISTRE',
        objet: 'Paiement',
        objetId: p.id,
        nouvelleValeur: {
          inscriptionId,
          nature: p.nature,
          tranche: p.tranche,
          montant: p.montant,
          numeroRecu: p.numeroRecu,
          banque: p.banque,
          datePaiement: d.datePaiement.toISOString().slice(0, 10),
          ...(d.nature === 'FRAIS_MEDICAUX' ? { fraisMedicaux: 'PAYES' } : {}),
        },
      });
      await this.regulariser(tx, inscriptionId, parametres, p.id);
    });
    return this.inscriptions.situation(inscriptionId);
  }

  // RG-08 : un reçu paie exactement la première tranche, la seconde ou la totalité des droits de l'année.
  private verifierMontantDroits(montant: number, paye: number, droits: JeuRegles['droitsUniversitaires']): void {
    const attendus = montantsRecuDroits(droits, paye);
    if (attendus.includes(montant)) return;
    if (attendus.length)
      throw erreurs.regleMetier(
        'erreurs.paiement.montantDroits',
        { montant, attendus: attendus.join(' / ') },
        'montant',
      );
    throw erreurs.regleMetier(
      paye >= droits.total ? 'erreurs.paiement.droitsSoldes' : 'erreurs.paiement.droitsIrreguliers',
      { paye },
      'montant',
    );
  }

  // RG-18 : (banque, n° de reçu) unique parmi tous les paiements, sans tenir compte de la casse de la banque ;
  // le message nomme l'étudiant déjà concerné (É-07 critère 1). Le code QR, s'il y en a un, est unique aussi.
  private async verifierUnicite(tx: Tx, d: PaiementCreation): Promise<void> {
    const existant = await tx.paiement.findFirst({
      where: { numeroRecu: d.numeroRecu, banque: { equals: d.banque, mode: 'insensitive' } },
      include: { inscription: { include: { etudiant: true } } },
    });
    if (existant) {
      const e = existant.inscription.etudiant;
      throw new ErreurApi(409, 'DOUBLON', {
        champ: 'numeroRecu',
        cle: 'erreurs.paiement.recuExistant',
        params: {
          numeroRecu: existant.numeroRecu,
          banque: existant.banque,
          noms: e.noms,
          prenoms: e.prenoms,
          matricule: e.matricule,
          date: jjmmaaaa(existant.datePaiement),
        },
      });
    }
    if (d.codeQr && (await tx.paiement.findUnique({ where: { codeQr: d.codeQr } })))
      throw new ErreurApi(409, 'DOUBLON', { champ: 'codeQr', cle: 'erreurs.paiement.codeQrExistant' });
  }

  // RG-30, RG-29 et RG-61 : dès que les droits VALIDES atteignent le seuil de publication de l'étudiant, ses
  // résultats retenus sont levés et ses moratoires validés régularisés, dans la transaction du reçu. Seuil : le montant
  // à atteindre fixé dans la demande de moratoire de la session (RG-61), à défaut `retenue.seuilPublication`
  // (DROITS_ANNUELS, c'est-à-dire le seuil du semestre 2, propre aux redoublants si RG-24 le prévoit).
  private async regulariser(tx: Tx, inscriptionId: string, parametres: JeuRegles, paiementId: string): Promise<void> {
    const i = await tx.inscription.findUniqueOrThrow({
      where: { id: inscriptionId },
      include: { etudiant: true, paiements: true, moratoires: true, retenues: { where: { leveeLe: null } } },
    });
    const s2 = evaluerAutorisation(i, i.etudiant.matricule, i.anneeLibelle, 2, parametres);
    const total = s2.totalDroits;
    const valides = i.moratoires.filter(
      (x) => x.valideParId !== null && (x.statut === 'ACTIF' || x.statut === 'EXPIRE'),
    );
    const seuilSession = (sessionId: string) =>
      valides.find((m) => m.sessionId === sessionId)?.montantAAtteindre ?? s2.seuil;
    const maintenant = new Date();
    for (const r of i.retenues.filter(
      (x) => total >= (x.motif === 'MORATOIRE' ? seuilSession(x.sessionId) : s2.seuil),
    )) {
      await tx.retenueResultats.update({ where: { id: r.id }, data: { leveeLe: maintenant } });
      await this.audit.ecrire(tx, {
        action: 'RETENUE_LEVEE',
        objet: 'RetenueResultats',
        objetId: r.id,
        ancienneValeur: { leveeLe: null },
        nouvelleValeur: { leveeLe: maintenant.toISOString(), automatique: true, paiementId, totalDroits: total },
      });
    }
    for (const m of valides.filter((x) => x.statut === 'ACTIF' && total >= (x.montantAAtteindre ?? s2.seuil))) {
      await tx.moratoire.update({
        where: { id: m.id },
        data: { statut: 'REGULARISE', statutLe: maintenant, statutParId: this.auteur(), version: { increment: 1 } },
      });
      await this.audit.ecrire(tx, {
        action: 'MORATOIRE_REGULARISE',
        objet: 'Moratoire',
        objetId: m.id,
        ancienneValeur: { statut: m.statut },
        nouvelleValeur: { statut: 'REGULARISE', paiementId, totalDroits: total },
      });
    }
  }

  // RG-37b : certification du reçu par le service financier (date, nom de l'agent) ; une seule fois.
  certifier(id: string, d: Certification): Promise<Paiement> {
    return this.changer(
      id,
      d.version,
      'PAIEMENT_CERTIFIE',
      (p) => p.statut === 'VALIDE' && p.certifieLe === null,
      () => ({
        certifieLe: d.certifieLe ?? new Date(),
        certifieParNom: d.certifieParNom,
        certifieSaisiParId: this.auteur(),
      }),
    );
  }

  // F-13 E : demande d'annulation motivée ; le reçu compte encore jusqu'à la validation (É-07).
  annuler(id: string, motif: string, version?: number): Promise<Paiement> {
    return this.changer(
      id,
      version,
      'PAIEMENT_ANNULATION_DEMANDEE',
      (p) => p.statut === 'VALIDE' && p.annulationDemandeeLe === null,
      () => ({ motifAnnulation: motif, annuleParId: this.auteur(), annulationDemandeeLe: new Date() }),
      motif,
    );
  }

  // F-13 V : validation par une autre personne que l'auteur de la demande ; le paiement passe ANNULE et ne compte
  // plus (E11). Un reçu de frais médicaux annulé remet les frais de l'année à NON_PAYES s'il n'en reste aucun.
  validerAnnulation(id: string, version?: number): Promise<Paiement> {
    return this.changer(
      id,
      version,
      'PAIEMENT_ANNULE',
      (p) => this.enAttente(p),
      () => ({ statut: 'ANNULE', valideAnnulationParId: this.auteur(), annulationValideeLe: new Date() }),
      undefined,
      async (tx, p) => {
        if (p.nature !== 'FRAIS_MEDICAUX') return;
        const restants = await tx.paiement.count({
          where: { inscriptionId: p.inscriptionId, nature: 'FRAIS_MEDICAUX', statut: 'VALIDE' },
        });
        if (restants === 0 && p.inscription.fraisMedicaux === 'PAYES')
          await tx.inscription.update({ where: { id: p.inscriptionId }, data: { fraisMedicaux: 'NON_PAYES' } });
      },
    );
  }

  // F-13 V : refus motivé ; la demande est close, le reçu reste VALIDE (une nouvelle demande reste possible).
  refuserAnnulation(id: string, motif: string, version?: number): Promise<Paiement> {
    return this.changer(
      id,
      version,
      'PAIEMENT_ANNULATION_REFUSEE',
      (p) => this.enAttente(p),
      () => ({
        annulationDemandeeLe: null,
        motifRefusAnnulation: motif,
        annulationRefuseeParId: this.auteur(),
        annulationRefuseeLe: new Date(),
      }),
      motif,
    );
  }

  private enAttente(p: PaiementLu): boolean {
    if (p.statut !== 'VALIDE' || p.annulationDemandeeLe === null) return false;
    // Quatre yeux (F-13 dans habilitations.yaml) : on n'examine pas sa propre demande.
    this.habilitations.exigerAutreAuteur('F-13', [p.annuleParId], 'erreurs.paiement.memeAuteur');
    return true;
  }

  private async changer(
    id: string,
    version: number | undefined,
    action: string,
    permis: (p: PaiementLu) => boolean,
    donnees: () => Prisma.PaiementUpdateManyMutationInput,
    motif?: string,
    ensuite?: (tx: Tx, p: PaiementLu) => Promise<void>,
  ): Promise<Paiement> {
    return this.prisma.client.$transaction(async (tx) => {
      const avant = await tx.paiement.findUnique({ where: { id }, include: { inscription: true } });
      if (!avant) throw erreurs.introuvable({ objet: 'Paiement' });
      if (version !== undefined && version !== avant.version) throw erreurs.versionPerimee();
      if (!permis(avant)) throw erreurs.etatInvalide({ statut: avant.statut });
      const changes = donnees();
      // La version lue est la condition de la mise à jour : une écriture concurrente échoue (aucune ligne modifiée).
      const n = await tx.paiement.updateMany({
        where: { id, version: avant.version },
        data: { ...changes, version: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      const apres = await tx.paiement.findUniqueOrThrow({ where: { id }, include: { inscription: true } });
      await this.audit.ecrire(tx, {
        action,
        objet: 'Paiement',
        objetId: id,
        ancienneValeur: {
          statut: avant.statut,
          annulationDemandeeLe: avant.annulationDemandeeLe,
          certifieLe: avant.certifieLe,
        },
        nouvelleValeur: JSON.parse(JSON.stringify(changes)) as unknown, // dates en chaînes ISO
        motif: motif ?? null,
      });
      await ensuite?.(tx, apres);
      return vuePaiement(apres, apres.inscription.anneeLibelle);
    });
  }
}
