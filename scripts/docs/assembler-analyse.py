#!/usr/bin/env python3
"""Assemble le cahier d'analyse (un seul Markdown) à partir des sources vivantes du dépôt.

Usage : python3 scripts/docs/assembler-analyse.py sortie.md

Sources : docs/analyse/cahier-analyse.md (fiche et historique), docs/analyse/chapitres/NN-*.md (un fichier par
chapitre, dans l'ordre), et ce que les chapitres incluent par un commentaire « <!-- inclure: … --> » :
  processus W-01, W-12      blocs « ### W-xx » de docs/analyse/parties/50-processus.md
  uc UC-01, UC-18           fiches « ### UC-xx » de docs/analyse/parties/40-cas-utilisation.md
  diagrammes-uc             diagrammes de cas d'utilisation de docs/analyse/uml/1*.puml
  diagramme 40, 41          diagrammes de docs/analyse/uml/ dont le nom commence par ces numéros
  regles                    docs/regles-de-gestion.md
  comprendre-calcul         section 0 de docs/regles-de-gestion.md (explication du calcul, sans formalisme)
  habilitations             matrice générée depuis docs/habilitations.yaml
  tracabilite               matrice de traçabilité générée
  synthese-exigences        décompte des exigences du chapitre 9 par module, priorité et phase
  ecrans                    liste des écrans de docs/ecrans/
Les titres inclus sont placés un niveau sous le dernier titre qui précède le commentaire. Les titres sont ensuite
numérotés (1., 1.1., 1.1.1.) comme dans une spécification d'exigences. Le Markdown produit n'est jamais modifié à
la main : on modifie les sources.
"""
import glob, os, re, sys

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
def lire(p): return open(os.path.join(RACINE, p), encoding='utf-8').read()
def commentaires_hors_inclusions(md): return re.sub(r'<!--(?!\s*inclure:).*?-->\n*', '', md, flags=re.S)

def niveau_min(md):
    n = [len(m.group(1)) for m in re.finditer(r'^(#{1,6}) ', md, re.M)]
    return min(n) if n else None

def placer(md, niveau):
    """Décale les titres de md pour que le plus haut soit au niveau demandé."""
    m = niveau_min(md)
    if m is None: return md
    d = niveau - m
    def r(x):
        n = len(x.group(1)) + d
        return ('#' * n + ' ' + x.group(2)) if n <= 4 else '**' + x.group(2) + '**'
    return re.sub(r'^(#{1,6}) (.*)$', r, md, flags=re.M)

def sans_titre1(md): return re.sub(r'^# .*\n', '', md, count=1, flags=re.M)

# ── Inclusions ───────────────────────────────────────────────────────────────
PROC = lire('docs/analyse/parties/50-processus.md')
UC = lire('docs/analyse/parties/40-cas-utilisation.md')

def bloc(source, code, prefixe):
    m = re.search(r'^### ' + re.escape(code) + r' .*?(?=^### ' + prefixe + r'-|^## |\Z)', source, re.S | re.M)
    if not m: raise SystemExit(f'Bloc introuvable : {code}')
    return m.group(0).strip()

def diagramme(fichier, n=None):
    nom = os.path.basename(fichier)
    txt = open(fichier, encoding='utf-8').read()
    com = "'" if nom.endswith('.puml') else '%%'
    titre = (re.search(r'^' + re.escape(com) + r' titre: (.*)$', txt, re.M) or [None, nom])[1]
    legende = (re.search(r'^' + re.escape(com) + r' legende: (.*)$', txt, re.M) or [None, ''])[1]
    code = '\n'.join(l for l in txt.split('\n') if not l.startswith(com)).strip()
    s = [f'# {titre}\n']
    if legende: s.append(legende + '\n')
    s.append('```' + ('plantuml' if nom.endswith('.puml') else 'mermaid') + '\n' + code + '\n```\n')
    return '\n'.join(s)

