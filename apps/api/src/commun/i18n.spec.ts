import { existeCle, langueDepuisEntete, traduire } from './i18n.js';

describe('messages de l’API (invariant 15)', () => {
  it('traduit une clé dans chaque langue et remplace les paramètres', () => {
    expect(traduire('erreurs.api.ERREUR_INTERNE', 'FR', { correlation: 'abc' })).toContain('abc');
    expect(traduire('erreurs.api.INTROUVABLE', 'EN')).toMatch(/cannot be found/);
  });

  it('une clé inconnue est renvoyée telle quelle (jamais de message vide)', () => {
    expect(traduire('erreurs.inconnue', 'FR')).toBe('erreurs.inconnue');
    expect(existeCle('erreurs.inconnue')).toBe(false);
  });

  it('langue tirée de Accept-Language, français par défaut', () => {
    expect(langueDepuisEntete('en-US,en;q=0.9', 'FR')).toBe('EN');
    expect(langueDepuisEntete('de-DE, fr;q=0.5', 'FR')).toBe('FR');
    expect(langueDepuisEntete(undefined, 'FR')).toBe('FR');
  });
});
