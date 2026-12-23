import { DROIT_ETAPE, droitsCircuit, positionCircuit, renvoyee, type EtatCircuit } from './circuit.regles.js';

// Épreuve dont la session vient d'être créée : rien n'est encore saisi.
const DEPART: EtatCircuit = {
  nombrePresents: null,
  enTetesTermines: false,
  notesTerminees: false,
  controlee: false,
  associationsPointees: false,
  notesPointees: false,
  anonymatLeve: false,
  enTetesRenvoyes: false,
  notesRenvoyees: false,
};
const avec = (e: Partial<EtatCircuit>): EtatCircuit => ({ ...DEPART, ...e });
const VALIDEES = avec({ nombrePresents: 30, enTetesTermines: true, notesTerminees: true });

describe('circuit des examens d’une épreuve (É-02 « À qui le tour »)', () => {
  it('émargés, puis en-têtes, puis notes, puis contrôle, puis levée ; rien après la levée', () => {
    expect(positionCircuit(DEPART)).toEqual({ etape: 'EMARGES', renvoi: false });
    expect(positionCircuit(avec({ nombrePresents: 0 }))).toEqual({ etape: 'EN_TETES', renvoi: false });
    expect(positionCircuit(avec({ nombrePresents: 30, enTetesTermines: true }))).toEqual({
      etape: 'NOTES',
      renvoi: false,
    });
    expect(positionCircuit(VALIDEES)).toEqual({ etape: 'CONTROLE', renvoi: false });
    expect(positionCircuit({ ...VALIDEES, controlee: true, associationsPointees: true })).toEqual({
      etape: 'CONTROLE',
      renvoi: false,
    });
    expect(positionCircuit({ ...VALIDEES, controlee: true, notesPointees: true })).toEqual({
      etape: 'CONTROLE',
      renvoi: false,
    });
    expect(positionCircuit({ ...VALIDEES, associationsPointees: true, notesPointees: true })).toEqual({
      etape: 'CONTROLE',
      renvoi: false,
    });
    const pointee = { ...VALIDEES, controlee: true, associationsPointees: true, notesPointees: true };
    expect(positionCircuit(pointee)).toEqual({ etape: 'LEVEE', renvoi: false });
    expect(positionCircuit({ ...pointee, anonymatLeve: true })).toBeNull();
  });

  it('les notes attendent la validation des en-têtes, même déjà saisies et validées', () => {
    expect(positionCircuit(avec({ nombrePresents: 30, notesTerminees: true }))).toEqual({
      etape: 'EN_TETES',
      renvoi: false,
    });
  });

  it('un renvoi ramène à l’étape renvoyée, marquée « renvoi »', () => {
    expect(positionCircuit(avec({ nombrePresents: 30, notesTerminees: true, enTetesRenvoyes: true }))).toEqual({
      etape: 'EN_TETES',
      renvoi: true,
    });
    expect(positionCircuit(avec({ nombrePresents: 30, enTetesTermines: true, notesRenvoyees: true }))).toEqual({
      etape: 'NOTES',
      renvoi: true,
    });
    // Une saisie revalidée n'est plus « renvoyée » : la marque ne suit que l'étape en cours.
    expect(positionCircuit({ ...VALIDEES, enTetesRenvoyes: true, notesRenvoyees: true })).toEqual({
      etape: 'CONTROLE',
      renvoi: false,
    });
  });

  it('droit attendu par étape, lu dans la machine à états ; droits du circuit sans doublon', () => {
    expect(DROIT_ETAPE).toEqual({
      EMARGES: { fonction: 'F-20', niveau: 'E' },
      EN_TETES: { fonction: 'F-20', niveau: 'E' },
      NOTES: { fonction: 'F-23', niveau: 'E' },
      CONTROLE: { fonction: 'F-25', niveau: 'V' },
      LEVEE: { fonction: 'F-26', niveau: 'E' },
    });
    expect(droitsCircuit()).toEqual([
      { fonction: 'F-20', niveau: 'E' },
      { fonction: 'F-23', niveau: 'E' },
      { fonction: 'F-25', niveau: 'V' },
      { fonction: 'F-26', niveau: 'E' },
    ]);
  });

  it('renvoi lu dans le journal : la plus récente des deux actions de la saisie', () => {
    const journal = ['EPREUVE_NOTES_RENVOYEES', 'EPREUVE_EN_TETES_TERMINES', 'EPREUVE_EN_TETES_RENVOYES'];
    expect(renvoyee(journal, 'notes')).toBe(true);
    expect(renvoyee(journal, 'enTetes')).toBe(false);
    expect(renvoyee(['EPREUVE_NOTES_TERMINEES', 'EPREUVE_NOTES_RENVOYEES'], 'notes')).toBe(false);
    expect(renvoyee([], 'enTetes')).toBe(false);
  });
});
