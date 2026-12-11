// Programme d'une inscription (RG-19, RG-20, RG-21, RG-22) : fonction pure, utilisée à la génération des lignes
// de programme (incrément I1-12) ; le calcul d'une session part ensuite de ces lignes, jamais de la formation seule.
//   NOUVEAU              : une ligne COURANTE par matière de la formation ;
//   REDOUBLANT           : matière couverte par un acquis (selon redoublement.conserveAcquis) → COURANTE dispensée ;
//                          les autres → REPRISE, avec la note de TD précédente reportée (RG-21) ;
//   PASSAGE_CONDITIONNEL : lignes COURANTE + une ligne DETTE par matière due, saisie à la main (RG-22).
// Correspondance par code de matière ou d'UE, stable d'une année à l'autre (RG-20).
import type { Decimal } from 'decimal.js';
import type { LigneProgrammeCalcul, ReglesCalcul, StatutInscriptionCalcul } from './types.js';

export interface EntreeProgramme {
  statut: StatutInscriptionCalcul;
  matieres: readonly { id: string; code: string; ueCode: string }[]; // matières de la formation de l'année
  acquis: readonly { niveau: 'MATIERE' | 'UE'; code: string }[]; // acquis validés et non annulés de l'étudiant
  notesTdPrecedentes?: Record<string /* code de matière */, Decimal | undefined>;
  dettes?: readonly string[]; // matiereIds des matières dues d'un niveau inférieur (lignes DETTE)
}

export function genererProgramme(e: EntreeProgramme, r: Pick<ReglesCalcul, 'redoublement'>): LigneProgrammeCalcul[] {
  const conserve = r.redoublement.conserveAcquis;
  const acquis = (niveau: 'MATIERE' | 'UE', code: string) =>
    e.acquis.some((a) => a.niveau === niveau && a.code === code);
  const lignes = e.matieres.map((m): LigneProgrammeCalcul => {
    if (e.statut !== 'REDOUBLANT') return { matiereId: m.id, type: 'COURANTE', dispensee: false, noteTdReportee: null };
    const dispensee =
      (conserve !== 'AUCUN' && acquis('UE', m.ueCode)) || (conserve === 'UE_ET_MATIERE' && acquis('MATIERE', m.code));
    if (dispensee) return { matiereId: m.id, type: 'COURANTE', dispensee: true, noteTdReportee: null };
    return {
      matiereId: m.id,
      type: 'REPRISE',
      dispensee: false,
      noteTdReportee: e.notesTdPrecedentes?.[m.code] ?? null,
    };
  });
  const dettes = e.statut === 'PASSAGE_CONDITIONNEL' ? (e.dettes ?? []) : [];
  return [
    ...lignes,
    ...dettes.map((id): LigneProgrammeCalcul => ({
      matiereId: id,
      type: 'DETTE',
      dispensee: false,
      noteTdReportee: null,
    })),
  ];
}
