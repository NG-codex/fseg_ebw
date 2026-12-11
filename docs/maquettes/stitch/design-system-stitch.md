---
name: "FSEG Gestion Académique"
description: "Système de design institutionnel, sobre et dense pour l'administration universitaire de la FSEG au Cameroun."
---

## Overview

**FSEG Gestion Académique** est une interface web de bureau bilingue (français / anglais) conçue pour le personnel administratif de la Faculté des Sciences Économiques et de Gestion (FSEG) de l'Université d'Ebolowa au Cameroun. L'esthétique est sobre, institutionnelle et lisible par des non-informaticiens, sans illustrations décoratives ni dégradés.

La palette reprend directement celle du portail officiel de l'Université d'Ebolowa : vert forêt UEB (`#1A4A2E` et `#143B24`) pour l'identité institutionnelle, le panneau latéral et les boutons principaux, or UEB (`#C9A227`) pour les bordures d'accentuation fines, les indicateurs d'onglets et les icônes clés, fond gris très clair (`#F7F7F7`) avec cartes blanches (`#FFFFFF`) et texte anthracite (`#1A1A1A`).

## Colors

```yaml
colors:
  primary: "#1A4A2E"
  on-primary: "#FFFFFF"
  primary-hover: "#143B24"
  primary-container: "#E9F2EC"
  on-primary-container: "#1A4A2E"
  action: "#1A4A2E"
  on-action: "#FFFFFF"
  action-hover: "#143B24"
  surface: "#F7F7F7"
  on-surface: "#1A1A1A"
  surface-card: "#FFFFFF"
  on-surface-card: "#1A1A1A"
  surface-login: "#F7F7F7"
  surface-muted: "#EFEFEF"
  on-surface-muted: "#595959"
  ink-secondary: "#595959"
  nav-text: "#DCE8E0"
  nav-active-bg: "#25633E"
  on-nav-active: "#FFFFFF"
  gold-accent: "#C9A227"
  border-hairline: "#E0E2E0"
  border-subtle: "#EDEDEC"
  success: "#1A4A2E"
  success-bg: "#E9F2EC"
  on-success-bg: "#1A4A2E"
  success-border: "#7EA68C"
  warning-bg: "#FBF6E6"
  on-warning-bg: "#6E560B"
  warning-border: "#C9A227"
  info: "#1A4A2E"
  info-bg: "#E9F2EC"
  on-info-bg: "#1A4A2E"
  info-border: "#7EA68C"
  danger: "#A33A2B"
  on-danger: "#FFFFFF"
  danger-bg: "#FBECE9"
  on-danger-bg: "#7D281C"
```

## Typography

Toute l'interface utilise **Public Sans**, choisie pour sa lisibilité administrative, sa neutralité institutionnelle et la clarté de ses chiffres tabulaires dans les tableaux d'examens et de résultats.

```yaml
typography:
  display-lg:
    fontFamily: "Public Sans"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Public Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Public Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Public Sans"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Public Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Public Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Public Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Public Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Public Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

L'application cible une largeur de bureau de **1440 px** structurée par une barre latérale gauche fixe de **240 px**, un en-tête supérieur de **64 px**, et une zone de contenu principale fluide avec marges de **24 px** et gouttières de **16 px** à **24 px**. La grille suit un pas strict de **8 px** (avec demi-pas de **4 px** pour les micro-ajustements).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 24px
  page-margin: 24px
  login-card: 420px
```

## Elevation & Depth

Aucun dégradé ni ombre portée décorative. La hiérarchie des surfaces repose exclusivement sur le contraste tonal entre le fond de page (`#F7F7F2`) et les cartes blanches (`#FFFFFF`), complété par des bordures fines de `1px` (`#D8DBD4`). Les tableaux utilisent des lignes alternées et des lignes horizontales fines (`#E8EAE4`) sans bordures verticales lourdes.

## Shapes

Les conteneurs principaux, cartes, boutons, sélecteurs et champs adoptent un rayon uniforme de **8 px** pour un rendu rigoureux et homogène. Les badges de statut utilisent un rayon de **6 px** (ou pilule discrète selon le contexte) et les barres de progression un rayon complet.

```yaml
rounded:
  sm: 4px
  md: 6px
  DEFAULT: 8px
  lg: 8px
  full: 9999px
```

## Motion & Micro-interaction

Les transitions sont brèves et fonctionnelles : changement d'état au survol ou au focus en `100ms` (`ease-out`), sans animation décorative ni boucle.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
```

## Voice & Content Strategy

Tous les textes de l'interface sont rédigés en **français** dans un registre administratif clair, direct et respectueux.

- **Ton** : Formel, précis, factuel. Pas de formules marketing ni d'abréviations ambiguës.
- **Libellés d'action** : Verbes à l'infinitif ou nominaux courts (« Ouvrir », « Se déconnecter », « Calculer », « Consulter »).
- **Statuts** : Toujours écrits en toutes lettres dans un badge (« Publiée », « Saisie », « Ouverte »), jamais représentés uniquement par une pastille de couleur.
- **Actions sensibles** : Toujours en rouge avec un libellé textuel explicite (« Se déconnecter », « Annuler la session »).
- **Chiffres** : Alignement tabulaire (`tabular-nums`), pourcentages avec espace insécable avant `%` selon la typographie française (`100 %`, `62 %`, `0 %`).
- **Opérations sur un élément (modales)** : Toute opération sur un élément (créer, consulter le détail, modifier, supprimer, désactiver, valider, rejeter) s'ouvre dans une fenêtre modale centrée par-dessus la liste assombrie en fond, jamais dans un panneau latéral ni une nouvelle page ; la consultation affiche les valeurs en lecture avec « Modifier » pour basculer en formulaire ; les formulaires placent « Annuler » à gauche et le bouton principal vert à droite, avec erreurs sous chaque champ ; la suppression ou désactivation passe par une petite fenêtre de confirmation avec bouton rouge. Seules les grilles de saisie en masse (notes, en-têtes) restent dans la page.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
