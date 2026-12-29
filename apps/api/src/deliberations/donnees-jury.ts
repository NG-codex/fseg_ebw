// Données du jury de synthèse (RG-44, DA-75) : synthèse annuelle (jury de passage) ou du cycle (jury de diplomation)
// de chaque étudiant des formations du jury, lue dans les seules exécutions du moteur (invariant 6) puis synthétisée
// par le moteur (synthetiserParcours, packages/calcul). Fonction isolée, sans effet de bord : le service des éditions
// (PV annuel, PV récapitulatif du cycle) pourra la remplacer ou la réutiliser sans toucher aux listes du jury.
// Pour chaque semestre d'une année, la session qui fait foi est le rattrapage s'il a un résultat pour l'inscription,
// sinon la session normale, parmi les sessions dont les résultats sont définitifs (délibérée, publiée, verrouillée).
// Les résultats retenus (RG-30, retenue active sur une de ces sessions) sont écartés : la liste du jury est publiée
// (invariant 14). Jury de diplomation : une année du cycle sans résultat du moteur (antérieure à l'application) est
// lue dans les acquis repris validés par RE (RG-26, parcours/annees-reprises.ts) ; des acquis repris en attente de
// validation ne comptent pas et l'étudiant est signalé (acquisEnAttente).
import { Decimal, synthetiserParcours, type AnneeJury, type CandidatJury, type PeriodeJury } from '@fseg/calcul';
import { JeuReglesSchema } from '@fseg/contrats';
import type { PrismaClient, Prisma } from '../generated/prisma/client.js';
import { erreurs } from '../commun/erreurs.js';
import { anneesReprises, type AnneeRepriseLue } from '../parcours/annees-reprises.js';
import { nomComplet } from '../resultats/resultats.outils.js';

type Client = PrismaClient | Prisma.TransactionClient;

export const ETATS_RESULTATS_DEFINITIFS = ['DELIBEREE', 'PUBLIEE', 'VERROUILLEE'] as const;

export interface CandidatIdentifie extends CandidatJury {
  matricule: string;
}

export interface DonneesJury {
  candidats: CandidatIdentifie[];
  retenus: number; // étudiants écartés : résultats retenus (RG-30)
  acquisEnAttente: string[]; // matricules : acquis repris non validés par RE, non comptés (RG-26)
}

const dec = (v: Prisma.Decimal | null): Decimal | null => (v === null ? null : new Decimal(v.toString()));

// Dernière exécution de chaque session définitive d'une année, rattrapage d'abord, par semestre.
async function executionsDeLAnnee(db: Client, anneeId: string) {
  const sessions = await db.session.findMany({
    where: { anneeId, etat: { in: [...ETATS_RESULTATS_DEFINITIFS] } },
    include: { executions: { orderBy: { numero: 'desc' }, take: 1 } },
  });
  const parSemestre = new Map<number, { sessionId: string; executionId: string; jeuReglesId: string }[]>();
  for (const s of [...sessions].sort((a, b) => (a.type === b.type ? 0 : a.type === 'RATTRAPAGE' ? -1 : 1))) {
    const e = s.executions[0];
    if (!e) continue;
    parSemestre.set(s.semestre, [
      ...(parSemestre.get(s.semestre) ?? []),
      { sessionId: s.id, executionId: e.id, jeuReglesId: e.jeuReglesId },
    ]);
  }
  return parSemestre;
}

