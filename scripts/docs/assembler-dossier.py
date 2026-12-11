#!/usr/bin/env python3
"""Assemble le dossier de conception détaillé (un seul Markdown) à partir des sources vivantes du dépôt.

Usage : python3 scripts/docs/assembler-dossier.py sortie.md
Le Markdown produit sert à l'export Word/PDF. Il n'est jamais modifié à la main : on modifie les sources.
"""
import json, re, sys, glob, os
from collections import defaultdict

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
def lire(p): return open(os.path.join(RACINE, p), encoding='utf-8').read()

def decaler(md, n=1, sans_titre=False):
    """Descend les titres de n niveaux ; supprime le titre de niveau 1 si demandé."""
    out = []
    for l in md.split('\n'):
        m = re.match(r'^(#{1,6}) (.*)$', l)
        if m:
            if sans_titre and len(m.group(1)) == 1: continue
            niv = len(m.group(1)) + n
            out.append(('#' * niv + ' ' + m.group(2)) if niv <= 4 else '**' + m.group(2) + '**')
        else:
            out.append(l)
    return '\n'.join(out)

def nettoyer(md):
    md = re.sub(r'<!--.*?-->\n*', '', md, flags=re.S)
    return md.replace('\\_', '_')

IMG_EXT = ('.png', '.jpg', '.jpeg', '.svg', '.html')  # .html : code exporté de l'outil de maquettage, rendu en image à l'export

def images_de(dossier, prefixe):
    """Images déposées dans docs/conception/images/<dossier>/ dont le nom commence par le préfixe (ex. E-11)."""
    rep = os.path.join(RACINE, 'docs/conception/images', dossier)
    if not os.path.isdir(rep): return []
    return sorted(f for f in os.listdir(rep) if f.lower().endswith(IMG_EXT) and re.match(re.escape(prefixe) + r'(\b|[-_.])', f))

def _legendes():
    f = os.path.join(RACINE, 'docs/conception/images/legendes.yaml')
    if not os.path.exists(f): return {}
    import yaml
    return yaml.safe_load(open(f, encoding='utf-8')) or {}
LEGENDES = _legendes()

def legende_image(nom, prefixe):
    if os.path.splitext(nom)[0] in LEGENDES: return LEGENDES[os.path.splitext(nom)[0]]
    reste = os.path.splitext(nom)[0][len(prefixe):].strip('-_ ')
    return reste.replace('-', ' ').replace('_', ' ').strip()

def chemins_images(md, base):
    """Réécrit ![légende](images/…) relatif au fichier source en chemin depuis la racine du dépôt."""
    def r(m):
        cible = m.group(2)
        if re.match(r'^(https?:|/)', cible): return m.group(0)
        return f'![{m.group(1)}]({os.path.normpath(os.path.join(base, cible))})'
    return re.sub(r'!\[([^\]]*)\]\(([^)\s]+)\)', r, md)

# ── Livre 2 : modélisation UML ──────────────────────────────────────────────
FAMILLES = {'1': "Diagrammes de cas d'utilisation", '2': 'Diagrammes de classes', '3': 'Diagrammes de séquence',
            '4': "Diagrammes d'états", '5': "Diagrammes d'activité", '6': 'Diagrammes de composants et de déploiement'}

