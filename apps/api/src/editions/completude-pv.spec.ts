// Zone « Observations » du PV des notes (RG-60, RG-63) : motif d'une levée d'anonymat faite malgré une alerte.
import { observationsPv } from './completude-pv.js';

describe('observationsPv', () => {
  it('imprime le motif d’une levée faite malgré une alerte, rien pour une levée sans alerte', () => {
    expect(
      observationsPv([
        { codeMatiere: 'RM1', motifLevee: 'Copie égarée retrouvée', alertesLevee: ['EN_TETES_COPIES'] },
        { codeMatiere: 'RM2', motifLevee: 'Sans objet', alertesLevee: [] },
        { codeMatiere: 'RM3', motifLevee: null, alertesLevee: ['COPIES_PRESENTS'] },
      ]),
    ).toEqual(['RM1 : Copie égarée retrouvée']);
    expect(observationsPv([])).toEqual([]);
  });
});
