# Notes de version

Chaque version livrée a sa note de version en français (dossier de conception § 12.1 et § 12.4), dans ce dossier : `docs/versions/vX.Y.Z.md`. Elle est écrite et fusionnée **avant** de poser l'étiquette ; l'intégration continue refuse de produire le paquet de livraison d'une étiquette sans sa note, ou dont le numéro diffère du champ `version` de `package.json`.

Numérotation sémantique : `1.0.0` première mise en service, `1.0.1` correction, `1.1.0` évolution.

## Livrer une version

1. Sur une branche : passer `version` de `package.json` au nouveau numéro, écrire `docs/versions/vX.Y.Z.md` (modèle ci-dessous), ajouter l'entrée du journal des modifications ; demande de fusion, intégration continue verte, revue.
2. Après la fusion, sur `main` à jour : `git tag -a vX.Y.Z -m "Version X.Y.Z"` puis `git push origin vX.Y.Z`.
3. L'intégration continue rejoue toute la chaîne (dont le bout en bout et l'analyse des images), puis publie la version avec `fseg-X.Y.Z.tar.gz` (images Docker, migrations, `deploiement/`, note, journal, `SHA256SUMS`) et son empreinte.
4. Installation en recette puis en production selon la procédure P4 (dossier, `parties/95-exploitation.md`).

## Modèle

```markdown
# Version X.Y.Z — JJ/MM/AAAA

## Nouveautés
- (fonction, écran ou édition, avec sa référence F-xx, É-xx, RG-xx)

## Corrections
- (anomalie corrigée et son effet visible)

## Migrations de base
- (migrations Prisma de la version ; « aucune » sinon. Toujours additives, § 12.4)

## Actions de l'administrateur
- (variables .env nouvelles, paramétrage à faire, sauvegarde préalable ; « aucune » sinon)
```
