// Complétude d'un PV des notes (RG-63, RG-64 ; décision de l'utilisateur du 23/12/2026, à confirmer par la FSEG).
// PV d'examen (par matière, par UE) : refusé tant qu'une épreuve de ses matières n'a pas toutes ses notes saisies et
// son anonymat levé, ou que les résultats de la session ne sont pas calculés ; aucun PV d'examen avant la levée.
// PV des notes de TD : refusé tant qu'une de ses matières n'a pas toutes ses notes de TD saisies et validées par le
// responsable des examens. Le refus (409 PV_INCOMPLET) porte la liste de ce qui manque (`params.manques`).
import type { ManquePv } from '@fseg/contrats';
import type { Session } from '../generated/prisma/client.js';
import { ErreurApi } from '../commun/erreurs.js';
import type { Langue } from '../commun/i18n.js';
import type { PrismaService } from '../prisma/prisma.service.js';

type Db = PrismaService['client'];
export interface MatierePvBase {
  id: string;
  code: string;
  intitule: string;
  intituleEn: string | null;
}

// États où les résultats de la dernière exécution du calcul font foi (§ 5 des règles).
const ETATS_CALCULES = new Set(['CALCULEE', 'PV_PROVISOIRE', 'DELIBEREE', 'PUBLIEE', 'VERROUILLEE']);

const intitule = (m: MatierePvBase, langue: Langue) => (langue === 'EN' && m.intituleEn ? m.intituleEn : m.intitule);

export function refusPvIncomplet(manques: ManquePv[]): void {
  if (manques.length) throw new ErreurApi(409, 'PV_INCOMPLET', { params: { manques } });
}

// RG-63 : épreuves des matières du PV dans la session (une épreuve par code de matière) ; une matière sans épreuve
// dans la session (personne ne la compose) n'attend rien.
export async function manquesPvExamen(
  db: Db,
  session: Pick<Session, 'id' | 'etat'>,
  calculee: boolean,
  matieres: MatierePvBase[],
  langue: Langue,
): Promise<ManquePv[]> {
  const parCode = new Map(matieres.map((m) => [m.code, m]));
  const epreuves = await db.epreuve.findMany({
    where: { sessionId: session.id, codeMatiere: { in: [...parCode.keys()] } },
    include: {
      copies: { where: { annulee: false }, select: { inscriptionId: true, _count: { select: { notes: true } } } },
    },
    orderBy: { codeMatiere: 'asc' },
  });
  const manques: ManquePv[] = [];
  for (const e of epreuves) {
    const m = parCode.get(e.codeMatiere)!;
    const ligne = { code: m.code, intitule: intitule(m, langue) };
    // Après la levée, un en-tête au matricule inconnu (non rattaché) n'est pas une note manquante d'un étudiant.
    const sansNote = e.copies.filter(
      (c) => c._count.notes === 0 && (!e.anonymatLeve || c.inscriptionId !== null),
    ).length;
    if (!e.anonymatLeve && (e.enTetesTerminesLe === null || e.notesTermineesLe === null))
      manques.push({ ...ligne, motif: 'SAISIE_NON_TERMINEE' });
    if (sansNote > 0) manques.push({ ...ligne, motif: 'NOTES_MANQUANTES', n: sansNote });
    if (!e.anonymatLeve) manques.push({ ...ligne, motif: 'ANONYMAT_NON_LEVE' });
  }
  if (!calculee || !ETATS_CALCULES.has(session.etat))
    manques.push({ code: null, intitule: null, motif: 'CALCUL_NON_FAIT' });
  return manques;
}

// RG-64 : chaque matière à TD du PV a ses notes de TD complètes (total calculé) pour tous les inscrits qui la
// suivent, et sa saisie validée par le responsable des examens (F-18).
export async function manquesPvTd(db: Db, matieres: MatierePvBase[], langue: Langue): Promise<ManquePv[]> {
  const manques: ManquePv[] = [];
  for (const m of matieres) {
    const ligne = { code: m.code, intitule: intitule(m, langue) };
    const inscrits = await db.inscription.findMany({
      where: { programme: { some: { matiereId: m.id, annulee: false, dispensee: false } } },
      select: {
        notesTd: { where: { matiereId: m.id }, orderBy: { version: 'desc' }, take: 1, select: { total: true } },
      },
    });
    const sansNote = inscrits.filter((i) => !i.notesTd[0] || i.notesTd[0].total === null).length;
    if (sansNote > 0) manques.push({ ...ligne, motif: 'NOTES_TD_MANQUANTES', n: sansNote });
    const saisie = await db.saisieTd.findUnique({ where: { matiereId: m.id }, select: { valideeLe: true } });
    if (!saisie?.valideeLe) manques.push({ ...ligne, motif: 'NOTES_TD_NON_VALIDEES' });
  }
  return manques;
}

// Zone « Observations » en bas d'un PV : motifs des levées d'anonymat faites malgré une alerte (circuit de validation
// du lot 2, décision de l'utilisateur du 23/12/2026). Ce motif n'est pas encore enregistré sur l'épreuve : les appelants
// ne le passent pas et la liste reste vide ; quand l'épreuve le portera, il suffit de le lire et de le passer ici.
export function observationsPv(epreuves: { codeMatiere: string; motifLeveeAlerte?: string | null }[]): string[] {
  return epreuves.flatMap((e) => (e.motifLeveeAlerte ? [`${e.codeMatiere} : ${e.motifLeveeAlerte}`] : []));
}
