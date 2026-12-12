import type { Affectation, Matiere, Ue } from '@fseg/contrats';

type StatutAffectation = Affectation['statut'];

/** One matière of the maquette and its assignments in progress (V43). */
export type LigneMatiere = {
  matiere: Matiere;
  ue: Ue;
  /** Responsible teacher in progress (validated first, otherwise proposed). */
  responsable: Affectation | null;
  /** Co-lecturers and TD tutors in progress. */
  autres: Affectation[];
  /** Proposed if one assignment awaits validation, validated if all are, null without assignment. */
  etat: StatutAffectation | null;
};

export type GroupeUe = { ue: Ue; lignes: LigneMatiere[] };

/** An assignment counts until it is closed or cancelled (RG-40). */
export const enCours = (a: Affectation) => a.statut === 'PROPOSEE' || a.statut === 'VALIDEE';

/** Matières of the UEs grouped by UE (semester, then code), with their assignments in progress. */
export function lignesParUe(ues: Ue[], affectations: Affectation[]): GroupeUe[] {
  const parMatiere = new Map<string, Affectation[]>();
  for (const a of affectations.filter(enCours))
    parMatiere.set(a.matiere.id, [...(parMatiere.get(a.matiere.id) ?? []), a]);
  return [...ues]
    .sort((a, b) => a.semestre - b.semestre || a.code.localeCompare(b.code))
    .map((ue) => ({
      ue,
      lignes: ue.matieres.map((matiere) => {
        const liste = parMatiere.get(matiere.id) ?? [];
        const responsables = liste.filter((a) => a.role === 'RESPONSABLE');
        const responsable = responsables.find((a) => a.statut === 'VALIDEE') ?? responsables[0] ?? null;
        const etat: StatutAffectation | null = liste.some((a) => a.statut === 'PROPOSEE')
          ? 'PROPOSEE'
          : liste.length
            ? 'VALIDEE'
            : null;
        return { matiere, ue, responsable, autres: liste.filter((a) => a !== responsable), etat };
      }),
    }));
}

/** Counters of the selection band: matières, with and without a responsible teacher, proposals to validate. */
export function compteurs(groupes: GroupeUe[], affectations: Affectation[]) {
  const lignes = groupes.flatMap((g) => g.lignes);
  const matieres = new Set(lignes.map((l) => l.matiere.id));
  const avecResponsable = lignes.filter((l) => l.responsable).length;
  return {
    matieres: lignes.length,
    avecResponsable,
    sansResponsable: lignes.length - avecResponsable,
    aValider: affectations.filter((a) => a.statut === 'PROPOSEE' && matieres.has(a.matiere.id)).length,
  };
}

/** Validated responsible teacher in progress on the matière, other than an assignment being replaced. */
export function responsableValide(affectations: Affectation[], matiereId: string): Affectation | undefined {
  return affectations.find(
    (a) => a.matiere.id === matiereId && a.role === 'RESPONSABLE' && a.statut === 'VALIDEE' && !a.dateFin,
  );
}
