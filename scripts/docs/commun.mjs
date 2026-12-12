// Outils partagés des scripts de documentation. Aucune dépendance hors `yaml`.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { execSync } from 'node:child_process';
import YAML from 'yaml';

export const RACINE = new URL('../../', import.meta.url).pathname;
export const lire = (p) => readFileSync(join(RACINE, p), 'utf8');
export const existe = (p) => existsSync(join(RACINE, p));

// Fichiers dont la modification exige une mise à jour de la conception.
export const CODE = [/^apps\//, /^packages\//, /^prisma\//, /^gabarits\//, /^deploiement\//,
  /^docs\/habilitations\.yaml$/, /^docs\/regles-de-gestion\.md$/, /^docs\/ecrans\//];
// Fichiers dont la modification exige aussi le dossier lui-même (pas seulement le journal).
export const STRUCTURANT = [/^prisma\/schema\.prisma$/, /^docs\/habilitations\.yaml$/,
  /^docs\/regles-de-gestion\.md$/, /^docs\/ecrans\/E-\d+/, /^apps\/api\/src\/[^/]+\/$/, /^deploiement\//];
// Fichiers ignorés (tests, verrous, génération).
export const IGNORES = [/\.(test|spec)\.[tj]sx?$/, /pnpm-lock\.yaml$/, /^docs\/conception\/generes\//];

export function fichiersModifies(base) {
  const git = (c) => { try { return execSync(c, { cwd: RACINE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };
  let liste = '';
  if (base) liste = git(`git diff --name-only ${base}...HEAD`);
  // Modifications non committées (contrôle de fin de tâche, usage local) + nouveaux fichiers.
  liste += git('git diff --name-only HEAD') + git('git ls-files --others --exclude-standard');
  const fichiers = [...new Set(liste.split('\n').map((l) => l.trim()).filter(Boolean))];
  // Nouveaux dossiers de module API (ex. apps/api/src/acquis/…) : signalés comme structurants.
  for (const f of [...fichiers]) {
    const m = f.match(/^(apps\/api\/src\/[^/]+\/)/);
    // Sans la barre finale : `git ls-tree -d HEAD dossier/` liste les sous-dossiers du dossier, et un module sans
    // sous-dossier passait pour nouveau ; `dossier` (sans barre) désigne le dossier lui-même.
    if (m && !git(`git ls-tree -d HEAD ${m[1].replace(/\/$/, '')}`).trim()) fichiers.push(m[1]);
  }
  return fichiers.filter((f) => !IGNORES.some((r) => r.test(f)));
}

export function habilitations() { return YAML.parse(lire('docs/habilitations.yaml')); }

export function modelesPrisma() {
  const s = lire('prisma/schema.prisma');
  const modeles = [];
  for (const m of s.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)) {
    const champs = [];
    for (const l of m[2].split('\n')) {
      const c = l.trim().match(/^(\w+)\s+([\w\[\]?]+)(.*?)(\/\/\s*(.*))?$/);
      if (!c || c[1].startsWith('@@')) continue;
      champs.push({ nom: c[1], type: c[2], attributs: c[3].trim(), commentaire: (c[5] || '').trim() });
    }
    modeles.push({ nom: m[1], champs });
  }
  const enums = [...s.matchAll(/^enum (\w+) \{([\s\S]*?)^\}/gm)].map((e) => ({
    nom: e[1], valeurs: e[2].split('\n').map((l) => l.replace(/\/\/.*/, '').trim()).filter((v) => v && !v.startsWith('@@')) }));
  return { modeles, enums };
}

export function routesApi() {
  const dossier = join(RACINE, 'apps/api/src');
  if (!existsSync(dossier)) return [];
  const routes = [];
  const parcourir = (d) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) {
        if (n !== 'generated') parcourir(p); // client Prisma généré : aucun contrôleur
      } else if (n.endsWith('.ts') && !n.endsWith('.spec.ts')) {
        // Tout fichier qui déclare un contrôleur (`*.controller.ts`, mais aussi un module qui porte le sien) ; un
        // fichier peut en déclarer plusieurs : chaque route prend le préfixe du @Controller qui la précède.
        const s = readFileSync(p, 'utf8');
        if (!s.includes('@Controller(')) continue;
        for (const bloc of s.split(/(?=@Controller\()/).filter((x) => x.startsWith('@Controller('))) {
        const base = (bloc.match(/^@Controller\(\s*['"`]([^'"`]*)['"`]/) || [])[1] || '';
        const re = /@(Get|Post|Patch|Put|Delete)\(\s*(?:['"`]([^'"`]*)['"`])?\s*\)([\s\S]*?)(?=@(?:Get|Post|Patch|Put|Delete)\(|$)/g;
        for (const r of bloc.matchAll(re)) {
          const droits = [...r[3].matchAll(/@Droit\(\s*['"`](F-[\w]+)['"`]\s*,\s*['"`](E|V|L)['"`]/g)].map((d) => `${d[1]} (${d[2]})`);
          // Routes sans fonction F-xx : @Public() (sans connexion) et @Connecte() (tout compte connecté).
          if (/@Public\(\)/.test(r[3])) droits.push('public (sans connexion)');
          if (/@Connecte\(\)/.test(r[3])) droits.push('connecté (tout profil)');
          routes.push({ methode: r[1].toUpperCase(), chemin: `/api/v1/${[base, r[2]].filter(Boolean).join('/')}`.replace(/\/+/g, '/'),
            droits: droits.join(', ') || '**AUCUN @Droit**', fichier: relative(RACINE, p) });
        }
        }
      }
    }
  };
  parcourir(dossier);
  return routes.sort((a, b) => a.chemin.localeCompare(b.chemin) || a.methode.localeCompare(b.methode));
}
