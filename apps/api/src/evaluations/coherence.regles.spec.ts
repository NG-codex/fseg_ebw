import {
  controlerEffectifs,
  identifier,
  type CodeControle,
  type EffectifsEpreuve,
  type EtatControle,
} from './coherence.regles.js';

// Épreuve cohérente de référence : 30 inscrits, 28 solvables, 27 présents, 27 copies toutes rattachées.
const BASE: EffectifsEpreuve = { inscrits: 30, solvables: 28, presents: 27, copies: 27, enTetes: 27 };
const avec = (e: Partial<EffectifsEpreuve>): EffectifsEpreuve => ({ ...BASE, ...e });
const etats = (e: EffectifsEpreuve) =>
  Object.fromEntries(controlerEffectifs(e).map((c) => [c.code, c.etat])) as Record<CodeControle, EtatControle>;
const ecarts = (e: EffectifsEpreuve) =>
  Object.fromEntries(controlerEffectifs(e).map((c) => [c.code, c.ecart])) as Record<CodeControle, number | null>;

describe('RG-58 contrôles des effectifs d’une épreuve', () => {
  it('quatre contrôles, dans l’ordre de la chaîne, tous conformes sur une épreuve cohérente', () => {
    expect(controlerEffectifs(BASE)).toEqual([
      { code: 'SOLVABLES_INSCRITS', etat: 'CONFORME', ecart: 0 },
      { code: 'PRESENTS_SOLVABLES', etat: 'CONFORME', ecart: 0 },
      { code: 'COPIES_PRESENTS', etat: 'CONFORME', ecart: 0 },
      { code: 'EN_TETES_COPIES', etat: 'CONFORME', ecart: 0 },
    ]);
  });

  it('égalités admises : tous solvables, tous présents, une copie par présent', () => {
    expect(
      controlerEffectifs({ inscrits: 30, solvables: 30, presents: 30, copies: 30, enTetes: 30 }).every(
        (c) => c.etat === 'CONFORME',
      ),
    ).toBe(true);
  });

  it('inscrits ≥ solvables : plus de solvables que d’inscrits alerte, avec le dépassement', () => {
    const e = avec({ inscrits: 26 });
    expect(etats(e).SOLVABLES_INSCRITS).toBe('ALERTE');
    expect(ecarts(e).SOLVABLES_INSCRITS).toBe(2);
  });

  it('présents ≤ solvables : plus de présents que de solvables alerte, avec le dépassement', () => {
    const e = avec({ presents: 30, copies: 30, enTetes: 30 });
    expect(etats(e)).toEqual({
      SOLVABLES_INSCRITS: 'CONFORME',
      PRESENTS_SOLVABLES: 'ALERTE',
      COPIES_PRESENTS: 'CONFORME',
      EN_TETES_COPIES: 'CONFORME',
    });
    expect(ecarts(e).PRESENTS_SOLVABLES).toBe(2);
  });

  it('copies ≤ présents : une copie de trop alerte ; moins de copies que de présents, saisie en cours, non', () => {
    expect(etats(avec({ copies: 28, enTetes: 28 })).COPIES_PRESENTS).toBe('ALERTE');
    expect(ecarts(avec({ copies: 28, enTetes: 28 })).COPIES_PRESENTS).toBe(1);
    expect(etats(avec({ copies: 12, enTetes: 12 })).COPIES_PRESENTS).toBe('CONFORME');
  });

  it('en-têtes = copies : une copie sans étudiant alerte, avec le nombre de copies concernées', () => {
    const e = avec({ enTetes: 25 });
    expect(etats(e).EN_TETES_COPIES).toBe('ALERTE');
    expect(ecarts(e).EN_TETES_COPIES).toBe(2);
    // Plus d'en-têtes que de copies ne peut pas se produire ; si cela arrivait, ce serait signalé aussi.
    expect(etats(avec({ enTetes: 28 })).EN_TETES_COPIES).toBe('ALERTE');
  });

  it('sans nombre de présents : les deux contrôles qui en dépendent attendent, les deux autres restent jugés', () => {
    const e = avec({ presents: null, enTetes: 26 });
    expect(etats(e)).toEqual({
      SOLVABLES_INSCRITS: 'CONFORME',
      PRESENTS_SOLVABLES: 'EN_ATTENTE',
      COPIES_PRESENTS: 'EN_ATTENTE',
      EN_TETES_COPIES: 'ALERTE',
    });
    expect(ecarts(e)).toMatchObject({ PRESENTS_SOLVABLES: null, COPIES_PRESENTS: null });
  });

  it('épreuve vide : rien à signaler', () => {
    const vide = { inscrits: 0, solvables: 0, presents: 0, copies: 0, enTetes: 0 };
    expect(controlerEffectifs(vide).every((c) => c.etat === 'CONFORME')).toBe(true);
    expect(identifier(vide, 0)).toEqual({
      copiesNonRattachees: 0,
      enTetesRestants: 0,
      candidats: 0,
      resolution: 'AUCUNE',
    });
  });
});

