// pnpm docs:dossier — produit docs/conception/export/Dossier_conception_detaillee_FSEG_v<version>.docx (et .pdf si
// LibreOffice est présent) ; pnpm docs:analyse (node scripts/docs/dossier.mjs analyse) produit de la même façon
// docs/conception/export/Cahier_analyse_FSEG_v<version>.docx, assemblé par scripts/docs/assembler-analyse.py.
//
// LibreOffice est présent), avec la mise en page officielle (page de garde, logos, en-têtes) : c'est la seule chaîne
// de production du document. Nécessite : mmdc (@mermaid-js/mermaid-cli) pour les diagrammes Mermaid, Java +
// plantuml.jar (dépendance node-plantuml, ou variable PLANTUML_JAR) pour les cas d'utilisation, et la dépendance docx.
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, isAbsolute } from 'node:path';
import { RACINE } from './commun.mjs';

const a = (p) => join(RACINE, p);
const sortie = a('docs/conception/export');
const cache = join(sortie, 'cache');
mkdirSync(cache, { recursive: true });
const aDispo = (cmd, opt = '--version') => { try { execSync(`${cmd} ${opt}`, { stdio: 'ignore' }); return true; } catch { return false; } };

// 0. Document à produire : dossier de conception (par défaut) ou cahier d'analyse (argument « analyse »)
const ANALYSE = process.argv[2] === 'analyse';
const DOC = ANALYSE
  ? { assembleur: 'scripts/docs/assembler-analyse.py', brut: 'cahier-analyse-complet.md', source: 'cahier-analyse.md', tete: 'docs/analyse/cahier-analyse.md', modele: 'docs/analyse/modele.json', nom: 'Cahier_analyse_FSEG' }
  : { assembleur: 'scripts/docs/assembler-dossier.py', brut: 'dossier-complet.md', source: 'dossier.md', tete: 'docs/conception/dossier-de-conception.md', modele: 'docs/conception/modele/dossier.json', nom: 'Dossier_conception_detaillee_FSEG' };

// 1. Assemblage (dossier de conception en 15 livres, ou cahier d'analyse en 15 chapitres et annexes)
const brut = join(sortie, DOC.brut);
execSync(`python3 "${a(DOC.assembleur)}" "${brut}"`, { stdio: 'inherit' });
let md = readFileSync(brut, 'utf8');

// 2. Taille d'une image PNG ou JPEG, ramenée à 17 cm de large au plus et 860 points de haut
function taille(p) {
  const b = readFileSync(p);
  let w, h;
  if (b[0] === 0x89) { w = b.readUInt32BE(16); h = b.readUInt32BE(20); }
  else { let i = 2; while (i < b.length) { const m = b[i + 1], l = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) { h = b.readUInt16BE(i + 5); w = b.readUInt16BE(i + 7); break; } i += 2 + l; } }
  let W = 640, H = Math.round((h * W) / w);
  if (H > 860) { H = 860; W = Math.round((w * H) / h); }
  return `${W} ${H}`;
}

