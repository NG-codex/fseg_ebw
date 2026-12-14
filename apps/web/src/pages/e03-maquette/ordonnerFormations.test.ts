import type { Formation } from '@fseg/contrats';
import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { messageErreur } from './champ';
import { ordonnerFormations } from './ordonnerFormations';

// Test data only.
const formation = (id: string, cycle: string, ordre: number, filiere: string, specialite: string | null) =>
  ({
    id,
    cycle: { code: cycle },
    niveau: { ordre },
    filiere: { code: filiere },
    specialite: specialite ? { code: specialite } : null,
  }) as unknown as Formation;

describe('É-03 maquettes', () => {
  it('orders the programmes by cycle, level, field and speciality', () => {
    const f = [
      formation('c', 'MASTER', 1, 'SEG', null),
      formation('b', 'LICENCE', 2, 'SEG', 'ECO'),
      formation('a', 'LICENCE', 2, 'SEG', null),
      formation('d', 'LICENCE', 1, 'SEG', 'GES'),
    ];
    expect(ordonnerFormations(f).map((x) => x.id)).toEqual(['d', 'a', 'b', 'c']);
  });

  it('translates a key of the contracts and replaces a default Zod sentence by a generic text', () => {
    const t = ((cle: string) => `[${cle}]`) as unknown as TFunction;
    expect(messageErreur('erreurs.champ.obligatoire', t)).toBe('[erreurs.champ.obligatoire]');
    expect(messageErreur('Too small: expected string to have >=1 characters', t)).toBe('[e03.erreurs.invalide]');
  });
});
