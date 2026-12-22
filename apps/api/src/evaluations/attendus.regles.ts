// Inscrits attendus aux épreuves d'une session, par code de matière : une seule règle pour la feuille de présence
// (É-17) et pour la cohérence des effectifs (RG-58), afin que l'effectif affiché à l'écran soit celui de la feuille
// sur laquelle les présents sont comptés.
//   Session normale : inscriptions dont le programme utilisable porte la matière, ligne non annulée ni dispensée,
//   toutes formations confondues (RG-19).
//   Session de rattrapage : admis au rattrapage de la matière par la dernière exécution du calcul de la session
//   normale du même semestre.
import type { Prisma } from '../generated/prisma/client.js';
import { lignesComposant } from '../parcours/programme.regles.js';

type Tx = Prisma.TransactionClient;

export interface SessionDesAttendus {
  anneeId: string;
  semestre: number;
  type: 'NORMALE' | 'RATTRAPAGE';
}

// `codeMatiere` : limite la lecture à une épreuve. Chaque inscription n'est comptée qu'une fois par code.
export async function inscritsAttendus(
  db: Tx,
  s: SessionDesAttendus,
  codeMatiere?: string,
): Promise<Map<string, string[]>> {
  const parCode = new Map<string, Set<string>>();
  const ajouter = (code: string, inscriptionId: string) => {
    const ids = parCode.get(code) ?? new Set<string>();
    parCode.set(code, ids.add(inscriptionId));
  };
  if (s.type === 'NORMALE') {
    const lignes = await db.ligneProgramme.findMany({
      where: lignesComposant(s.anneeId, s.semestre, codeMatiere),
      select: { inscriptionId: true, matiere: { select: { code: true } } },
    });
    for (const l of lignes) ajouter(l.matiere.code, l.inscriptionId);
  } else {
    const normale = await db.session.findUnique({
      where: { anneeId_semestre_type: { anneeId: s.anneeId, semestre: s.semestre, type: 'NORMALE' } },
      select: { id: true },
    });
    const execution = normale
      ? await db.executionCalcul.findFirst({ where: { sessionId: normale.id }, orderBy: { numero: 'desc' } })
      : null;
    const admis = (execution?.admisRattrapage ?? []) as { inscriptionId: string; matiereIds: string[] }[];
    const matieres = await db.matiere.findMany({
      where: {
        id: { in: [...new Set(admis.flatMap((a) => a.matiereIds))] },
        ...(codeMatiere ? { code: codeMatiere } : {}),
      },
      select: { id: true, code: true },
    });
    const codes = new Map(matieres.map((m) => [m.id, m.code]));
    for (const a of admis)
      for (const matiereId of a.matiereIds) {
        const code = codes.get(matiereId);
        if (code) ajouter(code, a.inscriptionId);
      }
  }
  return new Map([...parCode].map(([code, ids]) => [code, [...ids]]));
}
