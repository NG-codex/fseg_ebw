// Résultats d'une session (I2-08, É-14 ; partie 70) : lecture des résultats de la dernière exécution du calcul, tels
// que le moteur les a produits (aucun recalcul, critère 1 d'É-14). Vue « Par matière » (F-29 L ; périmètre ENS : ses
// matières, RG-40) et vues « Par UE » et « Semestre » (F-30 L). Les résultats retenus (RG-30) restent visibles ici,
// marqués (usage interne) ; le filtre de l'invariant 14 s'applique aux documents publiés.
import { Injectable } from '@nestjs/common';
import type {
  ExecutionResume,
  ResultatsMatiere,
  ResultatsRequete,
  ResultatsUe,
  ResultatsUeRequete,
  StatistiquesCredits,
  StatistiquesCreditsRequete,
} from '@fseg/contrats';
import type { ExecutionCalcul, Prisma, Resultat, Session } from '../generated/prisma/client.js';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { matieresDuPerimetre } from '../enseignants/perimetre.js';
import { libelleFormation } from '../parcours/programme.regles.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { nombre, nomComplet, note, pourcentage } from './resultats.outils.js';

// Formes JSON des sorties du moteur rangées avec l'exécution (décimaux en chaînes).
export interface StatistiqueStockee {
  niveau: 'MATIERE' | 'UE' | 'CREDITS_ANNUELS';
  referenceId: string;
  inscrits: number;
  presents: number;
  valides: number;
  tranches: {
    min: string;
    max: string;
    maxInclus: boolean;
    effectif: number;
    pourcentage: string;
    effectifCumule: number;
    pourcentageCumule: string;
  }[];
}
interface LigneClassementStockee {
  inscriptionId: string;
  rang: number;
}

export const AVEC_INSCRIPTION = {
  inscription: { include: { etudiant: true } },
  decision: { select: { id: true, dateJury: true, motif: true } },
} satisfies Prisma.ResultatInclude;
export type ResultatDetaille = Prisma.ResultatGetPayload<{ include: typeof AVEC_INSCRIPTION }>;

const MATIERE_DETAILLEE = {
  ue: { include: { formation: { include: { niveau: true, filiere: true, specialite: true } } } },
} satisfies Prisma.MatiereInclude;
type MatiereDetaillee = Prisma.MatiereGetPayload<{ include: typeof MATIERE_DETAILLEE }>;

const parNom = (a: ResultatDetaille, b: ResultatDetaille) =>
  nomComplet(a.inscription.etudiant).localeCompare(nomComplet(b.inscription.etudiant), 'fr') ||
  a.inscription.etudiant.matricule.localeCompare(b.inscription.etudiant.matricule);

