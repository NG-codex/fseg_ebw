import type { AnomalieCalcul } from '@fseg/contrats';

export type CodeAnomalie = AnomalieCalcul['code'];

/** Anomalies of the same code on the same matière, counted (« CPT1404 (5 copies sans note d'examen) »). */
export type GroupeAnomalies = {
  code: CodeAnomalie;
  bloquante: boolean;
  codeMatiere: string | null;
  nombre: number;
  detail: string;
};

/** An anomaly counts its copies when the engine gives them (anomalies found per épreuve), otherwise one. */
const poids = (a: AnomalieCalcul) => a.nombre ?? 1;

const bloquantesDabord = <T extends { bloquante: boolean }>(a: T, b: T) => Number(b.bloquante) - Number(a.bloquante);

/** Groups the anomalies by code and matière, blocking ones first (É-13, calculation block). */
export function grouperAnomalies(anomalies: AnomalieCalcul[]): GroupeAnomalies[] {
  const groupes = new Map<string, GroupeAnomalies>();
  for (const a of anomalies) {
    const cle = `${a.code}|${a.codeMatiere ?? ''}`;
    const groupe = groupes.get(cle);
    if (groupe) groupe.nombre += poids(a);
    else
      groupes.set(cle, {
        code: a.code,
        bloquante: a.bloquante,
        codeMatiere: a.codeMatiere,
        nombre: poids(a),
        detail: a.detail,
      });
  }
  return [...groupes.values()].sort(bloquantesDabord);
}

/** Count per code, blocking codes first: « 5 notes manquantes ». */
export function compterParCode(anomalies: AnomalieCalcul[]): { code: CodeAnomalie; nombre: number }[] {
  const compte = new Map<CodeAnomalie, { code: CodeAnomalie; nombre: number; bloquante: boolean }>();
  for (const a of anomalies) {
    const c = compte.get(a.code) ?? { code: a.code, nombre: 0, bloquante: a.bloquante };
    c.nombre += poids(a);
    compte.set(a.code, c);
  }
  return [...compte.values()].sort(bloquantesDabord).map(({ code, nombre }) => ({ code, nombre }));
}

/**
 * Screen where an anomaly is corrected: marks of the épreuve (É-11) when it is known by its matière code, otherwise
 * the marks entry; unmatched headers on the check screen (É-12). No link for the other codes.
 */
export function lienCorrection(
  sessionId: string,
  groupe: Pick<GroupeAnomalies, 'code' | 'codeMatiere'>,
  epreuveParCode: ReadonlyMap<string, string>,
): string | null {
  const epreuveId = groupe.codeMatiere ? epreuveParCode.get(groupe.codeMatiere) : undefined;
  switch (groupe.code) {
    case 'NOTE_MANQUANTE':
    case 'HORS_BAREME':
      return epreuveId ? `/sessions/${sessionId}/epreuves/${epreuveId}/notes` : '/evaluations/notes';
    case 'EN_TETE_NON_RATTACHE':
      return `/sessions/${sessionId}/controle`;
    default:
      return null;
  }
}
