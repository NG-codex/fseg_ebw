// Programme de l'inscription (I1-12, partie utile aux examens ; RG-19, É-22, F-58) : génération des lignes
// COURANTE depuis la maquette de la formation, consultation, validation par le responsable des examens.
// Hors de cette partie (à venir avec É-22) : lignes REPRISE et DETTE saisies à la main (RG-22), dispenses par
// les acquis (RG-20) — d'ici là, une matière acquise est refusée à la saisie de l'en-tête (422 MATIERE_ACQUISE).
// Jamais de suppression : une ligne existante n'est ni modifiée ni retirée par une nouvelle génération.
import { Injectable } from '@nestjs/common';
import type { BilanGeneration, GenerationProgrammes, Programme } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { libelleFormation, programmeUtilisable, validationRequise } from './programme.regles.js';

type Tx = Prisma.TransactionClient;

const AVEC_PROGRAMME = {
  formation: { include: { niveau: true, filiere: true, specialite: true } },
  programme: { include: { matiere: { include: { ue: true } } } },
} satisfies Prisma.InscriptionInclude;

@Injectable()
export class ProgrammeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async lire(inscriptionId: string): Promise<Programme> {
    const i = await this.prisma.client.inscription.findUnique({
      where: { id: inscriptionId },
      include: AVEC_PROGRAMME,
    });
    if (!i) throw erreurs.introuvable({ objet: 'Inscription' });
    const validePar = i.programmeValideParId
      ? await this.prisma.client.utilisateur.findUnique({ where: { id: i.programmeValideParId } })
      : null;
    const lignes = [...i.programme].sort(
      (a, b) => a.matiere.ue.semestre - b.matiere.ue.semestre || a.matiere.code.localeCompare(b.matiere.code),
    );
    return {
      inscriptionId: i.id,
      statutInscription: i.statut,
      formation: libelleFormation(i.formation),
      validationRequise: validationRequise(i.statut),
      utilisable: programmeUtilisable(i) && lignes.length > 0,
      valideLe: i.programmeValideLe?.toISOString() ?? null,
      validePar: validePar ? `${validePar.prenoms} ${validePar.nom}`.trim() : null,
      lignes: lignes.map((l) => ({
        id: l.id,
        matiereId: l.matiereId,
        code: l.matiere.code,
        intitule: l.matiere.intitule,
        intituleEn: l.matiere.intituleEn,
        ue: l.matiere.ue.code,
        semestre: l.matiere.ue.semestre,
        credits: l.matiere.credits.toFixed(2),
        type: l.type,
        dispensee: l.dispensee,
        annulee: l.annulee,
        motif: l.motif,
      })),
    };
  }

  async generer(inscriptionId: string): Promise<Programme> {
    const i = await this.prisma.client.inscription.findUnique({ where: { id: inscriptionId } });
    if (!i) throw erreurs.introuvable({ objet: 'Inscription' });
    if (i.programmeValideParId) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.programme.dejaValide' });
    await this.prisma.client.$transaction((tx) => this.genererUne(tx, inscriptionId, i.formationId));
    return this.lire(inscriptionId);
  }

  // Génération groupée (É-22 « Générer les programmes du niveau ») : une formation, ou toute une année.
  async genererPlusieurs(g: GenerationProgrammes): Promise<BilanGeneration> {
    const where: Prisma.InscriptionWhereInput = g.formation
      ? { formationId: g.formation }
      : { formation: { anneeId: g.annee } };
    const inscriptions = await this.prisma.client.inscription.findMany({ where, orderBy: { id: 'asc' } });
    const aGenerer = inscriptions.filter((i) => !i.programmeValideParId);
    let lignesCreees = 0;
    let generees = 0;
    await this.prisma.client.$transaction(
      async (tx) => {
        for (const i of aGenerer) {
          const n = await this.genererUne(tx, i.id, i.formationId);
          lignesCreees += n;
          if (n > 0) generees += 1;
        }
      },
      { timeout: 120_000 },
    );
    return { inscriptions: generees, lignesCreees, programmesValidesIgnores: inscriptions.length - aGenerer.length };
  }

  // Une ligne COURANTE par matière de la formation qui n'en a pas encore (RG-19) ; journal PROGRAMME_GENERE.
  private async genererUne(tx: Tx, inscriptionId: string, formationId: string): Promise<number> {
    const matieres = await tx.matiere.findMany({ where: { ue: { formationId } }, select: { id: true, code: true } });
    const existantes = new Set(
      (await tx.ligneProgramme.findMany({ where: { inscriptionId }, select: { matiereId: true } })).map(
        (l) => l.matiereId,
      ),
    );
    const nouvelles = matieres.filter((m) => !existantes.has(m.id));
    if (!nouvelles.length) return 0;
    const auteur = contexteCourant()!.utilisateurId!;
    const { count } = await tx.ligneProgramme.createMany({
      data: nouvelles.map((m) => ({ inscriptionId, matiereId: m.id, type: 'COURANTE' as const, creeParId: auteur })),
      skipDuplicates: true,
    });
    await this.audit.ecrire(tx, {
      action: 'PROGRAMME_GENERE',
      objet: 'Inscription',
      objetId: inscriptionId,
      nouvelleValeur: { lignesCreees: count, matieres: nouvelles.map((m) => m.code) },
    });
    return count;
  }

  // Validation par le responsable des examens (F-58 V) : exigée pour REDOUBLANT et PASSAGE_CONDITIONNEL (RG-19).
  async valider(inscriptionId: string): Promise<Programme> {
    await this.prisma.client.$transaction(async (tx) => {
      const i = await tx.inscription.findUnique({ where: { id: inscriptionId }, include: { programme: true } });
      if (!i) throw erreurs.introuvable({ objet: 'Inscription' });
      if (!i.programme.length) throw erreurs.regleMetier('erreurs.programme.vide');
      const auteur = contexteCourant()!.utilisateurId!;
      const n = await tx.inscription.updateMany({
        where: { id: inscriptionId, programmeValideParId: null },
        data: { programmeValideParId: auteur, programmeValideLe: new Date() },
      });
      if (n.count === 0) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.programme.dejaValide' });
      await this.audit.ecrire(tx, {
        action: 'PROGRAMME_VALIDE',
        objet: 'Inscription',
        objetId: inscriptionId,
        nouvelleValeur: { statut: i.statut, lignes: i.programme.length },
      });
    });
    return this.lire(inscriptionId);
  }
}
