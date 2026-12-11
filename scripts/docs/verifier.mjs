// pnpm docs:verifier [--base origin/main] — échoue si la conception n'a pas suivi le code.
// Utilisé par l'intégration continue, le contrôle de fin de tâche et avant chaque fin de tâche.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { RACINE, CODE, STRUCTURANT, fichiersModifies, habilitations, lire, routesApi } from './commun.mjs';
import { produire } from './generer.mjs';

export function verifier(base) {
  const erreurs = [];
  const avert = [];

  // 1. Parties générées à jour
  for (const [nom, contenu] of Object.entries(produire())) {
    const p = join(RACINE, 'docs/conception/generes', nom);
    if (!existsSync(p) || readFileSync(p, 'utf8') !== contenu) erreurs.push(`docs/conception/generes/${nom} n'est pas à jour : lancer \`pnpm docs:generer\`.`);
  }

  // 1 bis. Traçabilité : fonctions sans écran ou sans route au catalogue (avertissement)
  const trac = produire()['tracabilite.md'];
  for (const m of trac.matchAll(/\*\*(Sans écran|Sans route au catalogue)\*\* : (.*)\./g)) if (m[2] !== 'aucune') avert.push(`Traçabilité — ${m[1].toLowerCase()} : ${m[2]}.`);

  // 2. Journal et dossier modifiés avec le code
  const modifies = fichiersModifies(base);
  const code = modifies.filter((f) => CODE.some((r) => r.test(f)));
  const structurants = modifies.filter((f) => STRUCTURANT.some((r) => r.test(f)));
  if (code.length && !modifies.includes('docs/conception/journal-des-modifications.md'))
    erreurs.push(`Code modifié sans entrée dans docs/conception/journal-des-modifications.md :\n    ${code.slice(0, 10).join('\n    ')}`);
  if (structurants.length && !modifies.includes('docs/conception/dossier-de-conception.md'))
    erreurs.push(`Changement structurant sans mise à jour de docs/conception/dossier-de-conception.md (section concernée) :\n    ${structurants.join('\n    ')}`);
  if (code.length && !modifies.includes('docs/conception/etat-avancement.md'))
    avert.push('docs/conception/etat-avancement.md non modifié : à mettre à jour si une tâche du plan est terminée ou bloquée.');

  // 3. Cohérence : chaque écran a sa ligne dans le dossier (§ 11)
  const dossier = lire('docs/conception/dossier-de-conception.md');
  for (const f of readdirSync(join(RACINE, 'docs/ecrans')).filter((n) => /^E-\d+/.test(n))) {
    const num = f.match(/^E-(\d+)/)[1];
    if (!dossier.includes(`É-${num}`)) erreurs.push(`L'écran É-${num} (${f}) n'apparaît pas dans le dossier de conception (§ 11).`);
  }
  // 4. Cohérence : chaque fonction déclarée dans une route existe dans habilitations.yaml ; toute route a un @Droit
  const fonctions = new Set(Object.keys(habilitations().fonctions));
  for (const r of routesApi()) {
    if (r.droits.includes('AUCUN')) erreurs.push(`Route sans @Droit : ${r.methode} ${r.chemin} (${r.fichier}).`);
    for (const d of r.droits.matchAll(/(F-[\w]+)/g)) if (!fonctions.has(d[1])) erreurs.push(`${r.chemin} utilise ${d[1]}, absente de habilitations.yaml.`);
  }
  // 5. Aucun profil codé en dur (profils = propositions de la FSEG, H7) : comparaison directe à un code de profil
  const profils = habilitations().profils;
  const motif = new RegExp(`(===|!==|==)\\s*['"\`](${profils.join('|')})['"\`]|['"\`](${profils.join('|')})['"\`]\\s*(===|!==|==)`);
  for (const f of modifies.filter((x) => /^apps\/.*\.(ts|tsx)$/.test(x) && existsSync(join(RACINE, x)))) {
    if (motif.test(readFileSync(join(RACINE, f), 'utf8'))) erreurs.push(`${f} compare un code de profil en dur : tester un droit F-xx à la place (GUIDE-DEVELOPPEMENT.md, invariant 11).`);
  }
  // 6. Images : toute image citée dans la documentation existe ; chaque diagramme UML a un titre ; maquettes manquantes signalées
  const sources = [];
  const parcourir = (rep) => { for (const n of readdirSync(join(RACINE, rep), { withFileTypes: true })) {
    const p = `${rep}/${n.name}`;
    if (n.isDirectory() && !['generes', 'export'].includes(n.name)) parcourir(p);
    else if (n.name.endsWith('.md')) sources.push(p);
  } };
  parcourir('docs');
  for (const f of sources) for (const m of lire(f).replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '').matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)) {
    if (/^(https?:|\/)/.test(m[1])) continue;
    if (!existsSync(join(RACINE, f, '..', m[1]))) erreurs.push(`${f} cite l'image ${m[1]}, introuvable.`);
  }
  for (const relUml of ['docs/conception/uml', 'docs/analyse/uml']) {
    const repUml = join(RACINE, relUml);
    if (existsSync(repUml)) for (const n of readdirSync(repUml).filter((x) => /\.(mmd|puml)$/.test(x))) {
      const com = n.endsWith('.puml') ? "'" : '%%';
      if (!readFileSync(join(repUml, n), 'utf8').split('\n').some((l) => l.startsWith(`${com} titre: `))) erreurs.push(`${relUml}/${n} : ligne « ${com} titre: … » manquante.`);
    }
  }
  // Le dossier d'analyse : chaque cas d'utilisation cité (UC-xx) a sa fiche
  const ucTxt = lire('docs/analyse/parties/40-cas-utilisation.md');
  const fiches = new Set([...ucTxt.matchAll(/^### (UC-\d+) /gm)].map((m) => m[1]));
  for (const f of sources) for (const m of lire(f).matchAll(/\bUC-(\d+)\b/g)) if (!fiches.has(`UC-${m[1]}`)) erreurs.push(`${f} cite UC-${m[1]}, sans fiche dans docs/analyse/parties/40-cas-utilisation.md.`);
  const repMaq = join(RACINE, 'docs/conception/images/ecrans');
  const maquettes = existsSync(repMaq) ? readdirSync(repMaq) : [];
  const sansMaquette = readdirSync(join(RACINE, 'docs/ecrans')).filter((n) => /^E-\d+/.test(n)).map((n) => n.match(/^E-\d+/)[0]).filter((c) => !maquettes.some((m) => m.startsWith(c)));
  if (sansMaquette.length) avert.push(`Écrans sans maquette dans docs/conception/images/ecrans/ : ${sansMaquette.join(', ')}.`);
  return { erreurs, avert, modifies };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const i = process.argv.indexOf('--base');
  const { erreurs, avert } = verifier(i > 0 ? process.argv[i + 1] : process.env.DOCS_BASE);
  for (const a of avert) console.warn(`⚠ ${a}`);
  if (erreurs.length) {
    console.error('✗ Documentation de conception non à jour :\n');
    for (const e of erreurs) console.error(`- ${e}\n`);
    console.error('Voir GUIDE-DEVELOPPEMENT.md, « Documentation vivante ».');
    process.exit(1);
  }
  console.log('✓ Documentation de conception à jour.');
}
