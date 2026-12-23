#!/usr/bin/env node
// Bilinguisme (invariant 15) : les catalogues fr.json et en.json ont les mêmes clés, sans texte vide, et toute clé
// écrite en toutes lettres dans le code (t('…'), i18nKey="…", cle: '…') existe dans les deux catalogues.
// Les clés construites à l'exécution (gabarits de chaîne) ne sont pas contrôlées ici ; une ligne qui porte un préfixe
// complété à l'exécution se marque d'un commentaire « i18n:ignorer » avec sa raison. Usage : pnpm i18n:verifier
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const racine = new URL('../..', import.meta.url).pathname;
const catalogue = (langue) => JSON.parse(readFileSync(join(racine, 'packages/contrats/src/i18n', `${langue}.json`), 'utf8'));

function aplatir(objet, prefixe = '', sortie = new Map()) {
  for (const [cle, valeur] of Object.entries(objet)) {
    const chemin = prefixe ? `${prefixe}.${cle}` : cle;
    if (valeur !== null && typeof valeur === 'object') aplatir(valeur, chemin, sortie);
    else sortie.set(chemin, valeur);
  }
  return sortie;
}

const fr = aplatir(catalogue('fr'));
const en = aplatir(catalogue('en'));
const erreurs = [];
for (const [a, b, nom] of [[fr, en, 'en.json'], [en, fr, 'fr.json']]) {
  for (const cle of a.keys()) if (!b.has(cle)) erreurs.push(`clé absente de ${nom} : ${cle}`);
}
for (const [nom, cat] of [['fr.json', fr], ['en.json', en]]) {
  for (const [cle, valeur] of cat) if (typeof valeur === 'string' && valeur.trim() === '') erreurs.push(`texte vide dans ${nom} : ${cle}`);
}

// Une clé existe si elle est une feuille, la racine d'un pluriel (cle_one, cle_other…) ou un sous-arbre (returnObjects).
const feuilles = new Set(fr.keys());
const existe = (cle) => {
  if (feuilles.has(cle)) return true;
  for (const f of feuilles) if (f.startsWith(`${cle}_`) || f.startsWith(`${cle}.`)) return true;
  return false;
};

const MOTIFS = [
  /(?<![\w$.])t\(\s*['"]([A-Za-z][\w-]*(?:\.[\w-]+)+)['"]/g,
  /i18nKey=["']([A-Za-z][\w-]*(?:\.[\w-]+)+)["']/g,
  /\bcle:\s*['"]([A-Za-z][\w-]*(?:\.[\w-]+)+)['"]/g,
];
const DOSSIERS = ['apps/web/src', 'apps/api/src', 'packages/contrats/src'];
const ignore = (chemin) =>
  /(^|\/)(generated|node_modules|dist)(\/|$)/.test(chemin) || /\.(test|spec)\.[cm]?[jt]sx?$/.test(chemin);

function parcourir(dossier) {
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (ignore(chemin)) continue;
    if (statSync(chemin).isDirectory()) parcourir(chemin);
    else if (/\.[cm]?[jt]sx?$/.test(nom)) {
      const lignes = readFileSync(chemin, 'utf8').split('\n');
      lignes.forEach((ligne, i) => {
        if (ligne.includes('i18n:ignorer')) return; // préfixe complété à l'exécution, justifié sur la ligne
        for (const motif of MOTIFS) {
          for (const m of ligne.matchAll(motif)) {
            if (!existe(m[1])) erreurs.push(`clé absente des catalogues : ${m[1]} (${chemin.slice(racine.length)}:${i + 1})`);
          }
        }
      });
    }
  }
}
for (const d of DOSSIERS) parcourir(join(racine, d));

if (erreurs.length) {
  console.error([...new Set(erreurs)].map((e) => `✗ ${e}`).join('\n'));
  console.error(`\n${new Set(erreurs).size} défaut(s) de traduction.`);
  process.exit(1);
}
console.log(`✓ Catalogues bilingues complets (${fr.size} clés) et clés du code présentes.`);