def fichiers_uml(prefixes):
    tous = sorted(glob.glob(os.path.join(RACINE, 'docs/analyse/uml/*.puml')) + glob.glob(os.path.join(RACINE, 'docs/analyse/uml/*.mmd')), key=os.path.basename)
    return [f for f in tous if os.path.basename(f).startswith(tuple(prefixes))]

def synthese_exigences(ch9):
    lignes, module = [], None
    compte = {}
    cles = ['n', 'M', 'S', 'C', 'P1', 'P2', 'P3', 'Ult', 'non']
    for l in ch9.split('\n'):
        m = re.match(r'^## Exigences fonctionnelles du module (M\d) — (.*)$', l)
        if m: module = (m.group(1), m.group(2)); compte[module] = {k: 0 for k in cles}; continue
        m = re.match(r'^\| (F-\d+\w*) \| ([^|]*) \|(.*)\|$', l)
        if m and module:
            cols = [c.strip() for c in l.strip('|').split('|')]
            c = compte[module]; c['n'] += 1
            prio, phase = cols[-2], cols[-1]
            if phase.startswith(('Désactiv', 'Suspendu')): c['non'] += 1
            for p in 'MSC':
                if prio.startswith(p): c[p] += 1
            if phase.startswith('1'): c['P1'] += 1
            elif phase.startswith('2'): c['P2'] += 1
            elif phase.startswith('3'): c['P3'] += 1
            elif phase.startswith('Ult'): c['Ult'] += 1
    s = ['| Module | Exigences | M | S | C | Ph. 1 | Ph. 2 | Ph. 3 | Ult. | Inactives |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |']
    tot = {k: 0 for k in cles}
    for (code, titre), c in compte.items():
        s.append(f"| {code} {titre} | {c['n']} | {c['M']} | {c['S']} | {c['C']} | {c['P1']} | {c['P2']} | {c['P3']} | {c['Ult']} | {c['non']} |")
        for k in tot: tot[k] += c[k]
    s.append(f"| **Total** | **{tot['n']}** | {tot['M']} | {tot['S']} | {tot['C']} | {tot['P1']} | {tot['P2']} | {tot['P3']} | {tot['Ult']} | {tot['non']} |")
    return ('## Synthèse quantitative des exigences fonctionnelles\n\n' + '\n'.join(s) + '\n\n'
            + "M, S, C : priorités (indispensable, souhaitable, complémentaire) ; Ph. 1 à 3 : phase de réalisation ; Ult. : évolution ultérieure ; Inactives : fonctions désactivées ou suspendues. Une fonction est comptée dans la phase où elle devient disponible ; une fonction livrée en deux temps (par exemple d'abord par fichier, puis au fil de l'eau) est comptée dans la première.\n")

def ecrans():
    s = ['| Écran | Intitulé | Profils | Fonctions |', '| --- | --- | --- | --- |']
    for f in sorted(glob.glob(os.path.join(RACINE, 'docs/ecrans/E-*.md'))):
        t = open(f, encoding='utf-8').read()
        titre = t.split('\n')[0].lstrip('# ').strip()
        code, _, intitule = titre.partition(' ')
        prof = (re.search(r'\*\*Profils\*\* : (.*)', t) or [None, ''])[1]
        fct = (re.search(r'\*\*Fonctions\*\* : (.*)', t) or [None, ''])[1]
        s.append(f'| {code} | {intitule} | {prof.replace("|", "/")} | {fct.replace("|", "/")} |')
    return '\n'.join(s)