@Injectable()
export class ResultatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly habilitations: HabilitationsService,
  ) {}

  // ── outils partagés avec le PV des notes (éditions)

  async session(id: string): Promise<Session> {
    const s = await this.prisma.client.session.findUnique({ where: { id } });
    if (!s) throw erreurs.introuvable({ objet: 'Session' });
    return s;
  }

  derniereExecution(sessionId: string): Promise<ExecutionCalcul | null> {
    return this.prisma.client.executionCalcul.findFirst({ where: { sessionId }, orderBy: { numero: 'desc' } });
  }

  resume(e: ExecutionCalcul): ExecutionResume {
    return { id: e.id, numero: e.numero, reference: e.reference, date: e.creeLe.toISOString(), auteur: null };
  }

  statistiques(e: ExecutionCalcul, niveau: StatistiqueStockee['niveau'], ids: Set<string>): StatistiqueStockee[] {
    return (e.statistiques as unknown as StatistiqueStockee[]).filter(
      (x) => x.niveau === niveau && ids.has(x.referenceId),
    );
  }

  // Résultats de matière de l'exécution, triés par noms (ordre alphabétique, partie 50 G1).
  async lignesMatieres(executionId: string, matiereIds: string[]): Promise<ResultatDetaille[]> {
    const lignes = await this.prisma.client.resultat.findMany({
      where: { executionId, niveau: 'MATIERE', referenceId: { in: matiereIds } },
      include: AVEC_INSCRIPTION,
    });
    return lignes.sort(parNom);
  }

  // Numéros d'anonymat des copies de la session (après levée d'anonymat), par inscription et code de matière.
  async anonymats(sessionId: string): Promise<Map<string, string>> {
    const copies = await this.prisma.client.copie.findMany({
      where: { annulee: false, inscriptionId: { not: null }, epreuve: { sessionId } },
      select: { inscriptionId: true, numeroAnonymat: true, epreuve: { select: { codeMatiere: true } } },
    });
    return new Map(copies.map((c) => [`${c.inscriptionId}|${c.epreuve.codeMatiere}`, c.numeroAnonymat]));
  }

  // Inscriptions dont les résultats de la session sont retenus (RG-30), retenue active.
  async retenues(sessionId: string): Promise<Set<string>> {
    const r = await this.prisma.client.retenueResultats.findMany({
      where: { sessionId, leveeLe: null },
      select: { inscriptionId: true },
    });
    return new Set(r.map((x) => x.inscriptionId));
  }

  // ── GET /sessions/{id}/resultats (F-29 L) : par matière

  async parMatiere(sessionId: string, r: ResultatsRequete): Promise<ResultatsMatiere> {
    const s = await this.session(sessionId);
    const permises = await this.matieresPermises();
    if (permises && r.matiere && !permises.has(r.matiere))
      throw erreurs.droitInsuffisant({ fonction: 'F-29', niveau: 'L', perimetre: 'matieres' });
    const e = await this.derniereExecution(s.id);
    if (!e) return { execution: null, matieres: [], lignes: [], statistiques: [] };

    const calculees = await this.prisma.client.resultat.findMany({
      where: { executionId: e.id, niveau: 'MATIERE' },
      distinct: ['referenceId'],
      select: { referenceId: true },
    });
    const matieres = (
      await this.prisma.client.matiere.findMany({
        where: {
          AND: [
            { id: { in: calculees.map((c) => c.referenceId) } },
            r.matiere ? { id: r.matiere } : {},
            r.ue ? { ueId: r.ue } : {},
            r.formation ? { ue: { formationId: r.formation } } : {},
          ],
        },
        include: MATIERE_DETAILLEE,
      })
    )
      .filter((m) => !permises || permises.has(m.id))
      .sort((a, b) => this.cleMatiere(a).localeCompare(this.cleMatiere(b)));
    const ids = matieres.map((m) => m.id);
    const [lignes, anonymats, retenues] = await Promise.all([
      this.lignesMatieres(e.id, ids),
      this.anonymats(s.id),
      this.retenues(s.id),
    ]);
    const codes = new Map(matieres.map((m) => [m.id, m.code]));
    const anglais = contexteCourant()?.langue === 'EN';
    return {
      execution: this.resume(e),
      matieres: matieres.map((m) => ({
        id: m.id,
        code: m.code,
        intitule: anglais && m.intituleEn ? m.intituleEn : m.intitule,
        credits: nombre(m.credits)!,
        avecTd: m.poidsTd > 0,
        ue: { id: m.ue.id, code: m.ue.code, intitule: anglais && m.ue.intituleEn ? m.ue.intituleEn : m.ue.intitule },
        formation: { id: m.ue.formationId, intitule: libelleFormation(m.ue.formation) },
      })),
      lignes: lignes.map((l) => ({
        inscriptionId: l.inscriptionId,
        matricule: l.inscription.etudiant.matricule,
        nomsPrenoms: nomComplet(l.inscription.etudiant),
        redoublant: l.inscription.statut === 'REDOUBLANT',
        formationId: l.inscription.formationId,
        matiereId: l.referenceId,
        typeLigne: l.typeLigne,
        dispensee: l.dispensee,
        numeroAnonymat: anonymats.get(`${l.inscriptionId}|${codes.get(l.referenceId)}`) ?? null,
        noteTd: note(l.noteTd),
        noteTpe: note(l.noteTpe),
        noteExamen: note(l.noteExamen),
        noteExamenDeliberee: note(l.noteExamenDeliberee),
        noteCalculee: note(l.noteCalculee),
        noteDeliberee: note(l.noteDeliberee),
        decision: l.decision
          ? { id: l.decision.id, dateJury: l.decision.dateJury.toISOString(), motif: l.decision.motif }
          : null,
        statut: l.statut,
        credits: nombre(l.credits),
        creditsAcquis: nombre(l.creditsAcquis),
        acquisition: l.acquisition,
        cote: l.lettre,
        mention: anglais ? (l.mentionEn ?? l.mention) : l.mention,
        mentionRattrapage: l.mentionRattrapage,
        retenue: retenues.has(l.inscriptionId),
      })),
      statistiques: this.statistiques(e, 'MATIERE', new Set(ids)).map((x) => this.statistique(x)),
    };
  }

  // ── GET /sessions/{id}/resultats/credits (F-30 L) : statistiques annuelles des crédits d'une formation (RG-28),
  // telles que la dernière exécution du moteur les a rangées (session du semestre 2).

  async creditsAnnuels(sessionId: string, r: StatistiquesCreditsRequete): Promise<StatistiquesCredits> {
    const s = await this.session(sessionId);
    const formation = await this.prisma.client.formation.findUnique({
      where: { id: r.formation },
      include: { niveau: true, filiere: true, specialite: true },
    });
    if (!formation || formation.anneeId !== s.anneeId) throw erreurs.introuvable({ objet: 'Formation' });
    const e = await this.derniereExecution(s.id);
    const [statistique] = e ? this.statistiques(e, 'CREDITS_ANNUELS', new Set([formation.id])) : [];
    return {
      execution: e ? this.resume(e) : null,
      formation: { id: formation.id, intitule: libelleFormation(formation) },
      statistique: statistique ? this.statistique(statistique) : null,
    };
  }

  // ── GET /sessions/{id}/resultats/ue (F-30 L) : par UE et semestre, pour une formation

  async parUe(sessionId: string, r: ResultatsUeRequete): Promise<ResultatsUe> {
    const s = await this.session(sessionId);
    const formation = await this.prisma.client.formation.findUnique({
      where: { id: r.formation },
      include: {
        niveau: true,
        filiere: true,
        specialite: true,
        ues: {
          where: { semestre: s.semestre, ...(r.ue ? { id: r.ue } : {}) },
          include: { matieres: { orderBy: { code: 'asc' } } },
          orderBy: { code: 'asc' },
        },
      },
    });
    if (!formation || formation.anneeId !== s.anneeId) throw erreurs.introuvable({ objet: 'Formation' });
    const anglais = contexteCourant()?.langue === 'EN';
    const intitule = (x: { intitule: string; intituleEn: string | null }) =>
      anglais && x.intituleEn ? x.intituleEn : x.intitule;
    const ues = formation.ues.map((u) => ({
      id: u.id,
      code: u.code,
      intitule: intitule(u),
      credits: nombre(u.credits)!,
      matieres: u.matieres.map((m) => ({ id: m.id, code: m.code, intitule: intitule(m), credits: nombre(m.credits)! })),
    }));
    const vide = { formation: { id: formation.id, intitule: libelleFormation(formation) }, ues };
    const e = await this.derniereExecution(s.id);
    if (!e) return { execution: null, ...vide, regleNonDefinie: false, lignes: [], statistiques: [] };

    const resultats = await this.prisma.client.resultat.findMany({
      where: { executionId: e.id, inscription: { formationId: formation.id } },
      include: AVEC_INSCRIPTION,
    });
    const retenues = await this.retenues(s.id);
    const rangs = new Map(
      (e.classement as unknown as LigneClassementStockee[]).map((c) => [c.inscriptionId, c.rang] as const),
    );
    const parInscription = new Map<string, ResultatDetaille[]>();
    for (const x of resultats) parInscription.set(x.inscriptionId, [...(parInscription.get(x.inscriptionId) ?? []), x]);
    const premiers = [...parInscription.values()].map((l) => l[0]!).sort(parNom);
    const trouver = (l: Resultat[], niveau: Resultat['niveau'], referenceId?: string) =>
      l.find((x) => x.niveau === niveau && (referenceId === undefined || x.referenceId === referenceId));
    return {
      execution: this.resume(e),
      ...vide,
      regleNonDefinie: (e.anomalies as { code: string }[]).some((a) => a.code === 'REGLE_NON_DEFINIE'),
      lignes: premiers.map((p) => {
        const l = parInscription.get(p.inscriptionId)!;
        const semestre = trouver(l, 'SEMESTRE');
        const annee = trouver(l, 'ANNEE');
        return {
          inscriptionId: p.inscriptionId,
          matricule: p.inscription.etudiant.matricule,
          nomsPrenoms: nomComplet(p.inscription.etudiant),
          retenue: retenues.has(p.inscriptionId),
          ues: formation.ues
            .filter((u) => trouver(l, 'UE', u.id))
            .map((u) => {
              const x = trouver(l, 'UE', u.id)!;
              return {
                ueId: u.id,
                moyenneCalculee: note(x.noteCalculee),
                moyenneDeliberee: note(x.noteDeliberee),
                cote: x.lettre,
                credits: nombre(x.credits),
                creditsAcquis: nombre(x.creditsAcquis),
                statut: x.statut,
                parDecisionJury: x.acquisition === 'DECISION_JURY',
                matieres: u.matieres
                  .map((m) => trouver(l, 'MATIERE', m.id))
                  .filter((m) => m !== undefined)
                  .map((m) => ({
                    matiereId: m.referenceId,
                    noteCalculee: note(m.noteCalculee),
                    noteDeliberee: note(m.noteDeliberee),
                    statut: m.statut,
                    acquisition: m.acquisition,
                    compensee: m.acquisition === 'COMPENSATION',
                    mentionRattrapage: m.mentionRattrapage,
                  })),
              };
            }),
          semestre: semestre
            ? {
                moyenneCalculee: note(semestre.noteCalculee),
                moyenneDeliberee: note(semestre.noteDeliberee),
                mgp: note(semestre.mgp),
                cote: semestre.lettre,
                credits: nombre(semestre.credits),
                creditsAcquis: nombre(semestre.creditsAcquis),
                statut: semestre.statut,
                rang: rangs.get(p.inscriptionId) ?? null,
              }
            : null,
          annee: annee
            ? { creditsCalcules: nombre(annee.creditsCalcules), creditsAcquis: nombre(annee.creditsAcquis) }
            : null,
        };
      }),
      statistiques: this.statistiques(e, 'UE', new Set(formation.ues.map((u) => u.id))).map((x) => this.statistique(x)),
    };
  }

  // ── interne

  // Périmètre de F-29 L : null = toutes les matières ; sinon celles où l'enseignant a une affectation VALIDEE en
  // cours (RG-40).
  private matieresPermises(): Promise<Set<string> | null> {
    const contexte = contexteCourant();
    return matieresDuPerimetre(
      this.prisma.client,
      this.habilitations,
      { profils: contexte?.profils ?? [], utilisateurId: contexte?.utilisateurId ?? '' },
      'F-29',
    );
  }

  private cleMatiere(m: MatiereDetaillee): string {
    return `${libelleFormation(m.ue.formation)}|${m.ue.code}|${m.code}`;
  }

  private statistique(x: StatistiqueStockee): ResultatsMatiere['statistiques'][number] {
    return {
      referenceId: x.referenceId,
      inscrits: x.inscrits,
      presents: x.presents,
      valides: x.valides,
      tauxReussite: pourcentage(x.valides, x.inscrits),
      tranches: x.tranches,
    };
  }
}
