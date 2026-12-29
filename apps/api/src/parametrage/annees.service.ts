// Années académiques (F-01, F-04 ; É-03) et éléments communs du paramétrage : année ouverte, jeu de règles en
// vigueur (dossier § 6), présence de notes (RG-45 § 6, jeu de règles figé). Le jeu de règles est relu en base et
// revalidé par JeuReglesSchema : aucune valeur de seuil n'est écrite dans le code (invariant 7).
// Une année naît EN_PREPARATION (scolarité), est ouverte par le responsable de la faculté (une seule OUVERTE à la
// fois), puis clôturée, avec motif, quand toutes ses sessions sont verrouillées. Jamais supprimée.
import { Injectable } from '@nestjs/common';
import {
  JeuReglesSchema,
  type Annee,
  type AnneeCreation,
  type BilanDuplication,
  type Duplication,
  type JeuRegles,
} from '@fseg/contrats';
import type { AnneeAcademique, Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { reprendreAffectations } from '../enseignants/reprise.js';
import { PrismaService } from '../prisma/prisma.service.js';

type Client = Prisma.TransactionClient;

@Injectable()
export class AnneesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly habilitations: HabilitationsService,
  ) {}

  // L'année demandée, ou l'année ouverte la plus récente ; 422 si aucune.
  async anneeOuOuverte(anneeId?: string): Promise<AnneeAcademique> {
    const annee = anneeId
      ? await this.prisma.client.anneeAcademique.findUnique({ where: { id: anneeId } })
      : await this.prisma.client.anneeAcademique.findFirst({
          where: { statut: 'OUVERTE' },
          orderBy: { dateDebut: 'desc' },
        });
    if (!annee)
      throw anneeId
        ? erreurs.introuvable({ objet: 'AnneeAcademique' })
        : erreurs.regleMetier('erreurs.autorisations.sansAnnee');
    return annee;
  }

  // Jeu de règles en vigueur : la plus haute version validée de l'année, déjà entrée en vigueur ; null sinon.
  async jeuReglesEnVigueur(anneeId: string): Promise<{ id: string; version: number; parametres: JeuRegles } | null> {
    const jeu = await this.prisma.client.jeuRegles.findFirst({
      where: { anneeId, statut: 'VALIDE', dateEffet: { lte: new Date() } },
      orderBy: { version: 'desc' },
    });
    return jeu ? { id: jeu.id, version: jeu.version, parametres: JeuReglesSchema.parse(jeu.parametres) } : null;
  }

  // Une note (de TD ou d'examen) existe-t-elle dans l'année, ou dans un de ses semestres ? (RG-45 § 6 : crédits et
  // pondérations du semestre figés ; jeu de règles figé dès la première note de l'année.)
  async notesExistent(anneeId: string, semestre?: number, client: Client = this.prisma.client): Promise<boolean> {
    const ue: Prisma.UeWhereInput = { formation: { anneeId }, ...(semestre ? { semestre } : {}) };
    const td = await client.noteTd.findFirst({ where: { matiere: { ue } }, select: { id: true } });
    if (td) return true;
    const examen = await client.noteExamen.findFirst({
      where: { copie: { epreuve: { matiere: { ue } } } },
      select: { id: true },
    });
    return examen !== null;
  }

  // Une année clôturée est en lecture seule (É-03) : toute écriture de paramétrage est refusée.
  exigerModifiable(annee: Pick<AnneeAcademique, 'statut' | 'libelle'>): void {
    if (annee.statut === 'CLOTUREE')
      throw erreurs.regleMetier('erreurs.maquette.anneeCloturee', { annee: annee.libelle });
  }

  async lister(id?: string): Promise<Annee[]> {
    const annees = await this.prisma.client.anneeAcademique.findMany({
      where: id ? { id } : {},
      orderBy: { dateDebut: 'desc' },
      include: { _count: { select: { formations: true } } },
    });
    const inscrits = await this.prisma.client.inscription.groupBy({
      by: ['anneeLibelle'],
      where: { anneeLibelle: { in: annees.map((a) => a.libelle) } },
      _count: { _all: true },
    });
    const parAnnee = new Map(inscrits.map((i) => [i.anneeLibelle, i._count._all]));
    return annees.map((a) => ({
      id: a.id,
      libelle: a.libelle,
      dateDebut: a.dateDebut.toISOString().slice(0, 10),
      dateFin: a.dateFin.toISOString().slice(0, 10),
      statut: a.statut,
      formations: a._count.formations,
      inscrits: parAnnee.get(a.libelle) ?? 0,
      valideLe: a.valideLe?.toISOString() ?? null,
      clotureLe: a.clotureLe?.toISOString() ?? null,
      motifCloture: a.motifCloture,
      version: a.version,
    }));
  }

  private async uneVue(id: string): Promise<Annee> {
    return (await this.lister(id))[0]!;
  }

  // POST /annees (F-01 E) : l'année est créée EN_PREPARATION, en attente de la validation du responsable.
  async creer(d: AnneeCreation): Promise<Annee> {
    if (await this.prisma.client.anneeAcademique.findUnique({ where: { libelle: d.libelle } }))
      throw erreurs.doublon('libelle', 'erreurs.annee.existante', { libelle: d.libelle });
    // Deux années ne se chevauchent pas (point 8.6-a) : début avant la fin de l'autre et fin après son début.
    const chevauchee = await this.prisma.client.anneeAcademique.findFirst({
      where: { dateDebut: { lte: d.dateFin }, dateFin: { gte: d.dateDebut } },
      orderBy: { dateDebut: 'asc' },
    });
    if (chevauchee) throw erreurs.doublon('dateDebut', 'erreurs.annee.chevauchement', { libelle: chevauchee.libelle });
    const id = await this.prisma.client.$transaction(async (tx) => {
      const a = await tx.anneeAcademique.create({ data: { ...d, statut: 'EN_PREPARATION' } });
      await this.audit.ecrire(tx, {
        action: 'ANNEE_CREEE',
        objet: 'AnneeAcademique',
        objetId: a.id,
        nouvelleValeur: { libelle: a.libelle, dateDebut: a.dateDebut, dateFin: a.dateFin, statut: a.statut },
      });
      return a.id;
    });
    return this.uneVue(id);
  }

  // POST /annees/{id}/valider (F-01 V) : ouverture ; une seule année OUVERTE à la fois.
  valider(id: string, motif?: string, version?: number): Promise<Annee> {
    return this.changer(id, version, 'ANNEE_VALIDEE', 'EN_PREPARATION', motif, async (tx) => {
      const ouverte = await tx.anneeAcademique.findFirst({ where: { statut: 'OUVERTE', id: { not: id } } });
      if (ouverte) throw erreurs.regleMetier('erreurs.annee.autreOuverte', { libelle: ouverte.libelle });
      // Quatre yeux (F-01) : l'année ne garde pas son auteur ; le journal le donne (création par POST /annees).
      this.habilitations.exigerAutreAuteur(
        'F-01',
        await this.audit.auteurs(tx, 'AnneeAcademique', id, ['ANNEE_CREEE']),
      );
      return { statut: 'OUVERTE', valideParId: contexteCourant()!.utilisateurId!, valideLe: new Date() };
    });
  }

  // POST /annees/{id}/cloturer (F-01 V) : toutes les sessions de l'année doivent être verrouillées.
  cloturer(id: string, motif: string, version?: number): Promise<Annee> {
    return this.changer(id, version, 'ANNEE_CLOTUREE', 'OUVERTE', motif, async (tx) => {
      const ouvertes = await tx.session.count({ where: { anneeId: id, etat: { not: 'VERROUILLEE' } } });
      if (ouvertes) throw erreurs.regleMetier('erreurs.annee.sessionsNonVerrouillees', { sessions: ouvertes });
      return {
        statut: 'CLOTUREE',
        clotureParId: contexteCourant()!.utilisateurId!,
        clotureLe: new Date(),
        motifCloture: motif,
      };
    });
  }

  private async changer(
    id: string,
    version: number | undefined,
    action: string,
    statutAttendu: AnneeAcademique['statut'],
    motif: string | undefined,
    donnees: (tx: Client) => Promise<Prisma.AnneeAcademiqueUpdateManyMutationInput>,
  ): Promise<Annee> {
    await this.prisma.client.$transaction(async (tx) => {
      const avant = await tx.anneeAcademique.findUnique({ where: { id } });
      if (!avant) throw erreurs.introuvable({ objet: 'AnneeAcademique' });
      if (version !== undefined && version !== avant.version) throw erreurs.versionPerimee();
      if (avant.statut !== statutAttendu) throw erreurs.etatInvalide({ statut: avant.statut });
      const data = await donnees(tx);
      // La version lue est la condition de la mise à jour : une écriture concurrente échoue.
      const n = await tx.anneeAcademique.updateMany({
        where: { id, version: avant.version },
        data: { ...data, version: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      await this.audit.ecrire(tx, {
        action,
        objet: 'AnneeAcademique',
        objetId: id,
        ancienneValeur: { statut: avant.statut },
        nouvelleValeur: { statut: data.statut },
        motif: motif ?? null,
      });
    });
    return this.uneVue(id);
  }

  // POST /annees/{id}/dupliquer (F-04 E) : copie des formations, UE et matières de l'année source dans l'année du
  // chemin, qui doit être sans formation ; les codes sont conservés (RG-20), aucune note ni inscription n'est copiée.
  // `apercu` : compte sans écrire. `affectations` : propose aussi les affectations en cours (RG-40).
  async dupliquer(cibleId: string, d: Duplication): Promise<BilanDuplication> {
    if (cibleId === d.source) throw erreurs.regleMetier('erreurs.annee.memeAnnee', undefined, 'source');
    const cible = await this.anneeOuOuverte(cibleId);
    this.exigerModifiable(cible);
    const source = await this.anneeOuOuverte(d.source);
    const formations = await this.prisma.client.formation.findMany({
      where: { anneeId: source.id },
      include: { ues: { include: { matieres: true } } },
    });
    const ues = formations.flatMap((f) => f.ues);
    const bilan: BilanDuplication = {
      apercu: d.apercu,
      formations: formations.length,
      ues: ues.length,
      matieres: ues.reduce((s, u) => s + u.matieres.length, 0),
      affectations: 0,
    };
    if (d.apercu) {
      if (d.affectations)
        bilan.affectations = await this.prisma.client.affectationEnseignement.count({
          where: { statut: 'VALIDEE', dateFin: null, matiere: { ue: { formation: { anneeId: source.id } } } },
        });
      return bilan;
    }
    const auteur = contexteCourant()!.utilisateurId!;
    return this.prisma.client.$transaction(
      async (tx) => {
        if (await tx.formation.count({ where: { anneeId: cible.id } }))
          throw erreurs.regleMetier('erreurs.annee.cibleNonVide', { libelle: cible.libelle });
        for (const f of formations) {
          const copie = await tx.formation.create({
            data: { anneeId: cible.id, niveauId: f.niveauId, filiereId: f.filiereId, specialiteId: f.specialiteId },
          });
          for (const u of f.ues) {
            const ue = await tx.ue.create({
              data: {
                formationId: copie.id,
                code: u.code,
                intitule: u.intitule,
                intituleEn: u.intituleEn,
                semestre: u.semestre,
                credits: u.credits,
              },
            });
            await tx.matiere.createMany({
              data: u.matieres.map((m) => ({
                ueId: ue.id,
                code: m.code,
                intitule: m.intitule,
                intituleEn: m.intituleEn,
                credits: m.credits,
                coefficient: m.coefficient,
                avecTd: m.avecTd,
                modeTd: m.modeTd,
                poidsEe: m.poidsEe,
                poidsTd: m.poidsTd,
                poidsTpe: m.poidsTpe,
              })),
            });
          }
        }
        await this.audit.ecrire(tx, {
          action: 'MAQUETTE_DUPLIQUEE',
          objet: 'AnneeAcademique',
          objetId: cible.id,
          nouvelleValeur: {
            anneeSource: source.id,
            formations: bilan.formations,
            ues: bilan.ues,
            matieres: bilan.matieres,
          },
        });
        if (d.affectations)
          bilan.affectations = (await reprendreAffectations(tx, this.audit, source, cible, auteur)).creees;
        return bilan;
      },
      { timeout: 120_000 },
    );
  }
}
