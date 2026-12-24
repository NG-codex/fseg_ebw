// Matière non validée d'un PV recopié (colonne RÉSULTAT = NV du fichier ACQUIS_HISTORIQUES ; É-05, É-22, F-58, RG-22) :
//   PASSAGE_CONDITIONNEL : dette, une ligne DETTE au programme de l'inscription de l'année, à valider par RE ;
//   REDOUBLANT           : rien à écrire, une matière de son niveau sans acquis est reprise d'office (RG-19) ;
//   NOUVEAU, non inscrit : refus, le statut se corrige d'abord par le fichier des étudiants.
// Mêmes contrôles que l'ajout à l'écran (ProgrammeService.ajouterDette), faits ici sans écrire, pour l'aperçu.
import { Decimal } from '@fseg/calcul';
import type { StatutInscription } from '../generated/prisma/client.js';
import type { Message } from './etudiants.js';

export interface MatiereDette {
  id: string;
  code: string; // en majuscules
  ueId: string;
  ueCode: string;
  credits: string;
  formationId: string;
  cycleId: string;
  ordre: number; // rang du niveau dans le cycle
  filiereId: string;
  specialiteId: string | null;
}

export interface InscriptionDette {
  id: string;
  statut: StatutInscription;
  programmeValide: boolean;
  formationId: string;
  cycleId: string;
  ordre: number;
  filiereId: string;
  specialiteId: string | null;
  matieres: Set<string>; // matières déjà au programme
  dettes: { ueId: string; credits: string }[]; // en base, puis celles du fichier au fil de l'analyse
}

export interface ContexteDettes {
  inscriptions: Map<string, InscriptionDette>; // étudiant → inscription de l'année du lot
  matieres: Map<string, MatiereDette[]>; // code → matières des maquettes de l'année
  limites: { maxUe: number | null; maxCredits: number | string | null } | null;
}

export type ResultatDette = { motif: Message } | { reprise: true } | { inscriptionId: string; matiereId: string };

const refus = (cle: string, params?: Record<string, unknown>): ResultatDette => ({
  motif: { cle, ...(params ? { params } : {}) },
});

// Un même code peut exister dans plusieurs formations d'un niveau : la spécialité de l'étudiant d'abord, puis sa filière.
function plusProches(candidates: MatiereDette[], i: InscriptionDette): MatiereDette[] {
  const memeFiliere = candidates.filter((m) => m.filiereId === i.filiereId);
  const memeSpecialite = memeFiliere.filter((m) => m.specialiteId === i.specialiteId);
  return [memeSpecialite, memeFiliere].find((x) => x.length) ?? candidates;
}

export function resoudreDette(
  etudiantId: string,
  matricule: string,
  code: string,
  ctx: ContexteDettes,
  acquisUe: (ueCode: string) => boolean,
): ResultatDette {
  const i = ctx.inscriptions.get(etudiantId);
  if (!i) return refus('erreurs.imports.ligne.matriculeNonInscrit', { matricule });
  const duCode = ctx.matieres.get(code) ?? [];
  if (i.statut === 'REDOUBLANT' && duCode.some((m) => m.formationId === i.formationId)) return { reprise: true };
  if (i.statut !== 'PASSAGE_CONDITIONNEL') return refus('erreurs.imports.ligne.detteStatut', { code });
  if (i.programmeValide) return refus('erreurs.programme.dejaValide');
  const candidates = plusProches(
    duCode.filter((m) => m.cycleId === i.cycleId && m.ordre < i.ordre),
    i,
  );
  const m = candidates[0];
  if (!m) return refus('erreurs.programme.detteNiveau', { code });
  if (candidates.length > 1) return refus('erreurs.imports.ligne.detteAmbigue', { code });
  if (acquisUe(m.ueCode)) return refus('erreurs.imports.ligne.matiereAcquise', { matricule });
  if (i.matieres.has(m.id)) return refus('erreurs.programme.ligneExistante', { code });
  const dettes = [...i.dettes, { ueId: m.ueId, credits: m.credits }];
  const { maxUe = null, maxCredits = null } = ctx.limites ?? {};
  if (maxUe !== null && new Set(dettes.map((d) => d.ueId)).size > maxUe)
    return refus('erreurs.programme.detteLimiteUe', { max: maxUe });
  if (maxCredits !== null && dettes.reduce((s, d) => s.plus(d.credits), new Decimal(0)).greaterThan(maxCredits))
    return refus('erreurs.programme.detteLimiteCredits', { max: maxCredits });
  i.dettes = dettes;
  i.matieres.add(m.id);
  return { inscriptionId: i.id, matiereId: m.id };
}
