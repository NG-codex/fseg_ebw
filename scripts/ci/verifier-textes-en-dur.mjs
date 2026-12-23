#!/usr/bin/env node
// Bilinguisme (invariant 15, I0-07) : aucun texte visible écrit en dur dans les composants de l'interface. Le script lit
// chaque fichier .tsx et .ts de apps/web/src (hors tests) avec le compilateur TypeScript et signale :
//   - un texte JSX qui contient une lettre (<Text>Bonjour</Text>) ;
//   - une chaîne littérale qui contient une lettre, placée directement dans le JSX ({'Bonjour'}) ;
//   - une chaîne littérale qui contient une lettre, donnée à un attribut visible (label, placeholder, title, aria-label,
//     alt, description, error, tooltip…), ou à une propriété d'objet du même nom ({ label: 'Bonjour' }, notifications).
// Les noms propres, sigles et symboles qui ne se traduisent pas (FSEG, FCFA…) passent par le catalogue comme le reste.
// Une ligne justifiée se marque d'un commentaire « textes:ignorer » avec sa raison (dans le JSX :
// {/* textes:ignorer (raison) */} sur la ligne qui précède). Usage : pnpm i18n:verifier (joué par l'étape Qualité).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

const racine = new URL('../..', import.meta.url).pathname;
const DOSSIER = join(racine, 'apps/web/src');
const ATTRIBUTS = new Set([
  'label',
  'placeholder',
  'title',
  'aria-label',
  'alt',
  'description',
  'error',
  'tooltip',
  'message',
  'confirmLabel',
  'cancelLabel',
  'emptyMessage',
  'nothingFoundMessage',
]);
const LETTRE = /\p{L}/u;
const ignore = (chemin) =>
  /(^|\/)(generated|node_modules|dist)(\/|$)/.test(chemin) || /\.(test|spec)\.[cm]?[jt]sx?$/.test(chemin);

function fichiers(dossier, sortie = []) {
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (ignore(chemin)) continue;
    if (statSync(chemin).isDirectory()) fichiers(chemin, sortie);
    else if (/\.tsx?$/.test(nom) && !nom.endsWith('.d.ts')) sortie.push(chemin);
  }
  return sortie;
}

export function analyser(source, nom = 'fichier.tsx') {
  const sf = ts.createSourceFile(nom, source, ts.ScriptTarget.Latest, true, nom.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const lignes = source.split('\n');
  const ignoree = (n) => {
    const l = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line;
    return lignes[l]?.includes('textes:ignorer') || (l > 0 && lignes[l - 1]?.includes('textes:ignorer'));
  };
  const defauts = [];
  const signaler = (n, texte) => {
    if (ignoree(n)) return;
    const { line } = sf.getLineAndCharacterOfPosition(n.getStart(sf));
    defauts.push({ ligne: line + 1, texte: texte.trim().replace(/\s+/g, ' ').slice(0, 60) });
  };
  const litteral = (e) =>
    e && (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) && LETTRE.test(e.text) ? e.text : null;
  const visiter = (n) => {
    if (ts.isJsxText(n) && LETTRE.test(n.text)) signaler(n, n.text);
    else if (ts.isJsxExpression(n) && n.parent && (ts.isJsxElement(n.parent) || ts.isJsxFragment(n.parent))) {
      const t = litteral(n.expression);
      if (t) signaler(n, t);
    } else if (ts.isJsxAttribute(n) && ATTRIBUTS.has(n.name.getText(sf)) && n.initializer) {
      const init = n.initializer;
      const t = ts.isStringLiteral(init) ? (LETTRE.test(init.text) ? init.text : null) : litteral(init.expression);
      if (t) signaler(n, t);
    } else if (
      ts.isPropertyAssignment(n) &&
      (ts.isIdentifier(n.name) || ts.isStringLiteral(n.name)) &&
      ATTRIBUTS.has(n.name.text)
    ) {
      const t = litteral(n.initializer);
      if (t) signaler(n, t);
    }
    ts.forEachChild(n, visiter);
  };
  visiter(sf);
  return defauts;
}

// Lancé en ligne de commande (et non importé par un test) : parcourt apps/web/src.
if (import.meta.url === `file://${process.argv[1]}`) {
  // Garde-fou : le contrôle doit encore reconnaître chaque forme de texte en dur (sinon il passerait sans rien voir).
  const temoin = analyser(
    "const A = () => <p title=\"Un\">Deux{'Trois'}<B label={`Quatre`} aria-label={x} />{t('a.b')} · 12</p>;\n" +
      "notifications.show({ message: 'Cinq' });",
  );
  if (temoin.length !== 5) {
    console.error(`✗ Le contrôle des textes en dur ne reconnaît plus ses cas témoins (${temoin.length} sur 5).`);
    process.exit(1);
  }
  const erreurs = [];
  for (const f of fichiers(DOSSIER))
    for (const d of analyser(readFileSync(f, 'utf8'), f))
      erreurs.push(`✗ texte en dur : « ${d.texte} » (${relative(racine, f)}:${d.ligne})`);
  if (erreurs.length) {
    console.error(erreurs.join('\n'));
    console.error(`\n${erreurs.length} texte(s) visible(s) écrit(s) en dur : passer par une clé de fr.json et en.json.`);
    process.exit(1);
  }
  console.log('✓ Aucun texte visible écrit en dur dans les composants de l’interface.');
}