def uml():
    fichiers = sorted(glob.glob(os.path.join(RACINE, 'docs/conception/uml/*.mmd')) + glob.glob(os.path.join(RACINE, 'docs/conception/uml/*.puml')), key=os.path.basename)
    s = ["Les diagrammes UML de conception sont écrits en texte (Mermaid) dans `docs/conception/uml/` ; ceux de l'analyse (cas d'utilisation en PlantUML, états, activités) sont dans `docs/analyse/uml/`. Tous sont versionnés avec le code et redessinés à chaque export : ils ne se redessinent jamais à la main dans le document Word. Les diagrammes d'architecture (composants, déploiement) figurent au Livre 1, sections 3 et 4 ; le modèle conceptuel complet des données au Livre 7.\n"]
    famille, n = None, 0
    for f in fichiers:
        nom = os.path.basename(f)
        txt = open(f, encoding='utf-8').read()
        # Mermaid : commentaires « %% » ; PlantUML (cas d'utilisation, acteurs en bonhomme) : commentaires « ' »
        com = "'" if nom.endswith('.puml') else '%%'
        titre = (re.search(r'^' + re.escape(com) + r' titre: (.*)$', txt, re.M) or [None, nom])[1]
        legende = (re.search(r'^' + re.escape(com) + r' legende: (.*)$', txt, re.M) or [None, ''])[1]
        code = '\n'.join(l for l in txt.split('\n') if not l.startswith(com)).strip()
        langage = 'plantuml' if nom.endswith('.puml') else 'mermaid'
        if nom[0] != famille:
            famille = nom[0]
            s.append(f"## {FAMILLES.get(famille, 'Autres diagrammes')}\n")
        n += 1
        s.append(f'### Figure {n} — {titre}\n')
        if legende: s.append(legende + '\n')
        s.append('```' + langage + '\n' + code + '\n```\n')
    return '\n'.join(s)

def livre(n, titre, intro=''):
    return f'\n\n# Livre {n} — {titre}\n\n' + (intro + '\n\n' if intro else '')

# ── Livre 2 : référentiel académique ─────────────────────────────────────────
def referentiel():
    data = json.load(open(os.path.join(RACINE, 'docs/referentiel/maquettes-2025-2026.json'), encoding='utf-8'))
    ordre = lambda f: (f['cycle'] != 'LICENCE', re.sub(r'\D', '', f['niveau']) or '0', f['specialite'])
    data.sort(key=ordre)
    s = ['> **Ce livre est un exemple.** Les formations, UE et matières ci-dessous sont celles des maquettes remises par la FSEG pour l\'année 2025-2026. Elles servent à illustrer la structure du référentiel, à alimenter le jeu de données de démonstration (tâche I0-03) et les tests de recette. Elles ne sont pas figées dans l\'application : chaque année, la faculté charge sa maquette officielle par l\'import de la maquette (É-05) ou par le modèle Excel de paramétrage (É-27), et peut créer, renommer ou désactiver des formations, des UE et des matières sans intervention d\'un développeur.\n',
         'Chaque matière porte ses crédits et sa pondération examen / TD / TPE (RG-02).\n',
         '## Synthèse des formations\n',
         '| Cycle | Niveau | Spécialité | UE | Matières | Crédits | Matières avec TD | Écarts constatés |',
         '| --- | --- | --- | --- | --- | --- | --- | --- |']
    usage = defaultdict(set)
    for f in data:
        nm = sum(len(u['matieres']) for u in f['ues'])
        td = sum(1 for u in f['ues'] for m in u['matieres'] if m['td'] > 0)
        ecarts = [f"{u['code']} : {u['credits']} déclarés, {sum(m['credits'] for m in u['matieres'])} dans les matières"
                  for u in f['ues'] if sum(m['credits'] for m in u['matieres']) != u['credits']]
        codes_ue = {u['code'] for u in f['ues']}
        ecarts += [f"{m['code']} est aussi un code d'UE" for u in f['ues'] for m in u['matieres'] if m['code'] in codes_ue]
        s.append(f"| {f['cycle'].capitalize()} | {f['niveau']} | {f['specialite'].title()} | {len(f['ues'])} | {nm} | {sum(u['credits'] for u in f['ues'])} | {td} | {'; '.join(ecarts) or 'Aucun'} |")
        for u in f['ues']:
            for m in u['matieres']:
                usage[(m['code'], m['intitule'])].add(f"{f['cycle'][0]}{re.sub(r'[^0-9]', '', f['niveau'])} {f['specialite'].title()}")
    s.append('\nLes maquettes listent 60 crédits par formation sans indiquer le semestre des UE (question Q54).\n')
    for f in data:
        s.append(f"## {f['cycle'].capitalize()} — niveau {f['niveau']} — {f['specialite'].title()}\n")
        s.append('| UE | Intitulé de l\'UE | Crédits UE | Matière | Intitulé de la matière | %EE | %TD | %TPE | Crédits |')
        s.append('| --- | --- | --- | --- | --- | --- | --- | --- | --- |')
        for u in f['ues']:
            for k, m in enumerate(u['matieres']):
                tete = (u['code'], u['intitule'].title(), str(u['credits'])) if k == 0 else ('', '', '')
                s.append(f"| {tete[0]} | {tete[1]} | {tete[2]} | {m['code']} | {m['intitule'].capitalize()} | {m['ee']} | {m['td'] or ''} | {m['tpe'] or ''} | {m['credits']} |")
        s.append('')
    communes = sorted([(c, l, v) for (c, l), v in usage.items() if len(v) > 1], key=lambda x: -len(x[2]))
    s.append('## Matières communes à plusieurs spécialités\n')
    s.append('Ces matières sont composées par plusieurs spécialités : une seule épreuve par session, avec attribution des anonymats « générale » ou « par spécialité » (écran É-10, repris de SYGETU).\n')
    s.append('| Code | Matière | Formations | Nombre |')
    s.append('| --- | --- | --- | --- |')
    for c, l, v in communes:
        s.append(f"| {c} | {l.capitalize()} | {', '.join(sorted(v))} | {len(v)} |")
    return '\n'.join(s)

