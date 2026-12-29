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
  type CycleSession,
  estPermise,
  etatArrivee,
  etatsPermis,
  ORDRE_ETATS,
  verifierEtat,
} from './sessions.etats.js';

const RATTRAPAGE: CycleSession = { deliberee: true };
const NORMALE: CycleSession = { deliberee: false };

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
  DEMANDER_PUBLICATION: [ResultatsController, 'demanderPublication'],
  PUBLIER: [ResultatsController, 'publier'],
  EDITER_PV_PROVISOIRE: [DeliberationController, 'pvProvisoire'],
  SAISIR_DECISIONS: [DeliberationController, 'decider'],
  DELIBERER: [DeliberationController, 'deliberer'],
  TRAITER_REQUETE: [RequetesController, 'traiter'],
  DEPOSER_ELEMENTS_SIGNES: [ElementsDeliberationController, 'deposer'],
  VERROUILLER: [VerrouillageController, 'verrouiller'],
  DEMANDER_REOUVERTURE: [VerrouillageController, 'demanderReouverture'],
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

  // Transitions de chaque cycle : la session délibérée (rattrapage) et la session normale (RG-10).
  const transitions = (cycle: CycleSession) =>
    actions
      .filter((a) => etatArrivee(a, cycle) !== null)
      .flatMap((a) => etatsPermis(a, cycle).map((e) => `${e}→${etatArrivee(a, cycle)}`));
  const COMMUNES = [
    'OUVERTE→SAISIE',
    'SAISIE→CONTROLEE',
    'CONTROLEE→SAISIE',
    'CONTROLEE→ANONYMAT_LEVE',
    'ANONYMAT_LEVE→CALCULEE',
    'PUBLIEE→PUBLIEE',
    'PUBLIEE→VERROUILLEE',
  ];

  it('cycle de regles-de-gestion § 5, rattrapage : PV provisoire, délibération, publication et réouverture', () => {
    const t = transitions(RATTRAPAGE);
    for (const x of [...COMMUNES, 'CALCULEE→PV_PROVISOIRE', 'PV_PROVISOIRE→DELIBEREE', 'DELIBEREE→PUBLIEE'])
      expect(t).toContain(x);
    expect(t).toContain('VERROUILLEE→DELIBEREE');
    expect(t).not.toContain('CALCULEE→PUBLIEE'); // 7.2-a : jamais publié sans délibération du jury
    expect(t).not.toContain('VERROUILLEE→CALCULEE');
  });

  it('cycle de regles-de-gestion § 5, session normale : CALCULEE → PUBLIEE, réouverture en CALCULEE (RG-10)', () => {
    const t = transitions(NORMALE);
    for (const x of [...COMMUNES, 'CALCULEE→PUBLIEE', 'VERROUILLEE→CALCULEE']) expect(t).toContain(x);
    for (const x of ['CALCULEE→PV_PROVISOIRE', 'PV_PROVISOIRE→DELIBEREE', 'DELIBEREE→PUBLIEE', 'VERROUILLEE→DELIBEREE'])
      expect(t).not.toContain(x);
    // Aucun état du cycle normal n'est étranger : jamais PV_PROVISOIRE ni DELIBEREE à l'arrivée.
    expect(t.some((x) => x.endsWith('→PV_PROVISOIRE') || x.endsWith('→DELIBEREE'))).toBe(false);
  });

  it('7.2-a : demande de publication et publication selon le type de session', () => {
    for (const a of ['DEMANDER_PUBLICATION', 'PUBLIER'] as const) {
      expect(etatsPermis(a, RATTRAPAGE)).toEqual(['DELIBEREE']);
      expect(etatsPermis(a, NORMALE)).toEqual(['CALCULEE']);
      expect(estPermise(a, 'CALCULEE', RATTRAPAGE)).toBe(false);
      expect(estPermise(a, 'PV_PROVISOIRE', RATTRAPAGE)).toBe(false);
      expect(() => verifierEtat(a, 'CALCULEE', RATTRAPAGE)).toThrow(ErreurApi);
      expect(estPermise(a, 'DELIBEREE', NORMALE)).toBe(false);
    }
  });

  it('8.4-a : session normale fermée au jury, mode de calcul jusqu’au calcul seulement', () => {
    for (const a of ['EDITER_PV_PROVISOIRE', 'SAISIR_DECISIONS', 'DELIBERER'] as const) {
      expect(etatsPermis(a, NORMALE)).toEqual([]);
      for (const e of ORDRE_ETATS) expect(estPermise(a, e, NORMALE)).toBe(false);
    }
    expect(estPermise('SAISIR_DECISIONS', 'DELIBEREE', RATTRAPAGE)).toBe(true);
    expect(estPermise('CHANGER_MODE_CALCUL', 'CALCULEE', NORMALE)).toBe(true);
    expect(estPermise('CHANGER_MODE_CALCUL', 'DELIBEREE', NORMALE)).toBe(false);
    expect(estPermise('CHANGER_MODE_CALCUL', 'DELIBEREE', RATTRAPAGE)).toBe(true);
    expect(etatArrivee('ROUVRIR', NORMALE)).toBe('CALCULEE');
    expect(etatArrivee('ROUVRIR', RATTRAPAGE)).toBe('DELIBEREE');
    expect(etatArrivee('DEMANDER_REOUVERTURE', NORMALE)).toBeNull();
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
    expect(actionsPermises('VERROUILLEE')).toEqual(['DEPOSER_ELEMENTS_SIGNES', 'DEMANDER_REOUVERTURE', 'ROUVRIR']);
    expect(actionsPermises('CALCULEE', NORMALE)).toContain('PUBLIER');
    expect(actionsPermises('CALCULEE', RATTRAPAGE)).not.toContain('PUBLIER');
    expect(actionsPermises('CALCULEE', RATTRAPAGE)).toContain('EDITER_PV_PROVISOIRE');
    expect(actionsPermises('CALCULEE', NORMALE)).not.toContain('EDITER_PV_PROVISOIRE');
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
