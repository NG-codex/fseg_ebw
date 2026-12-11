// Règles de lecture des copies partagées par les sessions et les évaluations : note courante (dernière version,
// invariant 1), complétude d'une épreuve (É-12), plage de numéros (É-10), séparation des saisies (RG-39, RG-50).
import type { Prisma } from '../generated/prisma/client.js';

type Tx = Prisma.TransactionClient;

// Dernière version de la note d'une copie : à inclure dans chaque lecture de copie.
export const NOTE_COURANTE = {
  notes: { orderBy: { version: 'desc' as const }, take: 1 },
} satisfies Prisma.CopieInclude;

export interface PlageNumeros {
  debut: string;
  fin: string;
  formationId: string | null;
}

export function lirePlages(json: Prisma.JsonValue): PlageNumeros[] {
  return Array.isArray(json) ? (json as unknown as PlageNumeros[]) : [];
}

// Hors plage : le numéro n'est dans aucune plage applicable (celle de la formation de l'étudiant si elle existe,
// sinon la plage générale). Sans plage applicable, rien n'est signalé.
export function horsPlage(numero: string, plages: PlageNumeros[], formationId: string | null): boolean {
  const propres = formationId ? plages.filter((p) => p.formationId === formationId) : [];
  const applicables = propres.length ? propres : plages.filter((p) => p.formationId === null);
  if (!applicables.length) return false;
  const n = Number(numero);
  return !applicables.some((p) => n >= Number(p.debut) && n <= Number(p.fin));
}

// Complétude d'une épreuve avant contrôle (É-12) : fins de saisie enregistrées et une note (ou ABSENT) sur chaque
// copie non annulée.
export async function completude(tx: Tx, epreuveId: string) {
  const e = await tx.epreuve.findUniqueOrThrow({
    where: { id: epreuveId },
    include: { copies: { where: { annulee: false }, include: NOTE_COURANTE } },
  });
  const sansNote = e.copies.filter((c) => c.notes.length === 0).length;
  return {
    epreuveId: e.id,
    code: e.codeMatiere,
    enTetesTermines: e.enTetesTerminesLe !== null,
    notesTerminees: e.notesTermineesLe !== null,
    copiesSansNote: sansNote,
    complete: e.enTetesTerminesLe !== null && e.notesTermineesLe !== null && sansNote === 0,
  };
}

// Séparation (RG-39, RG-50 `bloquant_toujours`, invariant 3), épreuve par épreuve et quel que soit le mode :
// celui qui a vu la correspondance anonymat ↔ étudiant d'une épreuve (en-têtes saisis, annulés ou rattachés,
// vue complète consultée avant la levée) n'en saisit ni n'en lit les notes, et inversement.
export const CORRESPONDANCE_CONSULTEE = 'CORRESPONDANCE_CONSULTEE';

export async function aVuLaCorrespondance(tx: Tx, epreuveId: string, utilisateurId: string): Promise<boolean> {
  const copie = await tx.copie.findFirst({
    where: {
      epreuveId,
      OR: [{ creeParId: utilisateurId }, { rattacheeParId: utilisateurId }, { annuleeParId: utilisateurId }],
    },
    select: { id: true },
  });
  if (copie) return true;
  const consultation = await tx.journalAudit.findFirst({
    where: { action: CORRESPONDANCE_CONSULTEE, objet: 'Epreuve', objetId: epreuveId, utilisateurId },
    select: { id: true },
  });
  return consultation !== null;
}

export async function aSaisiDesNotes(tx: Tx, epreuveId: string, utilisateurId: string): Promise<boolean> {
  const note = await tx.noteExamen.findFirst({
    where: { auteurId: utilisateurId, copie: { epreuveId } },
    select: { id: true },
  });
  if (note) return true;
  const e = await tx.epreuve.findFirst({
    where: { id: epreuveId, notesTermineesParId: utilisateurId },
    select: { id: true },
  });
  return e !== null;
}