// Synthèse des étudiants inscrits dans les formations du jury. Portée NIVEAU : l'année du jury. Portée CYCLE :
// toutes les inscriptions de l'étudiant dans les niveaux du cycle ; une année antérieure sans résultat définitif est
// celle des acquis repris validés ; sans eux (année non reprise ou acquis en attente), l'étudiant n'est pas admis.
export async function donneesJury(
  db: Client,
  jury: { anneeId: string; portee: 'NIVEAU' | 'CYCLE'; cycleId: string; formationIds: string[] },
): Promise<DonneesJury> {
  const inscrits = await db.inscription.findMany({
    where: { formationId: { in: jury.formationIds }, formation: { anneeId: jury.anneeId } },
    include: { etudiant: true },
  });
  const etudiantIds = inscrits.map((i) => i.etudiantId);
  const inscriptions =
    jury.portee === 'CYCLE'
      ? await db.inscription.findMany({
          where: { etudiantId: { in: etudiantIds }, formation: { niveau: { cycleId: jury.cycleId } } },
          include: { formation: { select: { anneeId: true } } },
        })
      : inscrits.map((i) => ({ ...i, formation: { anneeId: jury.anneeId } }));
  const annees = [...new Set(inscriptions.map((i) => i.formation.anneeId))];
  const executions = new Map(await Promise.all(annees.map(async (a) => [a, await executionsDeLAnnee(db, a)] as const)));
  const courantes = executions.get(jury.anneeId);
  if (!courantes?.get(1)?.length || !courantes.get(2)?.length)
    throw erreurs.regleMetier('erreurs.jurys.resultatsNonDefinitifs');

  const toutes = [...executions.values()].flatMap((m) => [...m.values()].flat());
  const [resultats, retenues, jeux] = await Promise.all([
    db.resultat.findMany({
      where: {
        executionId: { in: toutes.map((x) => x.executionId) },
        inscriptionId: { in: inscriptions.map((i) => i.id) },
        niveau: { in: ['SEMESTRE', 'ANNEE'] },
      },
    }),
    db.retenueResultats.findMany({
      where: {
        leveeLe: null,
        sessionId: { in: toutes.map((x) => x.sessionId) },
        inscriptionId: { in: inscrits.map((i) => i.id) },
      },
      select: { inscriptionId: true },
    }),
    db.jeuRegles.findMany({ where: { id: { in: [...new Set(toutes.map((x) => x.jeuReglesId))] } } }),
  ]);
  // Arrondi et grille : jeu de règles de la dernière exécution de l'année du jury (semestre 2).
  const jeu = jeux.find((j) => j.id === courantes.get(2)![0]!.jeuReglesId)!;
  const regles = JeuReglesSchema.parse(jeu.parametres);
  const cle = (inscriptionId: string, executionId: string, niveau: string) =>
    `${inscriptionId}|${executionId}|${niveau}`;
  const index = new Map(resultats.map((r) => [cle(r.inscriptionId, r.executionId, r.niveau), r]));
  const reprises =
    jury.portee === 'CYCLE'
      ? await anneesReprises(
          db,
          inscriptions.filter((i) => i.formation.anneeId !== jury.anneeId),
          regles,
        )
      : new Map<string, AnneeRepriseLue>();
  // Année reprise : une seule période, les crédits de sa maquette, ses acquis validés et leur moyenne.
  const repriseDe = (inscriptionId: string): AnneeJury | null => {
    const x = reprises.get(inscriptionId);
    if (!x?.valides || x.creditsRequis === null) return null;
    return {
      semestres: [{ credits: x.creditsRequis, creditsAcquis: x.creditsAcquis, moyenne: x.moyenne }],
      creditsAcquisAnnee: x.creditsAcquis,
    };
  };

  const anneeDe = (inscriptionId: string, anneeId: string): AnneeJury | null => {
    const parSemestre = executions.get(anneeId)!;
    const semestres: PeriodeJury[] = [];
    let bilan: Decimal | null = null;
    for (const semestre of [1, 2]) {
      const trouve = (parSemestre.get(semestre) ?? [])
        .map((x) => index.get(cle(inscriptionId, x.executionId, 'SEMESTRE')))
        .find((r) => r !== undefined);
      if (!trouve) return null;
      semestres.push({
        credits: dec(trouve.credits) ?? new Decimal(0),
        creditsAcquis: dec(trouve.creditsAcquis),
        moyenne: dec(trouve.noteDeliberee) ?? dec(trouve.noteCalculee),
      });
      if (semestre === 2)
        bilan = dec(index.get(cle(inscriptionId, trouve.executionId, 'ANNEE'))?.creditsAcquis ?? null);
    }
    return { semestres, creditsAcquisAnnee: bilan };
  };

  const retenus = new Set(retenues.map((r) => r.inscriptionId));
  const candidats: CandidatIdentifie[] = [];
  const acquisEnAttente: string[] = [];
  for (const i of inscrits) {
    if (retenus.has(i.id)) continue;
    const parcours = inscriptions.filter((x) => x.etudiantId === i.etudiantId);
    if (parcours.some((x) => reprises.get(x.id)?.enAttente)) acquisEnAttente.push(i.etudiant.matricule);
    const anneesEtudiant = parcours.map((x) => anneeDe(x.id, x.formation.anneeId) ?? repriseDe(x.id));
    const complet = anneesEtudiant.every((a) => a !== null);
    const synthese = synthetiserParcours(complet ? (anneesEtudiant as AnneeJury[]) : [], regles);
    candidats.push({
      etudiantId: i.etudiantId,
      nom: nomComplet(i.etudiant),
      matricule: i.etudiant.matricule,
      synthese,
    });
  }
  return { candidats, retenus: retenus.size, acquisEnAttente };
}
