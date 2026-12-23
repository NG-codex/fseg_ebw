// Table des états de la session (I2-02, regles-de-gestion § 5) : cohérence de la table, refus hors état, et
// accord entre la table et le droit déclaré par chaque route (@Droit), lu dans les métadonnées des contrôleurs.
import { readFileSync } from 'node:fs';
import YAML from 'yaml';
import { type Acces, CLE_ACCES } from '../comptes/droits.js';
import { ErreurApi } from '../commun/erreurs.js';
import { ElementsDeliberationController } from '../deliberations/elements-deliberation.controller.js';
import { CopiesController } from '../evaluations/copies.controller.js';
import { EpreuvesController } from '../evaluations/epreuves.controller.js';
import { NotesTdController } from '../notes-td/notes-td.controller.js';
import { RequetesController } from '../requetes/requetes.controller.js';
import { DeliberationController } from '../resultats/deliberation.controller.js';
import { ResultatsController } from '../resultats/resultats.controller.js';
import { VerrouillageController } from '../resultats/verrouillage.controller.js';
import { SessionsController } from './sessions.controller.js';
import {
  ACTIONS_SESSION,
  type ActionSession,
  actionsPermises,
  estPermise,
  ORDRE_ETATS,
  verifierEtat,
} from './sessions.etats.js';

const ROUTES: Record<string, [object, string]> = {
  GENERER_EPREUVES: [SessionsController, 'genererEpreuves'],
  CONTROLER: [SessionsController, 'controler'],
  RENVOYER_SAISIE: [SessionsController, 'renvoyerSaisie'],
  LEVER_ANONYMAT: [SessionsController, 'leverAnonymat'],
  LEVER_ANONYMAT_EPREUVE: [EpreuvesController, 'leverAnonymat'],
  RENVOYER_OPERATEUR: [EpreuvesController, 'renvoyerOperateur'],
  CALCULER: [ResultatsController, 'calculer'],
  CHANGER_MODE_CALCUL: [ResultatsController, 'changerModeCalcul'],
  CREER_RATTRAPAGE: [ResultatsController, 'creerRattrapage'],
  PUBLIER: [ResultatsController, 'publier'],
  EDITER_PV_PROVISOIRE: [DeliberationController, 'pvProvisoire'],
  SAISIR_DECISIONS: [DeliberationController, 'decider'],
  DELIBERER: [DeliberationController, 'deliberer'],
  TRAITER_REQUETE: [RequetesController, 'traiter'],
  DEPOSER_ELEMENTS_SIGNES: [ElementsDeliberationController, 'deposer'],
  VERROUILLER: [VerrouillageController, 'verrouiller'],
  ROUVRIR: [VerrouillageController, 'rouvrir'],
  FIXER_INTERVALLE: [EpreuvesController, 'fixerIntervalle'],
  SAISIR_EN_TETE: [EpreuvesController, 'saisirEnTete'],
  SAISIR_PRESENTS: [EpreuvesController, 'saisirPresents'],
  TERMINER_EN_TETES: [EpreuvesController, 'terminerEnTetes'],
  TERMINER_NOTES: [EpreuvesController, 'terminerNotes'],
  POINTER_ASSOCIATIONS: [EpreuvesController, 'pointerAssociations'],
  POINTER_NOTES: [EpreuvesController, 'pointerNotes'],
  SAISIR_NOTE: [CopiesController, 'saisirNote'],
  ANNULER_EN_TETE: [CopiesController, 'annuler'],
  RATTACHER_EN_TETE: [CopiesController, 'rattacher'],
  SAISIR_NOTE_TD: [NotesTdController, 'saisir'],
  TERMINER_NOTES_TD: [NotesTdController, 'terminer'],
  CORRIGER_NOTE_TD_VALIDEE: [NotesTdController, 'corriger'],
  VALIDER_NOTES_TD: [NotesTdController, 'valider'],
};

const actions = Object.keys(ACTIONS_SESSION) as ActionSession[];

describe('I2-02 table des états de la session', () => {
  it('chaque action porte des états connus et un état d’arrivée connu', () => {
    for (const a of actions) {
      const r = ACTIONS_SESSION[a];
      expect(r.etats.length).toBeGreaterThan(0);
      for (const e of r.etats) expect(ORDRE_ETATS).toContain(e);
      if (r.vers !== null) expect(ORDRE_ETATS).toContain(r.vers);
    }
  });

  it('cycle de regles-de-gestion § 5 : transitions déclarées', () => {
    const transitions = actions
      .filter((a) => ACTIONS_SESSION[a].vers !== null)
      .flatMap((a) => ACTIONS_SESSION[a].etats.map((e) => `${e}→${ACTIONS_SESSION[a].vers}`));
    for (const t of [
      'OUVERTE→SAISIE',
      'SAISIE→CONTROLEE',
      'CONTROLEE→SAISIE',
      'CONTROLEE→ANONYMAT_LEVE',
      'ANONYMAT_LEVE→CALCULEE',
      'CALCULEE→PV_PROVISOIRE',
      'PV_PROVISOIRE→DELIBEREE',
      'CALCULEE→PUBLIEE',
      'DELIBEREE→PUBLIEE',
      'PUBLIEE→PUBLIEE',
      'PUBLIEE→VERROUILLEE',
      'VERROUILLEE→DELIBEREE',
    ])
      expect(transitions).toContain(t);
  });

  it('refus hors état : 409 ETAT_SESSION_INVALIDE avec l’action, l’état et les états permis', () => {
    expect(() => verifierEtat('SAISIR_NOTE', 'SAISIE')).not.toThrow();
    try {
      verifierEtat('SAISIR_NOTE', 'OUVERTE');
      throw new Error('aurait dû refuser');
    } catch (e) {
      expect(e).toBeInstanceOf(ErreurApi);
      expect(e).toMatchObject({ statut: 409, code: 'ETAT_SESSION_INVALIDE' });
      expect((e as ErreurApi).options.params).toEqual({
        action: 'SAISIR_NOTE',
        etat: 'OUVERTE',
        etatsPermis: ['SAISIE'],
      });
    }
    expect(actionsPermises('VERROUILLEE')).toEqual(['DEPOSER_ELEMENTS_SIGNES', 'ROUVRIR']);
    expect(estPermise('LEVER_ANONYMAT', 'SAISIE')).toBe(false);
  });

  it('chaque droit de la table existe dans habilitations.yaml', () => {
    const h = YAML.parse(readFileSync(new URL('../../../../docs/habilitations.yaml', import.meta.url), 'utf8')) as {
      fonctions: Record<string, unknown>;
    };
    for (const a of actions) expect(Object.keys(h.fonctions)).toContain(ACTIONS_SESSION[a].droit.fonction);
  });

  it('chaque action routée a sa route, dont le @Droit est celui de la table', () => {
    for (const a of actions) {
      const route = ROUTES[a];
      expect([a, route !== undefined]).toEqual([a, ACTIONS_SESSION[a].routee]);
      if (!route) continue;
      const [classe, methode] = route;
      const handler = (classe as { prototype: Record<string, object> }).prototype[methode]!;
      const acces = Reflect.getMetadata(CLE_ACCES, handler) as Acces;
      expect([a, acces]).toEqual([a, { type: 'droit', ...ACTIONS_SESSION[a].droit }]);
    }
  });
});
