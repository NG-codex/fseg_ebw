// pnpm docs:generer — reconstruit docs/conception/generes/ à partir du code.
// Ces fichiers ne se modifient JAMAIS à la main.
import { writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { RACINE, habilitations, modelesPrisma, routesApi, lire } from './commun.mjs';

const ENTETE = '<!-- Fichier généré par `pnpm docs:generer`. Ne pas modifier à la main. -->\n\n';

export function produire() {
  const sorties = {};
  // 1. Modèle de données : tables physiques, clés primaires et étrangères, contraintes, relations.
  sorties['modele-donnees.md'] = dictionnaire();

  // 2. Habilitations
  const h = habilitations();
  const profils = h.profils;
  let hb = `${ENTETE}# Habilitations (générées depuis docs/habilitations.yaml)\n\nLes profils sont des propositions soumises à la FSEG (H7).\n\n| Code | Profil |\n| --- | --- |\n`;
  for (const p of profils) hb += `| ${p} | ${(h.libelles || {})[p] || ''} |\n`;
  hb += `\nLégende des droits : **E** = exécute (crée, saisit, importe, modifie ou lance l'édition) ; **V** = valide (approuve ce qu'un autre profil a préparé : l'opération n'a d'effet qu'après cette validation ; verrouille ou décide) ; **L** = lecture seule (consulte, imprime et exporte ce qui est affiché) ; case vide = aucun accès (l'action n'apparaît pas à l'écran et le serveur répond 403).\n`;
  hb += `\n| Fonction | Libellé | ${profils.join(' | ')} |\n| --- | --- | ${profils.map(() => '---').join(' | ')} |\n`;
  for (const [id, f] of Object.entries(h.fonctions)) hb += `| ${id} | ${f.libelle} | ${profils.map((p) => f.droits?.[p] || '').join(' | ')} |\n`;
  hb += '\n**Incompatibilités** : ' + (h.incompatibilites || []).map((c) => c.join(' + ')).join(' ; ') + '\n';
  hb += '\n**Sous condition** :\n\n' + (h.sous_condition || []).map((c) => `- ${c.profils.join(' + ')} : ${c.condition}`).join('\n') + '\n';
  hb += `\n**Quatre yeux** (validation refusée à l'auteur de ce qui est validé, quel que soit le mode) : ${(h.quatre_yeux || []).join(', ')}\n`;
  sorties['habilitations.md'] = hb;

  // 3. Routes de l'API
  const routes = routesApi();
  let rt = `${ENTETE}# Routes de l'API (générées depuis les @Controller de apps/api/src)\n\n`;
  if (!routes.length) rt += 'Aucun contrôleur pour l\'instant.\n';
  else {
    rt += '| Méthode | Route | Droits | Fichier |\n| --- | --- | --- | --- |\n';
    for (const r of routes) rt += `| ${r.methode} | \`${r.chemin}\` | ${r.droits} | ${r.fichier} |\n`;
  }
  sorties['api-routes.md'] = rt;
  sorties['tracabilite.md'] = tracabilite(h);
  return sorties;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dossier = join(RACINE, 'docs/conception/generes');
  mkdirSync(dossier, { recursive: true });
  for (const [nom, contenu] of Object.entries(produire())) writeFileSync(join(dossier, nom), contenu);
  console.log('docs/conception/generes/ à jour.');
}

// 4. Matrice de traçabilité : fonction → profils → écrans → règles → routes → tests.
// Sources : habilitations.yaml, ligne « Fonctions » et critères des fiches d'écran, catalogue de l'API (70-api.md).
function tracabilite(h) {
  const norm = (x) => x.replace(/\s+bis/, 'bis');
  const ecrans = readdirSync(join(RACINE, 'docs/ecrans')).filter((n) => /^E-\d+/.test(n)).sort().map((n) => {
    const t = lire(`docs/ecrans/${n}`);
    const num = n.match(/^E-(\d+)/)[1];
    const ligne = ((t.match(/\*\*Fonctions\*\*\s*:\s*(.*)/) || [])[1] || '').split(';')[0];
    const fonctions = new Set();
    for (const m of ligne.matchAll(/F-(\d+)\s+à\s+F-(\d+)/g)) for (let k = +m[1]; k <= +m[2]; k++) fonctions.add(`F-${String(k).padStart(2, '0')}`);
    for (const m of ligne.matchAll(/F-\d+(?:\s*bis)?/g)) fonctions.add(norm(m[0]));
    const regles = [...new Set([...t.matchAll(/RG-\d+b?/g)].map((m) => m[0]))].sort((a, b) => parseInt(a.slice(3)) - parseInt(b.slice(3)));
    const crit = ((t.match(/## Critères d'acceptation\n([\s\S]*?)(\n## |$)/) || [])[1] || '').match(/^\d+\./gm) || [];
    return { code: `É-${num}`, num, fonctions, regles, criteres: crit.length };
  });
  const api = lire('docs/conception/parties/70-api.md').split('\n').filter((l) => /^\| (GET|POST|PATCH|PUT|DELETE) /.test(l));
  const ids = Object.keys(h.fonctions);
  let md = `${ENTETE}# Matrice de traçabilité (générée)\n\nChaque fonction du cahier d'analyse est suivie jusqu'à ses écrans, aux règles de gestion que ces écrans appliquent, aux routes de l'API qui la portent et aux tests qui la vérifient : tests de recette TR (critères d'acceptation des écrans, Livre 10) et test d'habilitation TH. Une fonction sans écran ou sans route est signalée en fin de tableau.\n\n`;
  md += '| Fonction | Libellé | Profils | Écrans | Règles appliquées | Routes API | Tests |\n| --- | --- | --- | --- | --- | --- | --- |\n';
  const sansEcran = [], sansRoute = [];
  ids.forEach((id, i) => {
    const f = h.fonctions[id];
    const ecr = ecrans.filter((e) => e.fonctions.has(id));
    const rg = [...new Set(ecr.flatMap((e) => e.regles))].sort((a, b) => parseInt(a.slice(3)) - parseInt(b.slice(3)));
    const rt = api.filter((l) => new RegExp(`\\b${id}\\b`).test(l.split('|').slice(-2, -1)[0] || '')).length;
    const tests = [`TH-${String(i + 1).padStart(3, '0')}`, ...ecr.filter((e) => e.criteres).map((e) => `TR-${e.num}-01 à ${String(e.criteres).padStart(2, '0')}`)];
    if (!ecr.length && !/non utilisé|désactivé/.test(f.libelle)) sansEcran.push(id);
    if (!rt && !/non utilisé|désactivé/.test(f.libelle)) sansRoute.push(id);
    const profils = Object.entries(f.droits || {}).map(([p, n]) => `${p} ${n}`).join(', ');
    md += `| ${id} | ${f.libelle} | ${profils} | ${ecr.map((e) => e.code).join(', ') || '—'} | ${rg.join(', ') || '—'} | ${rt || '—'} | ${tests.join(' ; ')} |\n`;
  });
  const couv = (n) => `${ids.length - n} / ${ids.length} (${(100 * (ids.length - n) / ids.length).toFixed(1).replace('.', ',')} %)`;
  md += `\n**Couverture** : fonctions rattachées à un écran ${couv(sansEcran.length)} ; fonctions portées par au moins une route du catalogue ${couv(sansRoute.length)} ; toutes les fonctions ont un test d'habilitation.\n`;
  md += `\n**Sans écran** : ${sansEcran.join(', ') || 'aucune'}.\n\n**Sans route au catalogue** : ${sansRoute.join(', ') || 'aucune'}.\n`;
  const regles = [...new Set([...lire('docs/regles-de-gestion.md').matchAll(/^\| (RG-\d+b?) \|/gm)].map((m) => m[1]))];
  const citees = new Set(ecrans.flatMap((e) => e.regles));
  md += `\n**Règles de gestion** : ${regles.length} règles ; ${regles.filter((r) => citees.has(r)).length} appliquées par au moins un écran ; les autres relèvent du moteur de calcul ou des éditions : ${regles.filter((r) => !citees.has(r)).join(', ') || 'aucune'}.\n`;
  return md;
}

// Dictionnaire de données : vue « tables et colonnes » du schéma Prisma.
// Les champs de relation Prisma (ex. `matieres Matiere[]` dans Ue) ne sont pas des colonnes : la clé
// étrangère est portée par l'autre table (Matiere.ueId → Ue.id). Le dictionnaire ne montre donc que les
// colonnes réelles, marque PK et FK, et liste les relations à part.
function dictionnaire() {
  const src = lire('prisma/schema.prisma');
  const enums = new Set([...src.matchAll(/^enum (\w+) \{/gm)].map((m) => m[1]));
  const enumVals = Object.fromEntries([...src.matchAll(/^enum (\w+) \{([\s\S]*?)^\}/gm)].map((e) => [e[1], e[2].split('\n').map((l) => l.replace(/\/\/.*/, '').trim()).filter((v) => v && !v.startsWith('@@'))]));
  const M = [];
  for (const m of src.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)) {
    const champs = [], blocs = [];
    for (const l of m[2].split('\n')) {
      const t = l.trim();
      if (t.startsWith('@@')) { blocs.push(t); continue; }
      const c = t.match(/^(\w+)\s+(\w+)(\[\])?(\?)?\s*(.*?)\s*(?:\/\/\s*(.*))?$/);
      if (!c || t.startsWith('//')) continue;
      champs.push({ nom: c[1], type: c[2], liste: !!c[3], opt: !!c[4], attr: c[5] || '', com: (c[6] || '').trim() });
    }
    M.push({ nom: m[1], champs, blocs });
  }
  const noms = new Set(M.map((m) => m.nom));
  const fk = {}; // fk[modele][colonne] = { cible, ref }
  for (const m of M) for (const c of m.champs) {
    const r = c.attr.match(/@relation\([^)]*fields:\s*\[([^\]]+)\][^)]*references:\s*\[([^\]]+)\]/);
    if (noms.has(c.type) && r) r[1].split(',').map((x) => x.trim()).forEach((col, k) => {
      (fk[m.nom] ||= {})[col] = { cible: c.type, ref: r[2].split(',')[k].trim(), via: c.nom };
    });
  }
  const typeSql = (c) => {
    const db = c.attr.match(/@db\.(\w+)(\(([^)]*)\))?/);
    if (db) return ({ Decimal: 'NUMERIC', Char: 'CHAR', VarChar: 'VARCHAR', Date: 'DATE', Text: 'TEXT' }[db[1]] || db[1].toUpperCase()) + (db[3] ? `(${db[3].replace(/\s/g, '')})` : '');
    if (enums.has(c.type)) return `énumération ${c.type}`;
    return { String: /@default\(uuid\(\)\)/.test(c.attr) ? 'UUID (texte)' : 'TEXT', Int: 'INTEGER', BigInt: 'BIGINT', Decimal: 'NUMERIC', Boolean: 'BOOLEAN', DateTime: 'TIMESTAMP', Json: 'JSONB', Bytes: 'BYTEA' }[c.type] || c.type;
  };
  const defaut = (c) => { const d = c.attr.match(/@default\(((?:[^()]|\([^()]*\))*)\)/); return d ? d[1].replace('autoincrement()', 'auto-incrément').replace('uuid()', 'UUID généré').replace('now()', 'date et heure courantes') : ''; };
  const DESC = { id: 'Identifiant technique de la ligne', code: 'Code métier, stable d\'une année à l\'autre', libelle: 'Libellé en français', libelleEn: 'Libellé en anglais', intitule: 'Intitulé en français', version: 'Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE)', creeLe: 'Date et heure de création', modifieLe: 'Date et heure de la dernière modification', motif: 'Motif saisi par l\'utilisateur (obligatoire pour une correction ou une annulation)', actif: 'Faux = élément désactivé (jamais supprimé)', statut: 'État de la ligne', auteurId: 'Utilisateur qui a fait l\'opération', valideParId: 'Utilisateur qui a validé', valideLe: 'Date de la validation', dateDebut: 'Début de validité', dateFin: 'Fin de validité', ordre: 'Ordre d\'affichage ou d\'application', credits: 'Nombre de crédits', montant: 'Montant en FCFA', empreinte: 'Empreinte SHA-256', fichierChemin: 'Chemin du fichier archivé sur le serveur', parametres: 'Paramètres au format JSON', annee: 'Année académique', semestre: 'Semestre (1 ou 2)', nom: 'Nom', prenoms: 'Prénoms', matricule: 'Matricule de l\'étudiant (unique, jamais modifié)', reference: 'Référence du document ou de la décision', commentaire: 'Commentaire libre', observation: 'Observation libre', date: 'Date de l\'opération', langue: 'Langue (FR ou EN)' };
  const esc = (x) => String(x).replace(/\|/g, '\\|');
  // relations inverses : modèle cible → [{ source, col, opt }]
  const inverses = {};
  for (const [src2, cols] of Object.entries(fk)) for (const [col, f] of Object.entries(cols)) {
    const opt = M.find((m) => m.nom === src2).champs.find((c) => c.nom === col)?.opt;
    (inverses[f.cible] ||= []).push({ source: src2, col, opt });
  }
  const DOMAINES = [
    ['Établissement, année et référentiel académique', ['Etablissement', 'Traduction', 'AnneeAcademique', 'JeuRegles', 'Cycle', 'Niveau', 'Filiere', 'Specialite', 'Formation', 'Ue', 'Matiere', 'Enseignant', 'AffectationEnseignement', 'Salle']],
    ['Préinscription et étudiants', ['CampagnePreinscription', 'DossierPreinscription', 'PieceDossier', 'CompteurMatricule', 'Etudiant', 'CorrectionIdentite', 'BlocageEtudiant']],
    ['Inscriptions, programmes et paiements', ['Inscription', 'LigneProgramme', 'Acquis', 'Paiement', 'Moratoire', 'RetenueResultats']],
    ['Examens, résultats, jury et requêtes', ['Session', 'NoteTd', 'Epreuve', 'Copie', 'NoteExamen', 'ExecutionCalcul', 'Resultat', 'DecisionJury', 'Jury', 'ListeJury', 'Requete']],
    ['Comptes, journal, imports et éditions', ['Utilisateur', 'AffectationRole', 'JournalAudit', 'LotImport', 'DocumentEdite']],
  ];
  const range = new Set(DOMAINES.flatMap((d) => d[1]));
  const autres = M.map((m) => m.nom).filter((n) => !range.has(n));
  if (autres.length) DOMAINES.push(['Autres tables', autres]);
  let md = `${ENTETE}# Modèle de données (généré depuis prisma/schema.prisma)\n\n`;
  md += `Ce dictionnaire décrit les **tables réelles** de la base PostgreSQL. Pour chaque table : ses colonnes, sa **clé primaire (PK)**, ses **clés étrangères (FK)** avec la table et la colonne qu'elles désignent, ses contraintes d'unicité et ses relations.\n\n`;
  md += `**Comment lire une relation.** Une relation « un à plusieurs » est portée par une clé étrangère dans la table du côté « plusieurs ». Exemple : une UE contient une ou plusieurs matières ; la table \`Matiere\` a une colonne \`ueId\`, clé étrangère vers \`Ue.id\`. Dans le schéma Prisma, la ligne \`matieres Matiere[]\` de \`Ue\` n'est pas une colonne : c'est un **champ de navigation** qui permet au code de lire les matières d'une UE ; il n'existe pas dans la base. Ces champs figurent ici dans la rubrique « Relations », jamais parmi les colonnes.\n\n`;
  md += `Les tables sont regroupées par domaine ; chaque domaine commence par un diagramme entité-association où figurent les clés primaires et étrangères (les tables d'un autre domaine y apparaissent sans attribut).\n\n`;
  for (const [titre, liste] of DOMAINES) {
    md += `## ${titre}\n\n\`\`\`mermaid\nerDiagram\n`;
    const dedans = new Set(liste);
    for (const n of liste) {
      const m = M.find((x) => x.nom === n); if (!m) continue;
      const cols = m.champs.filter((c) => !noms.has(c.type) && (c.attr.includes('@id') || fk[n]?.[c.nom]));
      md += `  ${n} {\n` + cols.map((c) => `    ${c.type === 'BigInt' ? 'bigint' : c.type === 'Int' ? 'int' : 'string'} ${c.nom} ${c.attr.includes('@id') ? 'PK' : 'FK'}`).join('\n') + `\n  }\n`;
    }
    for (const n of liste) for (const [col, f] of Object.entries(fk[n] || {})) {
      if (!dedans.has(n) && !dedans.has(f.cible)) continue;
      const opt = M.find((m) => m.nom === n).champs.find((c) => c.nom === col)?.opt;
      const unique = M.find((m) => m.nom === n).champs.find((c) => c.nom === col)?.attr.includes('@unique');
      md += `  ${f.cible} ${opt ? '|o' : '||'}--${unique ? 'o|' : 'o{'} ${n} : "${col}"\n`;
    }
    md += '```\n\n';
    for (const n of liste) {
      const m = M.find((x) => x.nom === n); if (!m) continue;
      md += `### Table ${n}\n\n| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |\n| --- | --- | --- | --- | --- | --- |\n`;
      for (const c of m.champs.filter((c) => !noms.has(c.type))) {
        const f = fk[n]?.[c.nom];
        const cle = [c.attr.includes('@id') ? 'PK' : '', f ? `FK → ${f.cible}.${f.ref}` : '', c.attr.includes('@unique') ? 'unique' : ''].filter(Boolean).join(', ');
        let desc = c.com || (f ? `Référence vers la table ${f.cible}` : (DESC[c.nom] || ''));
        if (enums.has(c.type)) desc = [desc, `valeurs : ${enumVals[c.type].join(', ')}`].filter(Boolean).join(' ; ');
        md += `| ${c.nom} | ${esc(typeSql(c))} | ${cle} | ${c.opt ? 'non' : 'oui'} | ${esc(defaut(c))} | ${esc(desc)} |\n`;
      }
      const uniq = m.blocs.filter((b) => b.startsWith('@@unique') || b.startsWith('@@id')).map((b) => (b.startsWith('@@id') ? 'clé primaire composée ' : 'unicité ') + '(' + (b.match(/\[([^\]]+)\]/) || [, ''])[1] + ')');
      const idx = m.blocs.filter((b) => b.startsWith('@@index')).map((b) => '(' + (b.match(/\[([^\]]+)\]/) || [, ''])[1] + ')');
      if (uniq.length) md += `\n**Contraintes d'unicité** : ${uniq.join(' ; ')}.\n`;
      if (idx.length) md += `\n**Index** : ${idx.join(' ; ')}.\n`;
      const rel = [];
      for (const [col, f] of Object.entries(fk[n] || {})) rel.push(`appartient à **${f.cible}** (plusieurs ${n} pour un ${f.cible}) par la clé étrangère \`${col}\``);
      for (const r of inverses[n] || []) rel.push(`est référencée par **${r.source}** (un ${n} pour plusieurs ${r.source}) par \`${r.source}.${r.col}\`${r.opt ? ' (facultative)' : ''}`);
      if (rel.length) md += `\n**Relations** : ${rel.join(' ; ')}.\n`;
      md += '\n';
    }
  }
  md += '## Énumérations\n\n| Énumération | Valeurs |\n| --- | --- |\n';
  for (const [e, v] of Object.entries(enumVals)) md += `| ${e} | ${v.join(', ')} |\n`;
  return md;
}
