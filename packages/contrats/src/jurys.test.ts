import { describe, expect, it } from 'vitest';
import { JuryCreationSchema, ListeJuryCreationSchema } from './jurys.js';

const id = '7f0c2b9e-4d3a-4b7e-9a1c-2f6d8e5b3c10';

describe('RG-44 contrats du jury de synthèse', () => {
  it('jury : portée, formations, session, dates et intitulé', () => {
    const d = {
      portee: 'NIVEAU',
      formationIds: [id],
      sessionId: id,
      dateJury: '2026-09-17',
      dateSessionExamen: '2026-07-31',
      intitule: 'Licence académique L3',
    };
    expect(JuryCreationSchema.safeParse(d).success).toBe(true);
    expect(JuryCreationSchema.safeParse({ ...d, formationIds: [] }).success).toBe(false);
  });

  it('liste : motif exigé hors liste initiale ; liste corrigée exigée pour une rectificative', () => {
    const motif = 'Requêtes fondées de la session de juillet';
    expect(ListeJuryCreationSchema.safeParse({ nature: 'INITIALE' }).success).toBe(true);
    const additive = ListeJuryCreationSchema.safeParse({ nature: 'ADDITIVE_APRES_REQUETES' });
    expect(additive.error?.issues.map((i) => i.message)).toEqual(['erreurs.jurys.motifRequis']);
    expect(ListeJuryCreationSchema.safeParse({ nature: 'ADDITIVE_APRES_REQUETES', motif }).success).toBe(true);
    const rect = ListeJuryCreationSchema.safeParse({ nature: 'RECTIFICATIVE', motif });
    expect(rect.error?.issues.map((i) => i.message)).toEqual(['erreurs.jurys.listeRectifieeRequise']);
    expect(ListeJuryCreationSchema.safeParse({ nature: 'RECTIFICATIVE', motif, listeRectifieeId: id }).success).toBe(
      true,
    );
  });
});
