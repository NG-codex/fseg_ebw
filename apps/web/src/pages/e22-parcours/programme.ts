import type { Acquis, LigneProgramme, Programme } from '@fseg/contrats';
import { formatNumber } from '../../i18n/formats';

/** State of a programme as shown (V26): no line yet, awaiting the exams officer (RG-19), usable. */
export type EtatProgramme = 'A_GENERER' | 'A_VALIDER' | 'VALIDE';

export function etatProgramme(p: Programme): EtatProgramme {
  if (p.lignes.length === 0) return 'A_GENERER';
  return p.validationRequise && !p.valideLe ? 'A_VALIDER' : 'VALIDE';
}

/** Credits as typed in the curriculum: "3", "2,5" (whole numbers without decimals). */
export function formatCredits(valeur: string | number | null | undefined): string {
  if (valeur === null || valeur === undefined || valeur === '') return '—';
  const n = Number(valeur);
  return formatNumber(n, Number.isInteger(n) ? 0 : 2);
}

/** Lines of one level of the programme (RG-19): to sit, exempted (acquired) and withdrawn lines. */
export type BlocNiveau = {
  /** Level code of the matières ("L1"). */
  niveau: string;
  /** Level of registration (otherwise: debts of a lower level). */
  inscription: boolean;
  aComposer: LigneProgramme[];
  dispensees: LigneProgramme[];
  annulees: LigneProgramme[];
};

const ORDRE_TYPE: Record<LigneProgramme['type'], number> = { REPRISE: 0, COURANTE: 1, DETTE: 2 };

/** Groups the lines by level of the matière, from the level of registration down to the lowest one. */
export function blocsParNiveau(programme: Programme): BlocNiveau[] {
  const blocs = new Map<string, BlocNiveau>();
  for (const ligne of programme.lignes) {
    const bloc = blocs.get(ligne.niveau) ?? {
      niveau: ligne.niveau,
      inscription: ligne.niveau === programme.niveau,
      aComposer: [],
      dispensees: [],
      annulees: [],
    };
    if (ligne.annulee) bloc.annulees.push(ligne);
    else if (ligne.dispensee) bloc.dispensees.push(ligne);
    else bloc.aComposer.push(ligne);
    blocs.set(ligne.niveau, bloc);
  }
  const tri = (a: LigneProgramme, b: LigneProgramme) =>
    ORDRE_TYPE[a.type] - ORDRE_TYPE[b.type] || a.semestre - b.semestre || a.code.localeCompare(b.code);
  for (const bloc of blocs.values()) {
    bloc.aComposer.sort(tri);
    bloc.dispensees.sort(tri);
  }
  return [...blocs.values()].sort(
    (a, b) => Number(b.inscription) - Number(a.inscription) || b.niveau.localeCompare(a.niveau),
  );
}

/** Summary line: matières to sit per level, exemptions, debts (header of V26). */
export function syntheseProgramme(programme: Programme) {
  const blocs = blocsParNiveau(programme);
  const aComposer = blocs.reduce((n, b) => n + b.aComposer.length, 0);
  const dispenses = blocs.reduce((n, b) => n + b.dispensees.length, 0);
  const total = blocs.reduce((n, b) => n + b.aComposer.length + b.dispensees.length, 0);
  const dettes = programme.lignes.filter((l) => l.type === 'DETTE' && !l.annulee && !l.dispensee);
  return {
    blocs,
    aComposer,
    dispenses,
    total,
    parNiveau: blocs.filter((b) => b.aComposer.length > 0).map((b) => ({ code: b.niveau, n: b.aComposer.length })),
    dettes: dettes.length,
    niveauDettes: dettes[0]?.niveau,
  };
}

/** Acquired elements of a year: UE acquisitions, then matières. */
export type GroupeAcquis = {
  code: string;
  intitule: string | null;
  ue: Acquis | null;
  matieres: Acquis[];
  credits: number;
};
export type AnneeAcquis = { annee: string; groupes: GroupeAcquis[]; credits: number };

const compte = (a: Acquis) => a.valide && !a.annule;

/**
 * Acquired elements by year (latest first); credits count only validated, non-cancelled elements. The credits of a
 * matière are already in those of its UE when the UE is acquired the same year: they are not added twice.
 */
export function acquisParAnnee(acquis: Acquis[]): { annees: AnneeAcquis[]; credits: number } {
  const parAnnee = new Map<string, Acquis[]>();
  for (const a of acquis) parAnnee.set(a.anneeLibelle, [...(parAnnee.get(a.anneeLibelle) ?? []), a]);
  const annees = [...parAnnee]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([annee, elements]) => {
      const ues: GroupeAcquis[] = elements
        .filter((a) => a.niveau === 'UE')
        .sort((a, b) => a.code.localeCompare(b.code))
        .map((ue) => ({
          code: ue.code,
          intitule: ue.intitule,
          ue,
          matieres: [],
          credits: compte(ue) ? Number(ue.creditsAcquis ?? 0) : 0,
        }));
      const uesAcquises = new Set(ues.filter((g) => g.ue && compte(g.ue)).map((g) => g.code));
      const matieres = elements.filter((a) => a.niveau === 'MATIERE').sort((a, b) => a.code.localeCompare(b.code));
      const groupes = matieres.length
        ? [
            ...ues,
            {
              code: '',
              intitule: null,
              ue: null,
              matieres,
              credits: matieres
                .filter((m) => compte(m) && !(m.codeUe && uesAcquises.has(m.codeUe)))
                .reduce((n, m) => n + Number(m.creditsAcquis ?? 0), 0),
            },
          ]
        : ues;
      return { annee, groupes, credits: groupes.reduce((n, g) => n + g.credits, 0) };
    });
  return { annees, credits: annees.reduce((n, a) => n + a.credits, 0) };
}

/** Reason why the programme cannot be validated now, null when it can (F-58 V). */
export function raisonValidation(programme: Programme): 'aGenerer' | 'dejaValide' | null {
  const etat = etatProgramme(programme);
  if (etat === 'A_GENERER') return 'aGenerer';
  if (etat === 'VALIDE') return 'dejaValide';
  return null;
}
