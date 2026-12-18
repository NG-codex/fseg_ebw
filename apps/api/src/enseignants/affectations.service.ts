// Affectations des enseignants aux matières (É-19, F-67, RG-40) : proposées par la scolarité (E), validées ou
// refusées en lot par le responsable de la faculté (V) ; un seul RESPONSABLE validé en cours par matière (index
// unique partiel, 409 RESPONSABLE_EXISTANT) ; jamais supprimées : clôturées (date de fin, motif : remplacement) ou
// annulées (motif). Le périmètre du profil ENS (« soi ») limite la lecture à ses propres affectations ; ses
// affectations VALIDEE en cours ouvrent son périmètre « matieres » ailleurs (étudiants, notes de TD…).
import { Injectable } from '@nestjs/common';
import type {
  Affectation,
  AffectationCloture,
  AffectationCreation,
  AffectationsDecision,
  AffectationsRequete,
  RepriseAffectations,
} from '@fseg/contrats';
import { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { intituleFormation } from '../parametrage/maquette.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { reprendreAffectations } from './reprise.js';

const DETAILS = {
  enseignant: true,
  matiere: {
    include: {
      ue: { include: { formation: { include: { annee: true, niveau: true, filiere: true, specialite: true } } } },
    },
  },
} satisfies Prisma.AffectationEnseignementInclude;
type AffectationDetaillee = Prisma.AffectationEnseignementGetPayload<{ include: typeof DETAILS }>;

type Tx = Prisma.TransactionClient;

const jour = (d: Date) => d.toISOString().slice(0, 10);
const jjmmaaaa = (d: Date) => jour(d).split('-').reverse().join('/');

@Injectable()
export class AffectationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
    private readonly habilitations: HabilitationsService,
  ) {}

  private vue(a: AffectationDetaillee): Affectation {
    return {
      id: a.id,
      matiere: {
        id: a.matiere.id,
        code: a.matiere.code,
        intitule: a.matiere.intitule,
        intituleEn: a.matiere.intituleEn,
      },
      ue: { id: a.matiere.ue.id, code: a.matiere.ue.code, semestre: a.matiere.ue.semestre },
      formation: { id: a.matiere.ue.formation.id, intitule: intituleFormation(a.matiere.ue.formation) },
      enseignant: {
        id: a.enseignant.id,
        code: a.enseignant.code,
        nom: a.enseignant.nom,
        prenoms: a.enseignant.prenoms,
      },
      role: a.role,
      groupeTd: a.groupeTd,
      volumeHoraire: a.volumeHoraire?.toString() ?? null,
      dateDebut: jour(a.dateDebut),
      dateFin: a.dateFin ? jour(a.dateFin) : null,
      statut: a.statut,
      motif: a.motif,
      version: a.version,
    };
  }

  // GET /affectations (F-67 L) : année (par défaut l'année ouverte), formation, UE, matière, enseignant, statut.
  async lister(r: AffectationsRequete): Promise<Affectation[]> {
    const annee = await this.annees.anneeOuOuverte(r.annee);
    const perimetres = this.habilitations.perimetres(contexteCourant()?.profils ?? [], 'F-67', 'L');
    // Périmètre « soi » (ENS) : ses propres affectations, par le compte lié à sa fiche d'enseignant.
    const soi: Prisma.AffectationEnseignementWhereInput =
      perimetres === null
        ? {}
        : perimetres.has('soi')
          ? { enseignant: { utilisateurId: contexteCourant()!.utilisateurId! } }
          : { id: { in: [] } };
    const lignes = await this.prisma.client.affectationEnseignement.findMany({
      where: {
        ...soi,
        matiere: {
          ...(r.matiere ? { id: r.matiere } : {}),
          ue: {
            ...(r.ue ? { id: r.ue } : {}),
            formation: { anneeId: annee.id, ...(r.formation ? { id: r.formation } : {}) },
          },
        },
        ...(r.enseignant ? { enseignantId: r.enseignant } : {}),
        ...(r.statut ? { statut: r.statut } : {}),
      },
      include: DETAILS,
      orderBy: [{ matiere: { code: 'asc' } }, { creeLe: 'asc' }],
    });
    return lignes.map((a) => this.vue(a));
  }

  // Responsable validé en cours d'une matière, s'il existe (RG-40).
  private async exigerSansResponsable(tx: Tx, matiereId: string, sauf?: string): Promise<void> {
    const r = await tx.affectationEnseignement.findFirst({
      where: {
        matiereId,
        role: 'RESPONSABLE',
        statut: 'VALIDEE',
        dateFin: null,
        ...(sauf ? { id: { not: sauf } } : {}),
      },
      include: { enseignant: true },
    });
    if (r)
      throw erreurs.responsableExistant({
        nom: `${r.enseignant.prenoms} ${r.enseignant.nom}`.trim(),
        depuis: jjmmaaaa(r.dateDebut),
        matiereId,
      });
  }

  // POST /affectations (F-67 E) : PROPOSEE ; « affecter aussi dans les autres spécialités » : une affectation par
  // formation du même niveau de l'année qui a une matière de même code (É-19 critère 5).
  async creer(d: AffectationCreation): Promise<Affectation[]> {
    const matiere = await this.prisma.client.matiere.findUnique({
      where: { id: d.matiereId },
      include: { ue: { include: { formation: { include: { annee: true } } } } },
    });
    if (!matiere) throw erreurs.introuvable({ objet: 'Matiere' });
    const annee = matiere.ue.formation.annee;
    this.annees.exigerModifiable(annee);
    const enseignant = await this.prisma.client.enseignant.findUnique({ where: { id: d.enseignantId } });
    if (!enseignant || !enseignant.actif)
      throw erreurs.regleMetier('erreurs.affectation.enseignantInactif', undefined, 'enseignantId');
    if (d.dateDebut < annee.dateDebut || d.dateDebut > annee.dateFin)
      throw erreurs.regleMetier('erreurs.affectation.dateHorsAnnee', undefined, 'dateDebut');
    const cibles = d.etendreAuxSpecialites
      ? await this.prisma.client.matiere.findMany({
          where: {
            code: matiere.code,
            ue: { formation: { anneeId: annee.id, niveauId: matiere.ue.formation.niveauId } },
          },
          select: { id: true },
        })
      : [{ id: matiere.id }];
    const auteur = contexteCourant()!.utilisateurId!;
    const ids = await this.prisma.client.$transaction(async (tx) => {
      const crees: string[] = [];
      for (const c of cibles) {
        if (d.role === 'RESPONSABLE') await this.exigerSansResponsable(tx, c.id);
        const a = await tx.affectationEnseignement.create({
          data: {
            matiereId: c.id,
            enseignantId: d.enseignantId,
            role: d.role,
            groupeTd: d.groupeTd ?? null,
            volumeHoraire: d.volumeHoraire ?? null,
            dateDebut: d.dateDebut,
            creeParId: auteur,
          },
        });
        await this.audit.ecrire(tx, {
          action: 'AFFECTATION_PROPOSEE',
          objet: 'AffectationEnseignement',
          objetId: a.id,
          nouvelleValeur: { matiereId: c.id, enseignantId: d.enseignantId, role: d.role, dateDebut: d.dateDebut },
        });
        crees.push(a.id);
      }
      return crees;
    });
    return this.parIds(ids);
  }

  private async parIds(ids: string[]): Promise<Affectation[]> {
    const lignes = await this.prisma.client.affectationEnseignement.findMany({
      where: { id: { in: ids } },
      include: DETAILS,
      orderBy: { creeLe: 'asc' },
    });
    return lignes.map((a) => this.vue(a));
  }

  // POST /affectations/valider (F-67 V) : validation ou refus en lot, tout ou rien ; seules les affectations
  // proposées sont concernées ; un refus annule l'affectation avec le motif.
  async decider(d: AffectationsDecision): Promise<Affectation[]> {
    const valideur = contexteCourant()!.utilisateurId!;
    try {
      await this.prisma.client.$transaction(async (tx) => {
        for (const id of [...new Set(d.ids)]) {
          const a = await tx.affectationEnseignement.findUnique({ where: { id }, include: DETAILS });
          if (!a) throw erreurs.introuvable({ objet: 'AffectationEnseignement' });
          this.annees.exigerModifiable(a.matiere.ue.formation.annee);
          if (a.statut !== 'PROPOSEE') throw erreurs.etatInvalide({ statut: a.statut });
          // Quatre yeux (F-67) : validation et refus sont refusés à celui qui a proposé l'affectation.
          this.habilitations.exigerAutreAuteur('F-67', [a.creeParId]);
          const valider = d.decision === 'VALIDER';
          if (valider && a.role === 'RESPONSABLE') await this.exigerSansResponsable(tx, a.matiereId, a.id);
          await tx.affectationEnseignement.update({
            where: { id },
            data: valider
              ? { statut: 'VALIDEE', valideParId: valideur, version: { increment: 1 } }
              : { statut: 'ANNULEE', motif: d.motif!, valideParId: valideur, version: { increment: 1 } },
          });
          await this.audit.ecrire(tx, {
            action: valider ? 'AFFECTATION_VALIDEE' : 'AFFECTATION_REFUSEE',
            objet: 'AffectationEnseignement',
            objetId: id,
            ancienneValeur: { statut: a.statut },
            nouvelleValeur: { statut: valider ? 'VALIDEE' : 'ANNULEE' },
            motif: d.motif ?? null,
          });
        }
      });
    } catch (e) {
      // Deux responsables validés au même instant : l'index unique partiel tranche.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw erreurs.responsableExistant({ nom: '—', depuis: '—' });
      throw e;
    }
    return this.parIds(d.ids);
  }

  // POST /affectations/{id}/cloturer (F-67 E) : remplacement — date de fin et motif ; l'affectation ne compte plus
  // dans le périmètre de l'enseignant.
  cloturer(id: string, d: AffectationCloture): Promise<Affectation> {
    return this.changer(id, d.version, 'AFFECTATION_CLOTUREE', d.motif, (a) => {
      if (a.statut !== 'VALIDEE' || a.dateFin !== null) throw erreurs.etatInvalide({ statut: a.statut });
      if (d.dateFin < a.dateDebut) throw erreurs.regleMetier('erreurs.affectation.dateFin', undefined, 'dateFin');
      return { statut: 'CLOTUREE', dateFin: d.dateFin, motif: d.motif };
    });
  }

  // POST /affectations/{id}/annuler (F-67 E) : affectation proposée ou validée en cours.
  annuler(id: string, motif: string, version?: number): Promise<Affectation> {
    return this.changer(id, version, 'AFFECTATION_ANNULEE', motif, (a) => {
      if (a.statut !== 'PROPOSEE' && !(a.statut === 'VALIDEE' && a.dateFin === null))
        throw erreurs.etatInvalide({ statut: a.statut });
      return { statut: 'ANNULEE', motif };
    });
  }

  private async changer(
    id: string,
    version: number | undefined,
    action: string,
    motif: string,
    donnees: (a: AffectationDetaillee) => Prisma.AffectationEnseignementUpdateManyMutationInput,
  ): Promise<Affectation> {
    await this.prisma.client.$transaction(async (tx) => {
      const a = await tx.affectationEnseignement.findUnique({ where: { id }, include: DETAILS });
      if (!a) throw erreurs.introuvable({ objet: 'AffectationEnseignement' });
      this.annees.exigerModifiable(a.matiere.ue.formation.annee);
      if (version !== undefined && version !== a.version) throw erreurs.versionPerimee();
      const data = donnees(a);
      const n = await tx.affectationEnseignement.updateMany({
        where: { id, version: a.version },
        data: { ...data, version: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      await this.audit.ecrire(tx, {
        action,
        objet: 'AffectationEnseignement',
        objetId: id,
        ancienneValeur: { statut: a.statut, dateFin: a.dateFin },
        nouvelleValeur: { statut: data.statut, dateFin: data.dateFin ?? null },
        motif,
      });
    });
    return (await this.parIds([id]))[0]!;
  }

  // POST /affectations/reprendre (F-67 E) : affectations en cours de l'année source proposées dans l'année cible.
  async reprendre(d: RepriseAffectations): Promise<{ creees: number; ignorees: number }> {
    if (d.anneeSource === d.anneeCible) throw erreurs.regleMetier('erreurs.annee.memeAnnee', undefined, 'anneeSource');
    const source = await this.annees.anneeOuOuverte(d.anneeSource);
    const cible = await this.annees.anneeOuOuverte(d.anneeCible);
    this.annees.exigerModifiable(cible);
    const auteur = contexteCourant()!.utilisateurId!;
    return this.prisma.client.$transaction((tx) => reprendreAffectations(tx, this.audit, source, cible, auteur), {
      timeout: 60_000,
    });
  }
}