describe('RG-58 identification par élimination', () => {
  // 30 inscrits, 30 présents : chaque inscrit a composé.
  const tous = (e: Partial<EffectifsEpreuve>): EffectifsEpreuve => ({
    inscrits: 30,
    solvables: 30,
    presents: 30,
    copies: 30,
    enTetes: 30,
    ...e,
  });

  it('1 copie sur 30 sans en-tête et 1 seul inscrit sans en-tête : il est proposé directement', () => {
    expect(identifier(tous({ enTetes: 29 }), 1)).toEqual({
      copiesNonRattachees: 1,
      enTetesRestants: 0,
      candidats: 1,
      resolution: 'PROPOSITION',
    });
  });

  it('même proposition sans nombre de présents : le nombre d’inscrits suffit', () => {
    expect(identifier(tous({ presents: null, enTetes: 29 }), 1)).toMatchObject({
      enTetesRestants: null,
      resolution: 'PROPOSITION',
    });
  });

  it('2 copies sans en-tête ou plus : le responsable des examens tranche', () => {
    expect(identifier(tous({ enTetes: 28 }), 2).resolution).toBe('ARBITRAGE');
    expect(identifier(tous({ enTetes: 25 }), 5).resolution).toBe('ARBITRAGE');
  });

  it('1 copie sans en-tête mais plusieurs inscrits sans en-tête (absents) : il tranche aussi', () => {
    expect(identifier({ inscrits: 30, solvables: 30, presents: 27, copies: 27, enTetes: 26 }, 4).resolution).toBe(
      'ARBITRAGE',
    );
  });

  it('1 copie sans en-tête et 1 en-tête encore à saisir : deux candidats, pas de proposition', () => {
    expect(identifier(tous({ copies: 29, enTetes: 28 }), 2)).toMatchObject({
      copiesNonRattachees: 1,
      enTetesRestants: 1,
      resolution: 'ARBITRAGE',
    });
  });

  it('plus de copies que de présents : jamais de proposition, la copie est peut-être en trop', () => {
    // 29 présents, 30 copies dont 1 sans étudiant, 1 inscrit sans en-tête : c'est peut-être l'absent.
    expect(identifier(tous({ presents: 29, enTetes: 29 }), 1)).toMatchObject({
      enTetesRestants: 0,
      resolution: 'ARBITRAGE',
    });
  });

  it('aucun inscrit attendu sans en-tête : la copie n’est à aucun d’eux', () => {
    expect(identifier({ inscrits: 30, solvables: 30, presents: 31, copies: 31, enTetes: 30 }, 0).resolution).toBe(
      'SANS_CANDIDAT',
    );
    // Un présent de plus que les inscrits attendus, sa copie pas encore enregistrée.
    expect(identifier({ inscrits: 30, solvables: 30, presents: 31, copies: 30, enTetes: 30 }, 0)).toMatchObject({
      enTetesRestants: 1,
      resolution: 'SANS_CANDIDAT',
    });
  });

  it('dernier en-tête à saisir et un seul inscrit sans en-tête : c’est le sien', () => {
    expect(identifier(tous({ copies: 29, enTetes: 29 }), 1)).toEqual({
      copiesNonRattachees: 0,
      enTetesRestants: 1,
      candidats: 1,
      resolution: 'PROPOSITION',
    });
  });

  it('saisie en cours sans copie non rattachée : rien à trancher, quel que soit le nombre de candidats', () => {
    expect(identifier(tous({ copies: 12, enTetes: 12 }), 18)).toMatchObject({
      enTetesRestants: 18,
      resolution: 'AUCUNE',
    });
    expect(identifier({ inscrits: 32, solvables: 32, presents: 30, copies: 29, enTetes: 29 }, 3).resolution).toBe(
      'AUCUNE',
    );
  });

  it('tout est identifié : les inscrits sans en-tête sont des absents, rien à trancher', () => {
    expect(identifier(BASE, 3)).toEqual({
      copiesNonRattachees: 0,
      enTetesRestants: 0,
      candidats: 3,
      resolution: 'AUCUNE',
    });
  });
});
