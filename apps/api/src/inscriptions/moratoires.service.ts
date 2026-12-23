// Moratoires (RG-29, É-25, F-61) : saisis par la scolarité (E), sans effet avant la validation du responsable de
// la faculté (V), qui peut aussi les refuser ou les annuler avec un motif. Jamais supprimés ; chaque changement
// de statut est journalisé dans sa transaction (invariant 2) et vérifie la version lue (invariant 10).
import { Injectable } from '@nestjs/common';
import type { Moratoire, MoratoireCreation } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const AVEC_DETAILS = {
  inscription: {
    include: { etudiant: true, formation: { include: { niveau: true, filiere: true, specialite: true } } },
  },
} satisfies Prisma.MoratoireInclude;
type MoratoireDetaille = Prisma.MoratoireGetPayload<{ include: typeof AVEC_DETAILS }>;

type StatutAffiche = Moratoire['statut'];

@Injectable()
export class MoratoiresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
    private readonly habilitations: HabilitationsService,
  ) {}

  // Moratoires d'une année, ou d'un étudiant toutes années (fiche étudiant, DA-55).
  async lister(
    anneeId: string | undefined,
    statut: StatutAffiche | undefined,
    etudiantId?: string,
  ): Promise<Moratoire[]> {
    const inscription: Prisma.InscriptionWhereInput = etudiantId
      ? { etudiantId }
      : { formation: { anneeId: (await this.annees.anneeOuOuverte(anneeId)).id } };
    const where: Prisma.MoratoireWhereInput = {
      inscription,
      ...(statut === 'EN_ATTENTE' ? { statut: 'ACTIF', valideParId: null } : {}),
      ...(statut === 'ACTIF' ? { statut: 'ACTIF', valideParId: { not: null } } : {}),
      ...(statut && statut !== 'EN_ATTENTE' && statut !== 'ACTIF' ? { statut } : {}),
    };
    const lignes = await this.prisma.client.moratoire.findMany({
      where,
      include: AVEC_DETAILS,
      orderBy: { creeLe: 'desc' },
    });
    return this.avecNoms(lignes);
  }

  async creer(inscriptionId: string, d: MoratoireCreation): Promise<Moratoire> {
    const inscription = await this.prisma.client.inscription.findUnique({ where: { id: inscriptionId } });
    if (!inscription) throw erreurs.introuvable({ objet: 'Inscription' });
    const auteur = contexteCourant()!.utilisateurId!;
    const cree = await this.prisma.client.$transaction(async (tx) => {
      const existant = await tx.moratoire.findUnique({
        where: { inscriptionId_referenceDecision: { inscriptionId, referenceDecision: d.referenceDecision } },
      });
      if (existant) throw erreurs.regleMetier('erreurs.moratoire.referenceExistante', undefined, 'referenceDecision');
      const m = await tx.moratoire.create({
        data: { inscriptionId, ...d, semestres: [...new Set(d.semestres)].sort(), saisiParId: auteur },
        include: AVEC_DETAILS,
      });
      await this.audit.ecrire(tx, {
        action: 'MORATOIRE_SAISI',
        objet: 'Moratoire',
        objetId: m.id,
        nouvelleValeur: { inscriptionId, ...d },
      });
      return m;
    });
    return (await this.avecNoms([cree]))[0]!;
  }

  // Validation par le responsable de la faculté : le moratoire prend effet (RG-29).
  valider(id: string, version: number): Promise<Moratoire> {
    return this.changer(
      id,
      version,
      'MORATOIRE_VALIDE',
      (m) => this.enAttente(m),
      () => ({ valideParId: contexteCourant()!.utilisateurId!, valideLe: new Date() }),
    );
  }

  refuser(id: string, motif: string, version: number): Promise<Moratoire> {
    return this.changer(
      id,
      version,
      'MORATOIRE_REFUSE',
      (m) => this.enAttente(m),
      () => this.statut('REFUSE', motif),
      motif,
    );
  }

  annuler(id: string, motif: string, version: number): Promise<Moratoire> {
    return this.changer(
      id,
      version,
      'MORATOIRE_ANNULE',
      (m) => m.statut === 'ACTIF' && m.valideParId !== null,
      () => this.statut('ANNULE', motif),
      motif,
    );
  }

  private enAttente(m: { statut: string; valideParId: string | null }): boolean {
    return m.statut === 'ACTIF' && m.valideParId === null;
  }

  private statut(statut: 'REFUSE' | 'ANNULE', motif: string): Prisma.MoratoireUpdateInput {
    return { statut, motifStatut: motif, statutParId: contexteCourant()!.utilisateurId!, statutLe: new Date() };
  }

  private async changer(
    id: string,
    version: number,
    action: string,
    permis: (m: MoratoireDetaille) => boolean,
    donnees: () => Prisma.MoratoireUpdateInput,
    motif?: string,
  ): Promise<Moratoire> {
    const m = await this.prisma.client.$transaction(async (tx) => {
      const avant = await tx.moratoire.findUnique({ where: { id }, include: AVEC_DETAILS });
      if (!avant) throw erreurs.introuvable({ objet: 'Moratoire' });
      if (version !== avant.version) throw erreurs.versionPerimee();
      if (!permis(avant)) throw erreurs.etatInvalide({ statut: avant.statut });
      // Quatre yeux (F-61) : validation, refus et annulation sont refusés à celui qui a saisi le moratoire.
      this.habilitations.exigerAutreAuteur('F-61', [avant.saisiParId]);
      // La version lue est la condition de la mise à jour : une écriture concurrente échoue (aucune ligne modifiée).
      const n = await tx.moratoire.updateMany({
        where: { id, version: avant.version },
        data: { ...(donnees() as Prisma.MoratoireUpdateManyMutationInput), version: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      const apres = await tx.moratoire.findUniqueOrThrow({ where: { id }, include: AVEC_DETAILS });
      await this.audit.ecrire(tx, {
        action,
        objet: 'Moratoire',
        objetId: id,
        ancienneValeur: { statut: avant.statut, valideParId: avant.valideParId },
        nouvelleValeur: { statut: apres.statut, valideParId: apres.valideParId },
        motif: motif ?? null,
      });
      return apres;
    });
    return (await this.avecNoms([m]))[0]!;
  }

  // Forme de l'API, avec le nom de la personne qui a validé.
  private async avecNoms(lignes: MoratoireDetaille[]): Promise<Moratoire[]> {
    const ids = [...new Set(lignes.map((l) => l.valideParId).filter((x): x is string => x !== null))];
    const valideurs = new Map(
      (await this.prisma.client.utilisateur.findMany({ where: { id: { in: ids } } })).map((u) => [
        u.id,
        `${u.prenoms} ${u.nom}`.trim(),
      ]),
    );
    return lignes.map((m) => {
      const f = m.inscription.formation;
      return {
        id: m.id,
        inscriptionId: m.inscriptionId,
        annee: m.inscription.anneeLibelle,
        matricule: m.inscription.etudiant.matricule,
        noms: m.inscription.etudiant.noms,
        prenoms: m.inscription.etudiant.prenoms,
        formation: `${f.niveau.code} ${f.specialite?.code ?? f.filiere.code}`,
        referenceDecision: m.referenceDecision,
        dateDecision: m.dateDecision.toISOString(),
        echeance: m.echeance.toISOString(),
        semestres: m.semestres,
        montantDiffere: m.montantDiffere,
        motif: m.motif,
        statut: this.enAttente(m) ? 'EN_ATTENTE' : m.statut,
        validePar: m.valideParId ? (valideurs.get(m.valideParId) ?? null) : null,
        valideLe: m.valideLe?.toISOString() ?? null,
        motifStatut: m.motifStatut,
        version: m.version,
      };
    });
  }
}