def inclusion(directive, ch9):
    nom, _, args = directive.strip().partition(' ')
    codes = [a.strip() for a in args.split(',') if a.strip()]
    if nom == 'processus': return '\n\n'.join(bloc(PROC, c, 'W') for c in codes)
    if nom == 'uc': return '\n\n'.join(bloc(UC, c, 'UC') for c in codes)
    if nom == 'diagrammes-uc':
        return '\n\n'.join(re.sub(r'^# ', f'# Figure {k} — ', diagramme(f), count=1) for k, f in enumerate(fichiers_uml(['1']), 1))
    if nom == 'diagramme': return '\n\n'.join(diagramme(f) for f in fichiers_uml(codes))
    if nom == 'regles': return sans_titre1(lire('docs/regles-de-gestion.md'))
    if nom == 'comprendre-calcul':
        r = lire('docs/regles-de-gestion.md')
        r = r[r.index('## 0. '):r.index('## 1. ')]
        return sans_titre1(r.replace('## 0. ', '# ', 1))
    if nom == 'habilitations':
        h = lire('docs/conception/generes/habilitations.md')
        return h[h.index('Légende des droits'):]
    if nom == 'tracabilite': return sans_titre1(commentaires_hors_inclusions(lire('docs/conception/generes/tracabilite.md')))
    if nom == 'synthese-exigences': return synthese_exigences(ch9)
    if nom == 'ecrans': return ecrans()
    raise SystemExit(f'Inclusion inconnue : {directive}')

def developper(md, ch9):
    out, niveau = [], 1
    for l in md.split('\n'):
        m = re.match(r'^(#{1,6}) ', l)
        if m: niveau = len(m.group(1))
        i = re.match(r'^<!--\s*inclure:\s*(.*?)\s*-->\s*$', l)
        if i:
            out.append(placer(commentaires_hors_inclusions(inclusion(i.group(1), ch9)), min(niveau + 1, 4)))
        else:
            out.append(l)
    return '\n'.join(out)

# ── Numérotation des titres ──────────────────────────────────────────────────
def numeroter(md):
    out, cpt, dans_code = [], [0, 0, 0, 0], False
    for l in md.split('\n'):
        if l.startswith('```'): dans_code = not dans_code
        m = None if dans_code else re.match(r'^(#{1,4}) (.*)$', l)
        if not m: out.append(l); continue
        n, titre = len(m.group(1)), re.sub(r'^\d+(\.\d+)*\.? ', '', m.group(2))
        if n == 1 and titre == 'Annexes':
            out.append('# ANNEXES'); cpt = [99, 0, 0, 0]; continue
        if titre.startswith('Annexe'):
            out.append('#' * n + ' ' + titre); continue
        cpt[n - 1] += 1
        for k in range(n, 4): cpt[k] = 0
        if cpt[0] == 99 or n == 4:
            out.append('#' * n + ' ' + titre); continue
        num = '.'.join(str(c) for c in cpt[:n]) + '.'
        out.append('#' * n + ' ' + num + ' ' + (titre.upper() if n == 1 else titre))
    return '\n'.join(out)

def main(sortie):
    tete = commentaires_hors_inclusions(lire('docs/analyse/cahier-analyse.md'))
    tete = sans_titre1(tete).replace('## Fiche du document', '# Fiche du document', 1).replace('## Historique des révisions', '# Historique des révisions', 1)
    chapitres = sorted(glob.glob(os.path.join(RACINE, 'docs/analyse/chapitres/[0-9][0-9]-*.md')))
    ch9 = open(next(f for f in chapitres if 'exigences-fonctionnelles' in os.path.basename(f)), encoding='utf-8').read()
    def images(md, f):
        base = os.path.relpath(os.path.dirname(f), RACINE)
        return re.sub(r'!\[([^\]]*)\]\((?!/|https?:)([^)\s]+)\)', lambda m: f'![{m.group(1)}]({os.path.normpath(os.path.join(base, m.group(2)))})', md)
    corps = '\n\n'.join(developper(images(commentaires_hors_inclusions(open(f, encoding='utf-8').read()), f), ch9) for f in chapitres)
    md = tete + '\n\n' + numeroter(corps)
    md = re.sub(r'\n{3,}', '\n\n', md.replace('\\_', '_'))
    open(sortie, 'w', encoding='utf-8').write(md)

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'cahier-analyse-complet.md')
