import { Decimal } from 'decimal.js';
import { describe, expect, it } from 'vitest';
import { genererProgramme, type EntreeProgramme } from './programme.js';
import type { ReglesCalcul } from './types.js';

const regles = (conserveAcquis: ReglesCalcul['redoublement']['conserveAcquis']) => ({
  redoublement: { conserveAcquis, tdMatiereReprise: 'REFAIT' as const },
});
// UE1 (non validée l'an passé) = A (acquise à 12,00) + B (non acquise) ; UE2 validée l'an passé (C).
const MATIERES = [
  { id: 'a', code: 'A', ueCode: 'UE1' },
  { id: 'b', code: 'B', ueCode: 'UE1' },
  { id: 'c', code: 'C', ueCode: 'UE2' },
];
const redoublant: EntreeProgramme = {
  statut: 'REDOUBLANT',
  matieres: MATIERES,
  acquis: [
    { niveau: 'MATIERE', code: 'A' },
    { niveau: 'UE', code: 'UE2' },
    { niveau: 'MATIERE', code: 'C' },
  ],
  notesTdPrecedentes: { B: new Decimal(14) },
};
const vue = (l: ReturnType<typeof genererProgramme>) =>
  l.map(
    (x) =>
      `${x.matiereId} ${x.type}${x.dispensee ? ' dispensée' : ''}${x.noteTdReportee ? ` TD ${x.noteTdReportee}` : ''}`,
  );

describe('RG-19 et RG-20 programme de l’inscription', () => {
  it('RG-20 E13 : UE_ET_MATIERE → A dispensée (acquis de matière), B REPRISE avec TD reporté, UE2 dispensée', () => {
    expect(vue(genererProgramme(redoublant, regles('UE_ET_MATIERE')))).toEqual([
      'a COURANTE dispensée',
      'b REPRISE TD 14',
      'c COURANTE dispensée',
    ]);
  });

  it('RG-20 E14 : conserveAcquis = UE → A non dispensée (son UE n’était pas validée) : A et B REPRISE', () => {
    expect(vue(genererProgramme(redoublant, regles('UE')))).toEqual([
      'a REPRISE',
      'b REPRISE TD 14',
      'c COURANTE dispensée',
    ]);
  });

  it('RG-20 conserveAcquis = AUCUN → tout le niveau est repris ; sans TD précédent, rien n’est reporté', () => {
    const e = { ...redoublant, notesTdPrecedentes: undefined };
    expect(vue(genererProgramme(e, regles('AUCUN')))).toEqual(['a REPRISE', 'b REPRISE', 'c REPRISE']);
  });

  it('RG-19 nouvel étudiant : une ligne COURANTE par matière, acquis ignorés', () => {
    const e = { ...redoublant, statut: 'NOUVEAU' as const, dettes: ['eco101'] };
    expect(vue(genererProgramme(e, regles('UE_ET_MATIERE')))).toEqual(['a COURANTE', 'b COURANTE', 'c COURANTE']);
  });

  it('RG-22 passage conditionnel : lignes COURANTE + une ligne DETTE par matière due', () => {
    const e: EntreeProgramme = {
      statut: 'PASSAGE_CONDITIONNEL',
      matieres: MATIERES.slice(0, 1),
      acquis: [],
      dettes: ['eco101'],
    };
    expect(vue(genererProgramme(e, regles('UE_ET_MATIERE')))).toEqual(['a COURANTE', 'eco101 DETTE']);
    expect(vue(genererProgramme({ ...e, dettes: undefined }, regles('UE_ET_MATIERE')))).toEqual(['a COURANTE']);
  });
});