# ── Livre 9 : plan de tests ─────────────────────────────────────────────────
def plan_tests():
    s = ['Le plan de tests rassemble trois familles : les tests du moteur (exemples chiffrés du Livre 4), les tests de recette par écran (critères d\'acceptation de chaque fiche), et les tests d\'habilitation (chaque fonction, chaque profil). Les colonnes « Résultat », « Date » et « Testeur » servent de cahier de recette.\n']
    s.append('## Scénario de recette de bout en bout\n')
    s.append('Une année fictive (deux formations, une quarantaine d\'étudiants, dont un redoublant, un étudiant non en règle et un candidat en doublon) est déroulée dans l\'ordre des fiches de cas d\'utilisation du cahier d\'analyse (chapitre 8). Chaque étape reprend le scénario nominal et au moins une variante de la fiche.\n')
    s.append('| Cas | Étape | Fiche | Variantes à jouer | Résultat | Date | Testeur |')
    s.append('| --- | --- | --- | --- | --- | --- | --- |')
    uc = re.findall(r'^### (UC-\d+) (.*)$', lire('docs/analyse/parties/40-cas-utilisation.md'), re.M)
    for k, (code, titre) in enumerate(uc, 1):
        bloc = lire('docs/analyse/parties/40-cas-utilisation.md').split(f'### {code} ')[1].split('\n### ')[0]
        var = ', '.join(re.findall(r'^- (\d+[a-z])\.', bloc, re.M))
        s.append(f'| SBE-{k:02d} | {titre} | {code} | {var or "—"} |  |  |  |')
    s.append('')
    s.append('## Tests de recette par écran\n')
    for f in sorted(glob.glob(os.path.join(RACINE, 'docs/ecrans/E-*.md'))):
        t = open(f, encoding='utf-8').read()
        titre = t.split('\n')[0].lstrip('# ').strip()
        num = re.match(r'É-(\d+)', titre).group(1)
        m = re.search(r"## Critères d'acceptation\n(.*?)(\n## |\Z)", t, re.S)
        if not m: continue
        items = re.findall(r'^\d+\.\s+(.*)$', m.group(1), re.M)
        s.append(f'### {titre}\n')
        s.append('| Cas | Critère à vérifier | Résultat | Date | Testeur |')
        s.append('| --- | --- | --- | --- | --- |')
        for k, it in enumerate(items, 1):
            s.append(f'| TR-{num}-{k:02d} | {it.replace("|", "/")} |  |  |  |')
        s.append('')
    import yaml
    h = yaml.safe_load(lire('docs/habilitations.yaml'))
    profils = h['profils']
    s.append('## Tests d\'habilitation\n')
    s.append('Pour chaque fonction, chaque route qui la porte est appelée avec chaque profil : réponse 2xx attendue pour les profils autorisés au niveau requis, 403 pour les autres. Ces tests sont générés automatiquement à partir de `habilitations.yaml` (tâche I1-02).\n')
    s.append('| Cas | Fonction | Profils autorisés (niveau) | Profils refusés (403) |')
    s.append('| --- | --- | --- | --- |')
    for k, (fid, f) in enumerate(h['fonctions'].items(), 1):
        ok = ', '.join(f'{p} ({n})' for p, n in f['droits'].items())
        ko = ', '.join(p for p in profils if p not in f['droits'])
        s.append(f"| TH-{k:03d} | {fid} {f['libelle']} | {ok} | {ko or '—'} |")
    s.append('\n**Incompatibilités** : pour chaque paire, l\'affectation du second profil à un utilisateur qui détient le premier est refusée (409, message explicite).\n')
    s.append('| Cas | Paire de profils | Résultat attendu |')
    s.append('| --- | --- | --- |')
    for k, c in enumerate(h.get('incompatibilites', []), 1):
        s.append(f"| TI-{k:02d} | {' + '.join(c)} | Affectation refusée, journalisée |")
    return '\n'.join(s)