// 3. Diagrammes → images (mis en cache par empreinte du texte)
const jar = process.env.PLANTUML_JAR || a('node_modules/node-plantuml/vendor/plantuml.jar');
const mmdc = aDispo('mmdc') ? 'mmdc' : aDispo('npx', 'mmdc --version') ? 'npx mmdc' : null;
const plantuml = aDispo('java', '-version') && existsSync(jar);
if (!mmdc) console.warn('⚠ mmdc absent : les diagrammes Mermaid resteront en texte.');
if (!plantuml) console.warn('⚠ Java ou plantuml.jar absent : les cas d\'utilisation resteront en texte.');
// Chromium de puppeteer (utilisé par mmdc) sans bac à sable : Ubuntu 23.10 et suivants interdisent par AppArmor
// les espaces de noms utilisateur dont il a besoin. Seuls les diagrammes du dépôt y sont rendus.
const confPuppeteer = join(cache, 'puppeteer.json');
writeFileSync(confPuppeteer, JSON.stringify({ args: ['--no-sandbox'] }));
md = md.replace(/```(mermaid|plantuml)\n([\s\S]*?)```/g, (tout, langage, code) => {
  const base = join(cache, createHash('sha1').update(langage + code).digest('hex').slice(0, 16));
  if (!existsSync(`${base}.png`)) {
    if (langage === 'mermaid' && mmdc) {
      writeFileSync(`${base}.mmd`, code);
      execSync(`${mmdc} -p "${confPuppeteer}" -i "${base}.mmd" -o "${base}.png" -s 2 -b white --size 1400`, { stdio: ['ignore', 'ignore', 'inherit'] });
    } else if (langage === 'plantuml' && plantuml) {
      writeFileSync(`${base}.puml`, code);
      execSync(`java -jar "${jar}" -tpng "${base}.puml"`, { stdio: ['ignore', 'ignore', 'inherit'] });
    } else return tout;
  }
  return `@@IMG ${base}.png ${taille(`${base}.png`)}`;
});

// 4. Maquettes exportées en HTML (code de l'outil de maquettage) → captures PNG, 1440 px de large, page entière
const maquettesHtml = [...new Set([...md.matchAll(/!\[[^\]]*\]\(([^)\s]+\.html)\)/g)].map((m) => m[1]))];
if (maquettesHtml.length) {
  const { chromium } = await import('playwright');
  const navigateur = await chromium.launch();
  const page = await navigateur.newPage({ viewport: { width: 1440, height: 900 } });
  for (const p of maquettesHtml) {
    const source = isAbsolute(p) ? p : a(p);
    const png = join(cache, createHash('sha1').update(readFileSync(source)).digest('hex').slice(0, 16) + '.png');
    if (!existsSync(png)) {
      await page.goto('file://' + source, { waitUntil: 'networkidle' }).catch(() => page.goto('file://' + source));
      await page.screenshot({ path: png, fullPage: true });
    }
    md = md.replaceAll(`](${p})`, `](${png})`);
  }
  await navigateur.close();
}

// 5. Images citées en Markdown (maquettes, modèles) → images avec légende
md = md.replace(/^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/gm, (tout, leg, p) => {
  const chemin = isAbsolute(p) ? p : a(p);
  return existsSync(chemin) ? `@@IMG ${chemin} ${taille(chemin)} ${leg}`.trimEnd() : tout;
});
md = md.replace(/^> ?/gm, '');

// 6. Mise en page officielle
const dossier = readFileSync(a(DOC.tete), 'utf8');
const version = (dossier.match(/^\| Version \| ([\d.]+)/m) || [, '0.0'])[1];
const mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const d = new Date();
const remplir = (s) => s.replaceAll('{version}', version).replaceAll('{date}', `${d.getDate()} ${mois[d.getMonth()]} ${d.getFullYear()}`).replaceAll('{moisAnnee}', `${mois[d.getMonth()]} ${d.getFullYear()}`);
const cfg = JSON.parse(remplir(readFileSync(a(DOC.modele), 'utf8')));
const source = join(sortie, DOC.source);
writeFileSync(source, md);
const nom = `${DOC.nom}_v${version}`;
cfg.md = source;
cfg.out = join(sortie, `${nom}.docx`);
cfg.logos = { gauche: a(cfg.logos.gauche), droite: a(cfg.logos.droite) };
writeFileSync(join(sortie, 'mise-en-page.json'), JSON.stringify(cfg));
execSync(`node "${a('scripts/docs/mise-en-page.cjs')}" "${join(sortie, 'mise-en-page.json')}"`, { stdio: 'inherit' });
if (aDispo('soffice')) execSync(`soffice --headless --convert-to pdf --outdir "${sortie}" "${cfg.out}"`, { stdio: 'ignore' });
console.log(`Dossier exporté : docs/conception/export/${nom}.docx${aDispo('soffice') ? ' (et .pdf)' : ''}.`);
