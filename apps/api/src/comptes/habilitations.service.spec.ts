import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { executerDansContexte } from '../commun/contexte.js';
import { ErreurApi } from '../commun/erreurs.js';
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
  F-16: { libelle: "TD", droits: { GS: E, ENS: E }, perimetre: { ENS: matieres }, condition: { ENS: "jeuRegles.x = true" } }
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

  it('quatre yeux : fonction inconnue ou sans droit V refusée ; auteur refusé (422), autre compte accepté', async () => {
    const base =
      'profils: [GS, RF]\nlibelles: { GS: G, RF: R }\nfonctions:\n  F-01: { libelle: x, droits: { GS: E, RF: V } }\n  F-02: { libelle: y, droits: { GS: E } }\n';
    expect(() => lireFichierHabilitations(fichier(`${base}quatre_yeux: [F-77]\n`))).toThrow(/fonction inconnue F-77/);
    expect(() => lireFichierHabilitations(fichier(`${base}quatre_yeux: [F-02]\n`))).toThrow(/aucun droit V/);
    const h = service(fichier(`${base}quatre_yeux: [F-01]\n`));
    expect(h.quatreYeux('F-01')).toBe(true);
    expect(h.quatreYeux('F-02')).toBe(false);
    const contexte = { correlation: 'c', langue: 'FR' as const, ip: undefined, utilisateurId: 'moi' };
    await executerDansContexte(contexte, async () => {
      let erreur: unknown;
      try {
        h.exigerAutreAuteur('F-01', ['autre', 'moi']);
      } catch (e) {
        erreur = e;
      }
      expect(erreur).toBeInstanceOf(ErreurApi);
      expect(erreur).toMatchObject({ statut: 422, code: 'REGLE_METIER' });
      expect((erreur as ErreurApi).cle).toBe('erreurs.validation.memeAuteur');
      expect(() => h.exigerAutreAuteur('F-01', ['autre', null])).not.toThrow();
      expect(() => h.exigerAutreAuteur('F-02', ['moi'])).not.toThrow(); // fonction hors de la liste
    });
  });

  it('V ou E accordent aussi L ; E n’accorde pas V', () => {
    const h = service(fichier(YAML_TEST));
    expect(h.autorise(['RF'], 'F-01', 'L')).toBe(true);
    expect(h.autorise(['GS'], 'F-01', 'V')).toBe(false);
    expect(h.autorise(['GS'], 'F-inconnue', 'L')).toBe(false);
    expect(h.droitsEffectifs(['GS'])).toEqual({ 'F-01': ['E', 'L'], 'F-09': ['L'], 'F-16': ['E', 'L'] });
  });

  it('libellé anglais, à défaut le libellé français, à défaut le code', () => {
    const h = service(fichier(YAML_TEST));
    expect(h.libelle('GS', 'EN')).toBe('Registrar');
    expect(h.libelle('RF', 'EN')).toBe('Responsable');
    expect(h.libelle('XX', 'FR')).toBe('XX');
    expect(h.profils).toEqual(['GS', 'RF', 'ENS']);
    expect(h.fonctions()).toContain('F-99');
  });

  it('restriction d’un profil : périmètre et condition, null sinon', () => {
    const h = service(fichier(YAML_TEST));
    expect(h.restriction('ENS', 'F-16')).toEqual({ perimetre: 'matieres', condition: 'jeuRegles.x = true' });
    expect(h.restriction('GS', 'F-16')).toEqual({ perimetre: null, condition: null });
    expect(h.restriction('GS', 'F-inconnue')).toEqual({ perimetre: null, condition: null });
  });

  it('périmètres : null sans restriction, ensemble des périmètres sinon, vide sans droit', () => {
    const h = service(fichier(YAML_TEST));
    expect(h.perimetres(['GS'], 'F-09', 'L')).toBeNull();
    expect(h.perimetres(['ENS'], 'F-09', 'L')).toEqual(new Set(['matieres']));
    expect(h.perimetres(['RF'], 'F-09', 'L')).toEqual(new Set());
    expect(h.perimetres(['GS'], 'F-99', 'L')).toEqual(new Set());
  });

  it('compatibilité : mode STRICTE sans bloc « separation », cumuls incompatibles et sous condition, profils à valider', () => {
    const h = service(fichier(YAML_TEST));
    expect(h.modeSeparation).toBe('STRICTE');
    expect(h.profilsComposes()).toEqual({});
    expect(h.cumul('GS', 'RF')).toBeNull();
    expect(h.aValider('GS')).toBe(false);
    expect(h.droitsDuProfil('RF')).toEqual([{ fonction: 'F-01', niveau: 'V' }]);
    expect(h.libelleFonction('F-01')).toBe('Années');
    expect(h.libelleFonction('F-inconnue')).toBe('F-inconnue');

    const complet = service(
      fichier(`${YAML_TEST}
separation: { mode: EQUIPE_REDUITE, profils_composes: { AGENT: [GS, ENS] } }
incompatibilites: [[GS, ENS]]
sous_condition: [{ profils: [RF, GS], condition: "Contrôle du journal" }]
validation_affectation: [RF]
`),
    );
    expect(complet.modeSeparation).toBe('EQUIPE_REDUITE');
    expect(complet.profilsComposes()).toEqual({ AGENT: ['GS', 'ENS'] });
    expect(complet.cumul('ENS', 'GS')).toEqual({ nature: 'INCOMPATIBLE' });
    expect(complet.cumul('GS', 'RF')).toEqual({ nature: 'SOUS_CONDITION', condition: 'Contrôle du journal' });
    expect(complet.aValider('RF')).toBe(true);
    // Sans approbation_rf : aucun cumul n'attend RF ; seul le profil de validation_affectation la demande.
    expect(complet.approbationRequise('GS', 'ENS')).toBe(false);
    expect(complet.validationRfDemandee(['GS', 'ENS'])).toBe(false);
    expect(complet.validationRfDemandee(['GS', 'RF'])).toBe(true);
  });

  it('dérogation du Doyen (DA-64) : approbation_rf TOUS ou liste de profils, jamais en mode STRICTE', () => {
    const regles = (separation: string) =>
      service(
        fichier(`${YAML_TEST}
separation: ${separation}
incompatibilites: [[GS, ENS], [RF, ENS]]
sous_condition: [{ profils: [RF, GS], condition: "Contrôle du journal" }]
`),
      );
    const tous = regles('{ mode: EQUIPE_REDUITE, approbation_rf: TOUS }');
    expect(tous.approbationRequise('ENS', 'GS')).toBe(true);
    expect(tous.approbationRequise('RF', 'ENS')).toBe(true);
    expect(tous.approbationRequise('RF', 'GS')).toBe(false); // sous condition : motif de dérogation, pas le Doyen
    expect(tous.validationRfDemandee(['GS', 'RF', 'ENS'])).toBe(true);
    expect(tous.validationRfDemandee(['GS', 'RF'])).toBe(false);
    const liste = regles('{ mode: EQUIPE_REDUITE, approbation_rf: [RF] }');
    expect(liste.approbationRequise('GS', 'ENS')).toBe(false);
    expect(liste.approbationRequise('ENS', 'RF')).toBe(true);
    expect(regles('{ mode: STRICTE, approbation_rf: TOUS }').approbationRequise('GS', 'ENS')).toBe(false);
    expect(() => regles('{ mode: EQUIPE_REDUITE, approbation_rf: [XX] }')).toThrow(/XX/);
    expect(() => regles('{ mode: EQUIPE_REDUITE, approbation_rf: CERTAINS }')).toThrow(/invalide/);
  });

  it('règles de cumul citant un profil inconnu, ou profil composé portant le nom d’un profil : démarrage refusé', () => {
    const base = 'profils: [GS]\nlibelles: { GS: G }\nfonctions:\n  F-01: { libelle: x, droits: { GS: E } }\n';
    expect(() => lireFichierHabilitations(fichier(`${base}incompatibilites: [[GS, XX]]\n`))).toThrow(/XX/);
    expect(() =>
      lireFichierHabilitations(fichier(`${base}sous_condition: [{ profils: [YY, GS], condition: c }]\n`)),
    ).toThrow(/YY/);
    expect(() => lireFichierHabilitations(fichier(`${base}validation_affectation: [ZZ]\n`))).toThrow(/ZZ/);
    expect(() =>
      lireFichierHabilitations(fichier(`${base}separation: { mode: STRICTE, profils_composes: { GS: [GS] } }\n`)),
    ).toThrow(/déjà un profil/);
    expect(() =>
      lireFichierHabilitations(fichier(`${base}separation: { mode: STRICTE, profils_composes: { C: [WW] } }\n`)),
    ).toThrow(/WW/);
  });

  it('demandes de correction (RG-57) : objet ou fonction inconnus, niveau non accordé → démarrage refusé', () => {
    const base =
      'profils: [GS, RF]\nlibelles: { GS: G, RF: R }\nfonctions:\n' +
      '  F-01: { libelle: x, droits: { GS: E, RF: V } }\n  F-02: { libelle: y, droits: { GS: L } }\n';
    const section = (enTete: string) =>
      `${base}demandes_correction:\n  EN_TETE: ${enTete}\n` +
      ['NOTE_EXAMEN', 'NOTE_TD', 'MAQUETTE', 'ETABLISSEMENT']
        .map((o) => `  ${o}: { demander: [F-01 E], traiter: F-01 V }\n`)
        .join('');
    const lire = (contenu: string) => () => lireFichierHabilitations(fichier(contenu));
    expect(lire(section('{ demander: [F-99 E], traiter: F-01 V }'))).toThrow(/fonction inconnue F-99/);
    expect(lire(section('{ demander: [F-02 E], traiter: F-01 V }'))).toThrow(/n'accorde le niveau E/);
    expect(
      lire(`${section('{ demander: [F-01 E], traiter: F-02 L }')}  AUTRE: { demander: [F-01 E], traiter: F-01 V }\n`),
    ).toThrow(/invalide/);
    const h = service(fichier(section('{ demander: [F-01 E], traiter: F-01 V }')));
    expect(h.objetsDemandeCorrection()).toHaveLength(5);
    expect(h.peutDemanderCorrection(['GS'], 'EN_TETE')).toBe(true);
    expect(h.peutDemanderCorrection(['RF'], 'EN_TETE')).toBe(false);
    expect(h.peutTraiterCorrection(['RF'], 'MAQUETTE')).toBe(true);
    expect(h.peutTraiterCorrection(['GS'], 'MAQUETTE')).toBe(false);
    const sans = service(fichier(base));
    expect(sans.regleDemandeCorrection('NOTE_TD')).toEqual({ demander: [], traiter: null });
    expect(sans.peutTraiterCorrection(['RF'], 'NOTE_TD')).toBe(false);
  });

  it('menu allégé (DA-79) : union triée des entrées en lecture des profils, profil inconnu refusé', () => {
    const h = service(fichier(`${YAML_TEST}menu_lecture:\n  GS: [sessions, resultats]\n  RF: [journal, sessions]\n`));
    expect(h.menuLecture(['GS'])).toEqual(['resultats', 'sessions']);
    expect(h.menuLecture(['GS', 'RF'])).toEqual(['journal', 'resultats', 'sessions']);
    expect(h.menuLecture(['ENS'])).toEqual([]);
    expect(service(fichier(YAML_TEST)).menuLecture(['GS'])).toEqual([]);
    expect(() => lireFichierHabilitations(fichier(`${YAML_TEST}menu_lecture:\n  XX: [sessions]\n`))).toThrow(
      /menu_lecture : profil inconnu XX/,
    );
  });
});
