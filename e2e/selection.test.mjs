import assert from 'node:assert/strict';
import { test } from 'node:test';
import { choisir, controler, depot } from './selection.mjs';

const carte = {
  PARCOURS: {
    menu: { ecrans: ['e01'], aussi: [], modules: ['auth'] },
    paiement: { ecrans: ['e07'], aussi: ['e06'], modules: ['inscriptions'] },
    note: { ecrans: ['e11'], aussi: [], modules: ['sessions'] },
  },
  TOUJOURS: ['menu'],
  ECRANS_SANS_PARCOURS: ['e06'],
  MODULES_SANS_PARCOURS: ['imports'],
  MODULES_COMMUNS: ['commun'],
};
const TOUS = ['menu', 'paiement', 'note'];
const depotFictif = {
  ecrans: ['e01', 'e06', 'e07', 'e11'],
  modules: ['auth', 'inscriptions', 'sessions', 'imports', 'commun'],
  fichiers: TOUS,
};

test('un écran modifié joue ses parcours, avec la connexion et le menu', () => {
  assert.deepEqual(choisir(['apps/web/src/pages/e07/index.tsx'], carte), ['menu', 'paiement']);
  assert.deepEqual(choisir(['apps/web/src/pages/e06/index.tsx'], carte), ['menu', 'paiement']);
});

test('un module de l’API modifié joue les parcours qui le traversent', () => {
  assert.deepEqual(choisir(['apps/api/src/sessions/sessions.service.ts'], carte), ['menu', 'note']);
});

test('un écran ou un module sans parcours joue la connexion et le menu', () => {
  assert.deepEqual(choisir(['apps/api/src/imports/imports.service.ts'], carte), ['menu']);
});

test('le code commun joue tous les parcours', () => {
  for (const f of [
    'packages/contrats/src/inscriptions.ts',
    'packages/calcul/src/ue.ts',
    'prisma/schema.prisma',
    'docs/habilitations.yaml',
    'apps/web/src/layout/menu.ts',
    'apps/web/src/components/GrilleSaisie.tsx',
    'apps/api/src/commun/erreurs.ts',
    'apps/api/src/application.ts',
    'pnpm-lock.yaml',
    'e2e/soutien/application.ts',
    '.github/workflows/ci.yml',
    'scripts/ci/bout-en-bout.sh',
  ])
    assert.deepEqual(choisir([f], carte), TOUS, f);
});

test('la documentation et les tests des paquets ne jouent rien', () => {
  assert.deepEqual(
    choisir(
      ['docs/README.md', 'GUIDE-DEVELOPPEMENT.md', 'apps/web/src/pages/e07/a.test.tsx', 'apps/api/test/http/a.spec.ts'],
      carte,
    ),
    [],
  );
});

test('les textes d’interface seuls jouent la connexion et le menu', () => {
  assert.deepEqual(choisir(['packages/contrats/src/i18n/fr.json'], carte), ['menu']);
});

test('un parcours modifié est joué', () => {
  assert.deepEqual(choisir(['e2e/parcours/note.spec.ts'], carte), ['note']);
});

test('une carte complète n’a aucun défaut', () => assert.deepEqual(controler(depotFictif, carte), []));

test('un nouvel écran, un nouveau module ou un parcours non déclaré est refusé', () => {
  const defauts = controler(
    {
      ecrans: [...depotFictif.ecrans, 'e99'],
      modules: [...depotFictif.modules, 'nouveau'],
      fichiers: ['menu', 'paiement', 'perdu'],
    },
    carte,
  );
  assert.equal(defauts.length, 4);
  assert.match(defauts[0], /e99/);
  assert.match(defauts[1], /nouveau/);
});

test('une exception devenue inutile ou un écran disparu est refusé', () => {
  assert.equal(controler(depotFictif, { ...carte, ECRANS_SANS_PARCOURS: ['e06', 'e07'] }).length, 1);
  assert.equal(controler({ ...depotFictif, ecrans: ['e01', 'e06', 'e07'] }, carte).length, 1);
});

test('la carte du dépôt est complète', () => assert.deepEqual(controler(depot()), []));
