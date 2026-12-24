import { describe, expect, it } from 'vitest';
import {
  ChangementLangueSchema,
  ChangementMotDePasseSchema,
  ConnexionSchema,
  MoiSchema,
  NouveauMotDePasseSchema,
} from './auth.js';
import { ErreurApiSchema, MotifSchema, PaginationSchema, pageDe } from './commun.js';

const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? [] : r.error!.issues.map((i) => i.message);

describe('contrats de la connexion (É-01)', () => {
  it('ConnexionSchema : identifiant et mot de passe requis, identifiant sans espaces superflus', () => {
    expect(ConnexionSchema.parse({ identifiant: ' gs.dev ', motDePasse: 'x' })).toEqual({
      identifiant: 'gs.dev',
      motDePasse: 'x',
    });
    expect(ConnexionSchema.safeParse({ identifiant: '', motDePasse: 'x' }).success).toBe(false);
  });

  it('NouveauMotDePasseSchema : 10 caractères, une lettre et un chiffre', () => {
    expect(NouveauMotDePasseSchema.safeParse('Nouveau-Mot-2026').success).toBe(true);
    expect(messages(NouveauMotDePasseSchema.safeParse('Court-1'))).toContain('erreurs.motDePasse.tropCourt');
    expect(messages(NouveauMotDePasseSchema.safeParse('sanschiffreici'))).toContain(
      'erreurs.motDePasse.lettreEtChiffre',
    );
    expect(messages(NouveauMotDePasseSchema.safeParse('1234567890'))).toContain('erreurs.motDePasse.lettreEtChiffre');
  });

  it('ChangementMotDePasseSchema : la confirmation doit être identique', () => {
    expect(
      ChangementMotDePasseSchema.safeParse({ nouveauMotDePasse: 'Nouveau-Mot-2026', confirmation: 'Nouveau-Mot-2026' })
        .success,
    ).toBe(true);
    expect(
      messages(
        ChangementMotDePasseSchema.safeParse({ nouveauMotDePasse: 'Nouveau-Mot-2026', confirmation: 'Autre-Mot-2026' }),
      ),
    ).toEqual(['erreurs.motDePasse.confirmation']);
  });

  it('ChangementLangueSchema : fr ou en', () => {
    expect(ChangementLangueSchema.safeParse({ langue: 'en' }).success).toBe(true);
    expect(ChangementLangueSchema.safeParse({ langue: 'de' }).success).toBe(false);
  });

  it('MoiSchema : codes de profil en chaînes libres (invariant 11)', () => {
    const moi = {
      id: 'u1',
      identifiant: 'gs.dev',
      nom: 'NOM',
      prenoms: 'Prénom',
      langue: 'fr',
      doitChangerMotDePasse: false,
      profils: [{ code: 'NOUVEAU_PROFIL', libelle: 'Nouveau', libelleEn: 'New', perimetre: null }],
      droits: { 'F-12': ['E', 'L'] },
      phaseLivree: 1,
    };
    expect(MoiSchema.safeParse(moi).success).toBe(true);
    expect(MoiSchema.safeParse({ ...moi, phaseLivree: 4 }).success).toBe(false);
    // Menu allégé (DA-79) : liste de clés d'entrées, facultative.
    expect(MoiSchema.safeParse({ ...moi, menuLecture: ['sessions'] }).success).toBe(true);
    expect(MoiSchema.safeParse({ ...moi, menuLecture: 'sessions' }).success).toBe(false);
  });
});

describe('contrats communs', () => {
  it('ErreurApiSchema : code et message requis', () => {
    expect(ErreurApiSchema.safeParse({ code: 'VALIDATION', message: 'm', champ: 'x', correlation: 'c' }).success).toBe(
      true,
    );
    expect(ErreurApiSchema.safeParse({ code: 'VALIDATION' }).success).toBe(false);
  });

  it('ErreurApiSchema : catégorie et « réessayable » facultatifs, catégorie dans la liste fermée', () => {
    const base = { code: 'CONFLIT_CONCURRENT', message: 'm', correlation: 'c' };
    expect(ErreurApiSchema.safeParse({ ...base, categorie: 'conflit', reessayable: true }).success).toBe(true);
    expect(ErreurApiSchema.safeParse(base).success).toBe(true);
    expect(ErreurApiSchema.safeParse({ ...base, categorie: 'autre' }).success).toBe(false);
  });

  it('PaginationSchema : page 1 et taille 50 par défaut, taille de 200 au plus', () => {
    expect(PaginationSchema.parse({})).toEqual({ page: 1, taille: 50 });
    expect(PaginationSchema.parse({ page: '3', taille: '10' })).toEqual({ page: 3, taille: 10 });
    expect(PaginationSchema.safeParse({ taille: '500' }).success).toBe(false);
  });

  it('pageDe : liste paginée d’éléments', () => {
    const Page = pageDe(ErreurApiSchema);
    expect(Page.safeParse({ elements: [{ code: 'A', message: 'b' }], total: 1, page: 1, taille: 50 }).success).toBe(
      true,
    );
    expect(Page.safeParse({ elements: [{}], total: 1, page: 1, taille: 50 }).success).toBe(false);
  });

  it('MotifSchema : 10 caractères au moins après suppression des espaces', () => {
    expect(MotifSchema.safeParse('Décision du Doyen').success).toBe(true);
    expect(messages(MotifSchema.safeParse('   court    '))).toEqual(['erreurs.motif.tropCourt']);
  });
});
