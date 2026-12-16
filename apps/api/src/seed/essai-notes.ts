// Notes FICTIVES du jeu d'essai, déterministes : la même graine (matricule, matière, session) donne toujours la
// même note, si bien que le scénario se rejoue à l'identique. Calcul en quarts de point entiers : aucun nombre
// flottant ne porte une note (invariant 8) ; les notes sortent en chaînes décimales (« 12.75 »), comme à la saisie.

// Générateur pseudo-aléatoire (mulberry32) amorcé par une empreinte FNV-1a de la graine.
export function alea(graine: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < graine.length; i += 1) {
    h ^= graine.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let etat = h >>> 0;
  return () => {
    etat = (etat + 0x6d2b79f5) >>> 0;
    let t = etat;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Quarts de point entiers (0 à 80) → note sur 20 en chaîne (« 12.75 »).
export function enNote(quarts: number): string {
  const q = Math.max(0, Math.min(80, Math.round(quarts)));
  return `${Math.floor(q / 4)}.${['00', '25', '50', '75'][q % 4]}`;
}

// Niveau propre à l'étudiant, en quarts de point : entre 5,00 et 16,00, plus souvent vers le milieu (somme de deux
// tirages), pour obtenir des admis, des compensés et des ajournés.
export function niveauEtudiant(matricule: string): number {
  const r = alea(`niveau|${matricule}`);
  return 20 + Math.round(((r() + r()) / 2) * 44);
}

export type NoteExamenEssai = { absent: true } | { absent: false; note: string };

// Note d'examen d'une copie : niveau de l'étudiant ± 4 points selon la matière ; environ 3 % d'absents.
export function noteExamenEssai(matricule: string, codeMatiere: string, session: string): NoteExamenEssai {
  const r = alea(`examen|${session}|${codeMatiere}|${matricule}`);
  if (r() < 0.03) return { absent: true };
  return { absent: false, note: enNote(niveauEtudiant(matricule) + Math.round((r() - 0.5) * 32)) };
}

export interface BornesTd {
  presenceMax: number | null; // null : matière notée sur le contrôle continu seul
  controleContinuMax: number;
}

// Note de TD : présence et participation entre 60 et 100 % du barème ; contrôle continu proche du niveau de
// l'étudiant (± 3 points ramenés au barème). Jamais au-dessus des bornes du jeu de règles.
export function noteTdEssai(
  matricule: string,
  codeMatiere: string,
  bornes: BornesTd,
): { presenceParticipation?: string; controleContinu: string } {
  const r = alea(`td|${codeMatiere}|${matricule}`);
  const plafond = (max: number) => Math.floor(max * 4);
  const cc = Math.min(
    plafond(bornes.controleContinuMax),
    Math.round(((niveauEtudiant(matricule) + (r() - 0.5) * 24) / 80) * bornes.controleContinuMax * 4),
  );
  if (bornes.presenceMax === null) return { controleContinu: enNote(cc) };
  const presence = Math.min(plafond(bornes.presenceMax), Math.round((0.6 + r() * 0.4) * bornes.presenceMax * 4));
  return { presenceParticipation: enNote(presence), controleContinu: enNote(cc) };
}

// Numéros d'anonymat d'une épreuve (quatre chiffres, à partir de `premier`) : les copies sont mélangées, pour
// que l'ordre des numéros ne suive pas l'ordre alphabétique des étudiants.
export function numerosAnonymat(graine: string, matricules: string[], premier = 1): Map<string, string> {
  const r = alea(`anonymat|${graine}`);
  const melange = [...matricules].sort();
  for (let i = melange.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [melange[i], melange[j]] = [melange[j]!, melange[i]!];
  }
  return new Map(melange.map((m, i) => [m, String(premier + i).padStart(4, '0')]));
}

// Part d'avancement d'un élément (matière, épreuve) pour la session en cours de saisie : tirage stable entre 0 et 1.
export function part(graine: string): number {
  return alea(`part|${graine}`)();
}
