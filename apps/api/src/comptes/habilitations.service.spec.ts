import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Config } from '../config/config.js';
import { HabilitationsService, lireFichierHabilitations } from './habilitations.service.js';

function fichier(contenu: string): string {
  const chemin = join(mkdtempSync(join(tmpdir(), 'habilitations-')), 'habilitations.yaml');
  writeFileSync(chemin, contenu);
  return chemin;
}

const YAML_TEST = `
profils: [GS, RF, ENS]
libelles: { GS: Gestionnaire, RF: Responsable, ENS: Enseignant }
libelles_en: { GS: Registrar }
fonctions:
  F-01: { libelle: "Années", droits: { GS: E, RF: V } }
  F-09: { libelle: "Étudiants", droits: { GS: L, ENS: L }, perimetre: { ENS: matieres } }
  F-99: { libelle: "Sans droits" }
`;

const service = (chemin: string) => new HabilitationsService({ HABILITATIONS_FICHIER: chemin } as Config);

describe('habilitations (invariants 4 et 11)', () => {
  it('un fichier qui cite un profil inconnu empêche le démarrage', () => {
    expect(() =>
      lireFichierHabilitations(
        fichier('profils: [GS]\nlibelles: { GS: G }\nfonctions:\n  F-01: { libelle: x, droits: { XX: E } }\n'),
      ),
    ).toThrow(/profil inconnu XX/);
  });

  it('un droit autre que E, V ou L empêche le démarrage', () => {
    expect(() =>
      lireFichierHabilitations(
        fichier('profils: [GS]\nlibelles: { GS: G }\nfonctions:\n  F-01: { libelle: x, droits: { GS: Z } }\n'),
      ),
    ).toThrow(/invalide/);
  });

  it('V ou E accordent aussi L ; E n’accorde pas V', () => {
    const h = service(fichier(YAML_TEST));
    expect(h.autorise(['RF'], 'F-01', 'L')).toBe(true);
    expect(h.autorise(['GS'], 'F-01', 'V')).toBe(false);
    expect(h.autorise(['GS'], 'F-inconnue', 'L')).toBe(false);
    expect(h.droitsEffectifs(['GS'])).toEqual({ 'F-01': ['E', 'L'], 'F-09': ['L'] });
  });

  it('libellé anglais, à défaut le libellé français, à défaut le code', () => {
    const h = service(fichier(YAML_TEST));
    expect(h.libelle('GS', 'EN')).toBe('Registrar');
    expect(h.libelle('RF', 'EN')).toBe('Responsable');
    expect(h.libelle('XX', 'FR')).toBe('XX');
    expect(h.profils).toEqual(['GS', 'RF', 'ENS']);
    expect(h.fonctions()).toContain('F-99');
  });

  it('périmètres : null sans restriction, ensemble des périmètres sinon, vide sans droit', () => {
    const h = service(fichier(YAML_TEST));
    expect(h.perimetres(['GS'], 'F-09', 'L')).toBeNull();
    expect(h.perimetres(['ENS'], 'F-09', 'L')).toEqual(new Set(['matieres']));
    expect(h.perimetres(['RF'], 'F-09', 'L')).toEqual(new Set());
    expect(h.perimetres(['GS'], 'F-99', 'L')).toEqual(new Set());
  });
});
