// Onglet « Notes et résultats » de la fiche étudiant (É-06, F-60 L, DA-68) : par année et par session, les résultats
// de la dernière exécution du calcul (invariant 6 : produits par le moteur, jamais recalculés ici), les notes de TD et
// les notes d'examen, versions courantes seulement.
// - Anonymat (invariant 3) : une note d'examen n'est servie que si l'anonymat de son épreuve est levé ; le calcul
//   n'est possible qu'après la levée (état ANONYMAT_LEVE), donc les résultats n'en révèlent aucune avant.
// - Résultats retenus (RG-30, invariant 14) : la fiche est une consultation interne, comme la liste interne des
//   résultats retenus ; la retenue active est signalée, et les résultats ne sont servis qu'au droit de suivre les
//   retenues (F-62 L). Sans ce droit, la session porte `masque: true` et aucun résultat ni note d'examen.
// - Périmètre « matieres » de l'enseignant (F-60) : ses matières seulement, sans les lignes d'UE, de semestre et
//   d'année.
import { Injectable } from '@nestjs/common';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { matieresDuPerimetre } from '../enseignants/perimetre.js';
import { PrismaService } from '../prisma/prisma.service.js';

type Decimal = { toString(): string } | null;
const texte = (d: Decimal) => (d === null ? null : d.toString());

export type LigneResultatFiche = {
  niveau: 'MATIERE' | 'UE' | 'SEMESTRE' | 'ANNEE';
  referenceId: string;
  code: string | null;
  intitule: string | null;
  intituleEn: string | null;
  noteTd: string | null;
  noteExamen: string | null;
  noteCalculee: string | null;
  noteDeliberee: string | null;
  statut: string | null;
  credits: string | null;
  creditsAcquis: string | null;
  mention: string | null;
};

export type NoteFiche = {
  matiereId: string;
  code: string;
  intitule: string;
  intituleEn: string | null;
  note: string | null;
  presence?: string;
};

export type SessionFiche = {
  sessionId: string;
  semestre: number;
  type: string;
  etat: string;
  execution: { reference: string; le: string } | null;
  retenue: { motif: string; montantDu: number | null } | null;
  masque: boolean;
  resultats: LigneResultatFiche[];
  notesExamen: NoteFiche[];
};

export type AnneeFiche = {
  annee: string;
  inscriptionId: string;
  formation: string;
  notesTd: NoteFiche[];
  sessions: SessionFiche[];
};

const ORDRE_NIVEAU = { MATIERE: 0, UE: 1, SEMESTRE: 2, ANNEE: 3 } as const;

