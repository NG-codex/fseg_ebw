# Images du dossier de conception

Déposer ici les images produites au fil du projet (maquettes, modèles de documents, photos, captures). Elles sont insérées automatiquement dans le dossier de conception par `pnpm docs:dossier` (avec leur légende) ; on ne colle jamais une image à la main dans le fichier Word, qui est régénéré.

| Dossier | Contenu | Règle de nommage | Où l'image apparaît |
| --- | --- | --- | --- |
| `ecrans/` | Maquettes d'écrans : **code HTML exporté de Stitch** (fichier `.html`, rendu automatiquement en image à 1 440 px de large par `pnpm docs:dossier`), ou image PNG / JPG (capture, export depuis Figma) | Commencer par le code de l'écran : `E-11-saisie-notes.png`, `E-11-saisie-notes-anglais.png`, `E-21-en-tete.png` | Livre 5, dans la fiche de l'écran, juste après sa fiche d'identité, dans l'ordre alphabétique des noms ; la fin du nom devient la légende |
| `editions/` | Modèles de documents (PV, relevés, listes) photographiés ou exportés | Libre, par exemple `G1-pv-des-notes.png` | Là où une page Markdown la cite : `![PV des notes](../images/editions/G1-pv-des-notes.png)` |
| `divers/` | Toute autre image (photos du serveur, schémas fournis, captures de SYGETU anonymisées) | Libre | Là où une page Markdown la cite |

Règles :

- HTML exporté de Stitch, ou PNG / JPG de 2 400 pixels de large au plus ; pas de donnée personnelle réelle. Un export HTML doit être autonome (styles inclus) ; s'il charge des polices ou des feuilles de style en ligne, la capture est faite après leur chargement, ou avec les polices par défaut sans connexion.
- Une image citée dans un fichier Markdown doit exister : `pnpm docs:verifier` échoue sinon. Les écrans sans maquette sont signalés (avertissement, non bloquant).
- Remplacer une maquette = déposer le nouveau fichier sous le même nom, puis relancer `pnpm docs:dossier`.
- Les légendes viennent de `legendes.yaml` (clé : nom du fichier sans extension) ; à défaut, du nom du fichier.
- Les exports HTML d'origine de Stitch sont conservés dans `docs/maquettes/stitch/` (même nom que le PNG), avec le design system de l'outil (`design-system-stitch.md`) : c'est la référence de mise en page pour le développement du front. Les PNG de ce dossier en sont le rendu (1 440 px, page entière). Les images de fond chargées en ligne par Stitch ne sont pas reproduites par ce rendu hors connexion : pour un écran où elles comptent (connexion), déposer une capture de l'écran tel qu'affiché dans Stitch.
- Les diagrammes UML ne sont pas des images : ce sont des sources texte dans `docs/conception/uml/` (voir ci-dessous).

# Diagrammes UML (`docs/conception/uml/`)

Un fichier par diagramme ; ceux de l'analyse (cas d'utilisation, états, activités) sont dans `docs/analyse/uml/`. PlantUML (`.puml`) pour les cas d'utilisation, qui représente les acteurs en bonhomme, et Mermaid (`.mmd`) pour les classes, séquences, états et activités. Le numéro donne la famille et l'ordre dans le Livre 2 : `1x` cas d'utilisation, `2x` classes, `3x` séquences, `4x` états, `5x` activités, `6x` composants et déploiement. Les deux premières lignes donnent le titre et la légende (commentaires `%%` en Mermaid, `'` en PlantUML) :

```text
%% titre: Séquence — saisie d'un en-tête de copie
%% legende: Les non-autorisés et les matricules inconnus sont enregistrés (RG-39).
sequenceDiagram
  ...
```

Un diagramme se modifie dans le même commit que le code qu'il décrit (règle « Documentation vivante » du guide). Aperçu rapide : `npx mmdc -i fichier.mmd -o apercu.png` pour Mermaid ; `java -jar node_modules/node-plantuml/vendor/plantuml.jar -tpng fichier.puml` pour PlantUML.