def ecrans():
    txt = decaler(chemins_images(lire('docs/ecrans/_gabarit-et-composants.md'), 'docs/ecrans'), 1)
    for f in sorted(glob.glob(os.path.join(RACINE, 'docs/ecrans/E-*.md'))):
        fiche = decaler(chemins_images(open(f, encoding='utf-8').read(), 'docs/ecrans'), 1)
        code = re.match(r'(E-\d+)', os.path.basename(f)).group(1)
        imgs = images_de('ecrans', code)
        if imgs:
            bloc = '\n**Maquette**\n\n' + '\n\n'.join(
                f"![Maquette {code}{(' / ' + re.match(r'[-_]?(V\d+b?)', i[len(code):]).group(1)) if re.match(r'[-_]?(V\d+b?)', i[len(code):]) else ''} — {legende_image(i, code) or 'vue principale'}](docs/conception/images/ecrans/{i})" for i in imgs) + '\n'
        else:
            bloc = f"\n**Maquette** : à déposer dans `docs/conception/images/ecrans/` sous un nom commençant par `{code}` (exemple : `{code}-vue-principale.png`).\n"
        # la maquette se place juste après le titre et la fiche d'identité de l'écran
        lignes = fiche.split('\n')
        k = next((x for x, l in enumerate(lignes) if l.startswith('### ') and x > 0), len(lignes))
        txt += '\n\n' + '\n'.join(lignes[:k]) + '\n' + bloc + '\n' + '\n'.join(lignes[k:])
    return txt