@Injectable()
export class FicheResultatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly habilitations: HabilitationsService,
  ) {}

  async resultats(etudiantId: string): Promise<AnneeFiche[]> {
    const db = this.prisma.client;
    if (!(await db.etudiant.count({ where: { id: etudiantId } }))) throw erreurs.introuvable({ objet: 'Etudiant' });
    const ctx = contexteCourant();
    const profils = ctx?.profils ?? [];
    const perimetre = await matieresDuPerimetre(
      db,
      this.habilitations,
      { profils, utilisateurId: ctx?.utilisateurId ?? '' },
      'F-60',
    );
    const voitRetenus = this.habilitations.autorise(profils, 'F-62', 'L');
    const garder = (matiereId: string) => perimetre === null || perimetre.has(matiereId);

    const inscriptions = await db.inscription.findMany({
      where: { etudiantId },
      include: { formation: { include: { niveau: true, filiere: true, specialite: true } } },
      orderBy: { date: 'desc' },
    });
    const ids = inscriptions.map((i) => i.id);

    // Résultats : dernière exécution de chaque session où l'étudiant a été calculé.
    const sessionsCalculees = await db.resultat.findMany({
      where: { inscriptionId: { in: ids } },
      distinct: ['sessionId'],
      select: { sessionId: true },
    });
    const executions = await db.executionCalcul.findMany({
      where: { sessionId: { in: sessionsCalculees.map((s) => s.sessionId) } },
      orderBy: { numero: 'desc' },
      select: { id: true, sessionId: true, reference: true, creeLe: true },
    });
    const derniere = new Map<string, (typeof executions)[number]>();
    for (const e of executions) if (!derniere.has(e.sessionId)) derniere.set(e.sessionId, e);
    const resultats = await db.resultat.findMany({
      where: { inscriptionId: { in: ids }, executionId: { in: [...derniere.values()].map((e) => e.id) } },
    });

    // Notes de TD : version courante (la plus haute) par matière.
    const notesTd = await db.noteTd.findMany({
      where: { inscriptionId: { in: ids } },
      orderBy: { version: 'desc' },
      include: { matiere: { select: { id: true, code: true, intitule: true, intituleEn: true } } },
    });

    // Notes d'examen : copies non annulées des épreuves dont l'anonymat est levé (invariant 3), version courante.
    const copies = await db.copie.findMany({
      where: { inscriptionId: { in: ids }, annulee: false, epreuve: { anonymatLeve: true } },
      include: {
        epreuve: {
          select: { sessionId: true, matiere: { select: { id: true, code: true, intitule: true, intituleEn: true } } },
        },
        notes: { orderBy: { version: 'desc' }, take: 1 },
      },
    });

    const retenues = await db.retenueResultats.findMany({
      where: { inscriptionId: { in: ids }, leveeLe: null },
    });

    const sessionIds = new Set([...resultats.map((r) => r.sessionId), ...copies.map((c) => c.epreuve.sessionId)]);
    const sessions = await db.session.findMany({
      where: { id: { in: [...sessionIds] } },
      include: { annee: true },
    });

    const matiereIds = new Set(resultats.filter((r) => r.niveau === 'MATIERE').map((r) => r.referenceId));
    const ueIds = new Set(resultats.filter((r) => r.niveau === 'UE').map((r) => r.referenceId));
    const [matieres, ues] = await Promise.all([
      db.matiere.findMany({
        where: { id: { in: [...matiereIds] } },
        select: { id: true, code: true, intitule: true, intituleEn: true },
      }),
      db.ue.findMany({
        where: { id: { in: [...ueIds] } },
        select: { id: true, code: true, intitule: true, intituleEn: true },
      }),
    ]);
    const libelles = new Map([...matieres, ...ues].map((m) => [m.id, m]));

    return inscriptions.map((i) => {
      const vus = new Set<string>();
      const td: NoteFiche[] = [];
      for (const n of notesTd) {
        if (n.inscriptionId !== i.id || vus.has(n.matiereId) || !garder(n.matiereId)) continue;
        vus.add(n.matiereId);
        td.push({ ...this.matiere(n.matiere), note: texte(n.total) });
      }
      const sessionsAnnee = sessions
        .filter((s) => s.annee.libelle === i.anneeLibelle)
        .filter(
          (s) =>
            resultats.some((r) => r.sessionId === s.id && r.inscriptionId === i.id) ||
            copies.some((c) => c.epreuve.sessionId === s.id && c.inscriptionId === i.id),
        )
        .sort((a, b) => a.semestre - b.semestre || a.type.localeCompare(b.type))
        .map((s): SessionFiche => {
          const retenue = retenues.find((r) => r.sessionId === s.id && r.inscriptionId === i.id);
          const masque = !!retenue && !voitRetenus;
          const execution = derniere.get(s.id);
          return {
            sessionId: s.id,
            semestre: s.semestre,
            type: s.type,
            etat: s.etat,
            execution: execution ? { reference: execution.reference, le: execution.creeLe.toISOString() } : null,
            retenue: retenue ? { motif: retenue.motif, montantDu: retenue.montantDu } : null,
            masque,
            resultats: masque
              ? []
              : resultats
                  .filter((r) => r.sessionId === s.id && r.inscriptionId === i.id)
                  .filter((r) => (r.niveau === 'MATIERE' ? garder(r.referenceId) : perimetre === null))
                  .sort(
                    (a, b) =>
                      ORDRE_NIVEAU[a.niveau] - ORDRE_NIVEAU[b.niveau] ||
                      (libelles.get(a.referenceId)?.code ?? a.referenceId).localeCompare(
                        libelles.get(b.referenceId)?.code ?? b.referenceId,
                      ),
                  )
                  .map((r) => {
                    const l = libelles.get(r.referenceId);
                    return {
                      niveau: r.niveau,
                      referenceId: r.referenceId,
                      code: l?.code ?? null,
                      intitule: l?.intitule ?? null,
                      intituleEn: l?.intituleEn ?? null,
                      noteTd: texte(r.noteTd),
                      noteExamen: texte(r.noteExamenDeliberee ?? r.noteExamen),
                      noteCalculee: texte(r.noteCalculee),
                      noteDeliberee: texte(r.noteDeliberee),
                      statut: r.statut,
                      credits: texte(r.credits),
                      creditsAcquis: texte(r.creditsAcquis),
                      mention: r.mention,
                    };
                  }),
            notesExamen: masque
              ? []
              : copies
                  .filter((c) => c.epreuve.sessionId === s.id && c.inscriptionId === i.id)
                  .filter((c) => garder(c.epreuve.matiere.id))
                  .map((c) => ({
                    ...this.matiere(c.epreuve.matiere),
                    note: texte(c.notes[0]?.note ?? null),
                    presence: c.notes[0]?.presence,
                  }))
                  .sort((a, b) => a.code.localeCompare(b.code)),
          };
        });
      return {
        annee: i.anneeLibelle,
        inscriptionId: i.id,
        formation: `${i.formation.niveau.code} ${i.formation.specialite?.code ?? i.formation.filiere.code}`,
        notesTd: td.sort((a, b) => a.code.localeCompare(b.code)),
        sessions: sessionsAnnee,
      };
    });
  }

  private matiere(m: { id: string; code: string; intitule: string; intituleEn: string | null }) {
    return { matiereId: m.id, code: m.code, intitule: m.intitule, intituleEn: m.intituleEn };
  }
}
