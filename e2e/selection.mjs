// Sélection des parcours de bout en bout (DA-81). Sans dépendance : jouée avant toute installation par le travail
// « Périmètre » de l'intégration continue.
//   node e2e/selection.mjs --verifier          la carte est complète (écrans, modules, fichiers) ; code 1 sinon
//   node e2e/selection.mjs --base origin/main  parcours concernés par la branche, séparés par des espaces
//   node e2e/selection.mjs --tous              tous les parcours
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as carteDuDepot from './carte.mjs';

const RACINE = fileURLToPath(new URL('../', import.meta.url));

// Sans effet sur l'application qui tourne : documentation, tests des paquets, et textes d'interface (leurs clés sont
// contrôlées par i18n:verifier ; presque tout écran modifié en ajoute, ils ne disent rien du parcours concerné).
const SANS_EFFET = [
  /^docs\/(?!habilitations\.yaml$|referentiel\/)/,
  /^[^/]+\.md$/,
  /^\.github\/(?!workflows\/ci\.yml$)/,
  /\.(test|spec)\.tsx?$/,
  /^apps\/(api|web\/src)\/test\//,
  /^scripts\/(?!ci\/bout-en-bout\.sh$|ci\/detecter-perimetre\.sh$|sql\/)/,
  /^deploiement\//,
];
const TEXTES = /^packages\/contrats\/src\/i18n\//;

/** Parcours concernés par une liste de fichiers modifiés (chemins depuis la racine du dépôt), dans l'ordre de la carte. */
export function choisir(fichiers, carte = carteDuDepot) {
  const tous = Object.keys(carte.PARCOURS);
  const retenus = new Set();
  let code = false;
  for (const f of fichiers) {
    const parcours = f.match(/^e2e\/parcours\/([^/]+)\.spec\.ts$/)?.[1];
    if (parcours) {
      if (carte.PARCOURS[parcours]) retenus.add(parcours);
      continue;
    }
    if (SANS_EFFET.some((r) => r.test(f))) continue;
    code = true;
    if (TEXTES.test(f)) continue;
    const ecran = f.match(/^apps\/web\/src\/pages\/([^/]+)\//)?.[1];
    const module = f.match(/^apps\/api\/src\/([^/]+)\//)?.[1];
    // Code commun (contrats, droits, menu, composants, base, moteur, outillage) : tous les parcours.
    if (!ecran && (!module || carte.MODULES_COMMUNS.includes(module))) return tous;
    for (const [nom, p] of Object.entries(carte.PARCOURS))
      if (ecran ? [...p.ecrans, ...p.aussi].includes(ecran) : p.modules.includes(module)) retenus.add(nom);
  }
  if (code) carte.TOUJOURS.forEach((nom) => retenus.add(nom));
  return tous.filter((nom) => retenus.has(nom));
}

/** Défauts de la carte par rapport aux dossiers du dépôt : liste vide si elle est complète. */
export function controler({ ecrans, modules, fichiers }, carte = carteDuDepot) {
  const defauts = [];
  const noms = Object.keys(carte.PARCOURS);
  const parcours = Object.values(carte.PARCOURS);
  const joues = parcours.flatMap((p) => p.ecrans);
  const traverses = parcours.flatMap((p) => p.modules);

  const declares = [...joues, ...carte.ECRANS_SANS_PARCOURS];
  for (const e of ecrans)
    if (!declares.includes(e))
      defauts.push(
        `Écran sans parcours : ${e}. Écrire un parcours dans e2e/parcours/ et le déclarer dans e2e/carte.mjs.`,
      );
  for (const e of new Set([...declares, ...parcours.flatMap((p) => p.aussi)]))
    if (!ecrans.includes(e)) defauts.push(`e2e/carte.mjs cite l'écran ${e}, qui n'existe pas.`);
  for (const e of carte.ECRANS_SANS_PARCOURS)
    if (joues.includes(e)) defauts.push(`L'écran ${e} a maintenant un parcours : le retirer de ECRANS_SANS_PARCOURS.`);

  const modulesDeclares = [...traverses, ...carte.MODULES_SANS_PARCOURS, ...carte.MODULES_COMMUNS];
  for (const m of modules)
    if (!modulesDeclares.includes(m)) defauts.push(`Module de l'API non déclaré dans e2e/carte.mjs : ${m}.`);
  for (const m of new Set(modulesDeclares))
    if (!modules.includes(m) && m !== 'generated') defauts.push(`e2e/carte.mjs cite le module ${m}, qui n'existe pas.`);
  for (const m of carte.MODULES_SANS_PARCOURS)
    if (traverses.includes(m))
      defauts.push(`Le module ${m} a maintenant un parcours : le retirer de MODULES_SANS_PARCOURS.`);

  for (const n of noms) if (!fichiers.includes(n)) defauts.push(`Parcours sans fichier : e2e/parcours/${n}.spec.ts.`);
  for (const f of fichiers)
    if (!noms.includes(f)) defauts.push(`Parcours non déclaré dans e2e/carte.mjs : e2e/parcours/${f}.spec.ts.`);
  return defauts;
}

const dossiers = (chemin) =>
  readdirSync(`${RACINE}${chemin}`, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

export const depot = () => ({
  ecrans: dossiers('apps/web/src/pages').filter((d) => /^e\d/.test(d)),
  modules: dossiers('apps/api/src'),
  fichiers: readdirSync(`${RACINE}e2e/parcours`)
    .filter((f) => f.endsWith('.spec.ts'))
    .map((f) => f.slice(0, -'.spec.ts'.length)),
});

function principal([option, valeur]) {
  if (option === '--verifier') {
    const defauts = controler(depot());
    defauts.forEach((d) => console.error(`✗ ${d}`));
    if (defauts.length) process.exit(1);
    console.log('✓ Chaque écran et chaque module est déclaré dans la carte des parcours.');
  } else if (option === '--base' && valeur) {
    // Fichiers changés depuis l'ancêtre commun ; un renommage compte pour ses deux chemins.
    const sortie = execFileSync('git', ['diff', '--name-only', '--no-renames', `${valeur}...HEAD`], {
      cwd: RACINE,
      encoding: 'utf8',
    });
    console.log(choisir(sortie.split('\n').filter(Boolean)).join(' '));
  } else if (option === '--tous') console.log(Object.keys(carteDuDepot.PARCOURS).join(' '));
  else {
    console.error('Usage : node e2e/selection.mjs --verifier | --base <référence> | --tous');
    process.exit(2);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal(process.argv.slice(2));