def main(sortie):
    parts = []
    livre1 = re.sub(r'<!--\s*inclure:\s*(\S+)\s*-->', lambda m: lire('docs/conception/' + m.group(1)), lire('docs/conception/dossier-de-conception.md'))
    parts.append(chemins_images(nettoyer(livre1), 'docs/conception').replace('# Dossier de conception — Application de gestion académique de la FSEG\n', '', 1))
    parts.insert(0, '# Livre 1 — Conception générale\n')
    parts.append(livre(2, 'Modélisation UML de conception', 'Classes et séquences. Les cas d\'utilisation (diagrammes et fiches UC-01 à UC-22), les processus métier (W-00 à W-13), les diagrammes d\'états et d\'activité et le modèle du domaine sont dans le cahier d\'analyse (CENADI/DEL/FSEG/CA/2026-01), qui réunit toute l\'analyse ; ce livre décrit la solution. Chaque diagramme est une source texte du dépôt, tenue à jour avec le code.') + uml())
    parts.append(livre(3, 'Référentiel académique : exemple des maquettes 2025-2026') + referentiel())
    parts.append(livre(4, 'Règles de gestion et moteur de calcul', 'Ce livre reprend la source de vérité des calculs (`docs/regles-de-gestion.md`), puis détaille les algorithmes.')
                 + decaler(nettoyer(lire('docs/regles-de-gestion.md')), 0, sans_titre=True) + '\n\n' + lire('docs/conception/parties/30-algorithmes.md'))
    parts.append(livre(5, 'Spécifications des écrans', 'Une fiche par écran : route, profils, fonctions, maquette, disposition, actions, règles, messages et critères d\'acceptation. Les composants communs sont décrits en tête.') + ecrans())
    parts.append(livre(6, 'Éditions') + chemins_images(lire('docs/conception/parties/50-editions.md'), 'docs/conception/parties'))
    dico = decaler(nettoyer(lire('docs/conception/generes/modele-donnees.md')), 0, sans_titre=True)
    parts.append(livre(7, 'Données', 'Contraintes d\'intégrité, puis dictionnaire détaillé des tables (colonnes, clés primaires et étrangères, relations), généré depuis le schéma Prisma.') + lire('docs/conception/parties/60-integrite.md') + '\n\n## Dictionnaire détaillé des données\n\n' + decaler(dico, 1))
    routes = decaler(nettoyer(lire('docs/conception/generes/api-routes.md')), 1, sans_titre=True)
    parts.append(livre(8, 'Interface de programmation (API)') + lire('docs/conception/parties/70-api.md') + '\n\n## Routes générées depuis le code\n\n' + routes)
    hab = decaler(nettoyer(lire('docs/conception/generes/habilitations.md')), 0, sans_titre=True)
    parts.append(livre(9, 'Habilitations et sécurité', 'Matrice générée depuis `docs/habilitations.yaml` ; les profils sont des propositions soumises à la FSEG (H7). Puis analyse des menaces et protection des données personnelles.') + hab + '\n\n' + lire('docs/conception/parties/85-securite.md'))
    parts.append(livre(10, 'Plan de tests et cahier de recette') + plan_tests())
    parts.append(livre(11, 'Reprise des données') + lire('docs/conception/parties/90-reprise.md'))
    parts.append(livre(12, 'Installation et exploitation') + lire('docs/conception/parties/95-exploitation.md') + '\n\n' + lire('docs/conception/parties/96-surveillance-pra.md'))
    parts.append(livre(13, 'Extensions de la version 1.1 : préinscription hors ligne et lecture automatique', 'Conception proposée, soumise à la décision de la FSEG (Q77, Q78) ; les écrans correspondants sont É-28 et É-29 (Livre 5), les règles RG-48 et RG-49 (Livre 4).') + lire('docs/conception/parties/82-hors-ligne-et-lecture.md'))
    parts.append(livre(14, 'Plan de développement et avancement') + decaler(lire('docs/plan-increments.md'), 0, sans_titre=True)
                 + '\n\n## État d\'avancement\n\n' + decaler(lire('docs/conception/etat-avancement.md'), 0, sans_titre=True))
    readme = lire('docs/README.md')
    gl = re.search(r'## Glossaire.*?(?=\n## )', readme, re.S).group(0)
    qo = re.search(r'## Questions ouvertes.*?(?=\n## )', readme, re.S).group(0)
    trac = decaler(nettoyer(lire('docs/conception/generes/tracabilite.md')), 0, sans_titre=True)
    parts.append(livre(15, 'Annexes') + '## Matrice de traçabilité\n\n' + decaler(trac, 1) + '\n\n' + gl + '\n\n' + qo + '\n\n' + decaler(lire('docs/conception/journal-des-modifications.md').split('```text')[0] + lire('docs/conception/journal-des-modifications.md').split('```', 2)[-1], 0).replace('# Journal des modifications de la conception', '## Journal des modifications de la conception'))
    md = '\n'.join(parts)
    md = re.sub(r'\n{3,}', '\n\n', md)
    open(sortie, 'w', encoding='utf-8').write(md)

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'dossier-complet.md')
