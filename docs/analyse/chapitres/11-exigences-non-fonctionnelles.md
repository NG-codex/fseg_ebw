# Exigences non fonctionnelles

## Convention de codification

Chaque exigence non fonctionnelle porte un identifiant **ENF-xx** et appartient à une catégorie (C1 à C9). Elle est vérifiable : la colonne « Vérification » indique comment la recette la contrôle. Les mesures techniques qui la satisfont sont décrites dans le dossier de conception.

## NFR — Catégorie C1 Performance et efficience

| Réf. | Exigence | Vérification |
| --- | --- | --- |
| ENF-07 | Calcul et édition d'un PV de niveau en moins d'une minute pour les effectifs de la FSEG | Mesure du temps de calcul et d'édition d'un PV de niveau sur le jeu de recette |

## NFR — Catégorie C2 Disponibilité, fiabilité et continuité

| Réf. | Exigence | Vérification |
| --- | --- | --- |
| ENF-05 | Fonctionnement complet sur le réseau local, sans Internet (traduction automatique comprise) | Recette complète réseau Internet coupé |
| ENF-06 | Sauvegarde quotidienne automatique sur support externe et copie hebdomadaire hors du bâtiment ; restauration testée avant la mise en production, puis chaque trimestre | Restauration testée (CA-10), puis chaque trimestre |

## NFR — Catégorie C3 Sécurité et contrôle d'accès

| Réf. | Exigence | Vérification |
| --- | --- | --- |
| ENF-01 | Comptes nominatifs ; mots de passe chiffrés ; blocage après échecs répétés ; déconnexion automatique après inactivité | Tests de connexion : blocage après 5 échecs, déconnexion après inactivité |
| ENF-02 | Chaque fonction n'est accessible qu'aux profils autorisés, contrôlés par le serveur ; la correspondance anonymat-étudiant n'est jamais accessible à l'opérateur des notes | Tests d'habilitation par profil et par route (TH-xxx) ; test CA-06 |
| ENF-12 | Les cumuls de profils incompatibles sont refusés par l'application ; pour une même session, saisie des en-têtes, saisie des notes et contrôle sont tenus par trois personnes distinctes | Tests d'incompatibilité des profils (TI-xx) ; test CA-05 |

## NFR — Catégorie C4 Intégrité, traçabilité et authenticité

| Réf. | Exigence | Vérification |
| --- | --- | --- |
| ENF-03 | Journal non modifiable de toutes les opérations sensibles (F-54), dont chaque ligne est chaînée à la précédente : une modification faite hors de l'application, même directement dans la base, est détectée par la vérification quotidienne | Test CA-12 : rupture du chaînage détectée |
| ENF-04 | Aucune suppression physique de note, paiement ou décision ; correction par nouvelle version motivée ; matière acquise verrouillée ; notes verrouillées après publication | Tentative de suppression refusée ; historique des versions contrôlé |
| ENF-14 | Chaque document édité, PDF ou Excel, porte une référence unique et son statut, provisoire ou définitif, en toutes lettres ; pour un document définitif, c'est une référence qui permet de retrouver, dans l'application, le document archivé et son empreinte ; double authentification proposée pour les profils qui valident et publient (Q75) | Vérification d'un document par sa référence (É-17) |

## NFR — Catégorie C5 Confidentialité et protection des données personnelles

| Réf. | Exigence | Vérification |
| --- | --- | --- |
| ENF-13 | Accès limité aux profils habilités ; exports nominatifs réservés ; copies de test anonymisées ; respect des principes de la loi n° 2024/017 du 23 décembre 2024 sur la protection des données personnelles (finalité, minimisation, exactitude, conservation limitée, sécurité, droits d'accès et de rectification) ; durées de conservation et formalités à fixer par l'Université (Q76) | Revue des exports et des accès ; jeu de test anonymisé |

## NFR — Catégorie C6 Ergonomie, langue et internationalisation

| Réf. | Exigence | Vérification |
| --- | --- | --- |
| ENF-08 | Interface bilingue français / anglais au choix de chaque utilisateur, utilisable par du personnel non informaticien ; saisie rapide au clavier ; textes paramétrés saisis dans une langue et traduits automatiquement (évolution ultérieure ; saisie manuelle de l'anglais d'ici là) ; toutes les opérations sur un élément (créer, consulter, modifier, supprimer, désactiver) se font dans une fenêtre modale au-dessus de la liste, avec confirmation avant toute suppression ou désactivation ; seules les grilles de saisie en masse des notes et des en-têtes restent dans la page | Revue des écrans et documents dans les deux langues (CA-09) ; tests de saisie au clavier |
| ENF-08a | Menu allégé (23/12/2026) : chaque utilisateur ne voit dans le menu que les écrans de son travail ; un écran qu'il ne peut que consulter n'y figure que si son rôle en a l'usage (liste par rôle paramétrable dans `habilitations.yaml`, sans développement) ; l'écran reste accessible par la recherche rapide | Recette du menu de chaque profil du jeu d'essai |

## NFR — Catégorie C7 Compatibilité et portabilité

| Réf. | Exigence | Vérification |
| --- | --- | --- |
| ENF-09 | Application web, navigateur courant, sans installation sur les postes ; écran de 1366 × 768 au minimum | Recette sur les navigateurs et la résolution minimale |

## NFR — Catégorie C8 Maintenabilité et évolutivité

| Réf. | Exigence | Vérification |
| --- | --- | --- |
| ENF-11 | Code versionné et documenté ; règles de calcul et profils paramétrables sans modification du code ; dossier de conception tenu à jour avec le code | Modification d'une règle et d'un profil par paramétrage, sans livraison de code |

## NFR — Catégorie C9 Souveraineté et indépendance

| Réf. | Exigence | Vérification |
| --- | --- | --- |
| ENF-10 | Aucune fonction ne dépend d'un prestataire ; code source, base et documentation propriété de l'administration | Remise du code source, de la base et de la documentation ; installation par la CISI |
