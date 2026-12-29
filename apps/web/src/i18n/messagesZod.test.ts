import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { installerMessagesZod } from './messagesZod';

describe('default Zod messages (test report 6.4-a, 8.8-a)', () => {
  installerMessagesZod();
  const message = (schema: z.ZodType, valeur: unknown) => schema.safeParse(valeur).error?.issues[0]?.message;

  it('a missing value is a required field', () => {
    expect(message(z.number(), undefined)).toBe('erreurs.champ.obligatoire');
    expect(message(z.string(), null)).toBe('erreurs.champ.obligatoire');
    expect(message(z.date(), new Date(''))).toBe('erreurs.champ.obligatoire');
    expect(message(z.iso.date(), '')).toBe('erreurs.champ.obligatoire');
    expect(message(z.array(z.string()).min(1), [])).toBe('erreurs.champ.obligatoire');
  });

  it('a wrong value gets the generic invalid message, never the English text of Zod', () => {
    expect(message(z.number(), 'abc')).toBe('erreurs.champ.invalide');
    expect(message(z.string().min(3), 'a')).toBe('erreurs.champ.invalide');
  });

  it('a message written in the schema keeps precedence', () => {
    expect(message(z.string().min(3, 'erreurs.champ.motifCourt'), 'a')).toBe('erreurs.champ.motifCourt');
  });
});
