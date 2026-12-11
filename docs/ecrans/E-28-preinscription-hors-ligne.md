# É-28 Préinscription hors ligne (guichet mobile) et synchronisation

- **Routes** : `/guichet-mobile` (application web progressive installée sur un portable enrôlé) ; `/administration/portables` (enrôlement, ADM)
- **Profils** : GS (E : saisir hors ligne, synchroniser) ; ADM (E : enrôler et révoquer les portables) ; RF (L)
- **Fonctions** : F-72 (préinscrire hors ligne et synchroniser), F-52 (enrôlement des portables) ; puis F-63, F-64 au retour, comme au guichet
- **Règles** : RG-48 ; RG-33, RG-34, RG-36, RG-37 (contrôles refaits par le serveur)
- **Version** : 1.1 proposée (Q77) ; conception détaillée au Livre 13, partie A
- **Objectif** : préinscrire des candidats sur un site éloigné, sans réseau, puis téléverser les dossiers au retour sur le réseau local de la faculté.

## Disposition (portable)
1. **Bandeau d'état** permanent : « Hors ligne · 37 dossiers en attente d'envoi · paquet de campagne valable jusqu'au 18/12/2026 » (or si moins de 3 jours) ; ou « Réseau de la faculté détecté · Synchroniser ».
2. **Accueil** : nom du site saisi le matin (« Lycée de Sangmélima »), compteurs du jour, bouton « Nouveau dossier », liste des dossiers du portable (numéro de dépôt, nom, formation, heure, état : `Brouillon`, `Prêt à envoyer`, `Envoyé`, `En conflit`).
3. **Saisie d'un dossier** : le même formulaire que le guichet (É-23, V14) ; pièces photographiées avec la caméra du portable ou numérisées ; reçu bancaire ; contrôles locaux ; bouton « Enregistrer et imprimer le récépissé ».
4. **Récépissé provisoire** : numéro de dépôt « HL-03-0147 », nom, formation demandée, pièces reçues, reçu bancaire, date et lieu, code QR, et la **date du rendez-vous de retrait** de la fiche de préinscription (fixée par l'agent pour le site, par exemple 7 jours plus tard, au même lieu), avec la phrase : « Ce récépissé n'est pas une admission. Votre fiche de préinscription, avec votre matricule, vous sera remise au rendez-vous du 15/12/2026 à Lycée de Sangmélima, sur présentation de ce récépissé. »
5. **Synchronisation** (sur le réseau local) : barre de progression par dossier ; rapport : « 37 envoyés · 34 acceptés · 3 en conflit (2 doublons possibles, 1 reçu déjà utilisé) » ; bouton « Imprimer le rapport » ; les copies acceptées sont effacées du portable.
6. **Paquet de retour pour le rendez-vous** : une fois les dossiers du site traités à la faculté (contrôle et validation par GS dans É-23, matricule attribué), le serveur prépare le paquet de retour du site ; l'agent le télécharge sur son portable (ou l'imprime) avant de repartir :

- les **fiches de préinscription** des dossiers validés, avec matricule (un PDF par candidat et un PDF unique prêt à imprimer, triés par numéro de dépôt) ;
- la **liste de remise** du rendez-vous (numéro de dépôt, nom, matricule, formation, colonne « Signature du candidat », date de remise) ;
- la liste des **dossiers non validés** avec ce qu'il manque (pièce, conflit à régler) et la conduite à tenir, à expliquer au candidat ;
- le paquet est chiffré sur le portable comme les dossiers ; au rendez-vous, l'agent coche les fiches remises (écran « Remise des fiches », hors ligne possible) ; au retour suivant, les remises sont synchronisées et le paquet est effacé.

## Côté faculté : traiter les dossiers d'un site
Dans É-23, filtre « Origine : hors ligne · site · date du rendez-vous » ; bouton « Valider les dossiers sans conflit du site » (GS : validation groupée, chaque dossier contrôlé et journalisé, matricule attribué un par un selon RG-34) ; puis « Préparer le paquet de retour » (génération des fiches et de la liste de remise, `POST /hors-ligne/paquets-retour`). Un tableau de suivi montre, par site : dossiers reçus, validés, en conflit, fiches générées, fiches remises, rendez-vous.

## Écran d'administration des portables (ADM)
Tableau : nom du portable, agent(s) autorisé(s), date d'enrôlement, date de fin, dernière synchronisation, dossiers en attente déclarés ; actions « Enrôler », « Prolonger », « Révoquer » (motif ; le portable efface ses données à sa prochaine connexion).

## Règles
- Matricule jamais attribué hors ligne (RG-34) : seul le numéro de dépôt existe sur le site.
- Contrôles locaux : champs obligatoires, formats, âge, pièces, montant de la campagne, reçu déjà saisi **sur ce portable**, doublon possible selon l'index réduit (empreintes, sans nom en clair).
- Au retour, le serveur refait **tous** les contrôles du guichet ; un dossier en conflit est créé à l'état `SOUMIS` avec un signalement, jamais supprimé ; GS le traite dans É-23 (filtre « Origine : hors ligne », « En conflit »).
- Paquet de campagne valable 14 jours (paramètre `horsLigne.validiteJours`) ; après expiration, la saisie de nouveaux dossiers est bloquée, la synchronisation reste possible.
- Cinq codes faux de suite effacent la clé locale ; les dossiers restent chiffrés et ne sont lisibles qu'après reconnexion de l'agent sur le réseau local.

## Critères d'acceptation
1. Portable coupé du réseau : création de 10 dossiers avec pièces, récépissés imprimés, redémarrage du portable, dossiers toujours présents et lisibles après saisie du code.
2. Au retour : synchronisation, 10 dossiers `SOUMIS` dans É-23 avec l'origine « Hors ligne · HL-03 · Lycée de Sangmélima » ; aucun matricule attribué avant la validation.
3. Coupure du réseau au milieu de la synchronisation, puis reprise : aucun dossier en double.
4. Un reçu déjà utilisé à la faculté pendant l'absence du portable est signalé en conflit au retour.
5. Portable révoqué : à sa connexion, ses données sont effacées et l'événement est journalisé.
6. Le stockage du navigateur, ouvert avec les outils de développement, ne contient aucune donnée en clair.
7. Le récépissé porte la date et le lieu du rendez-vous ; après validation à la faculté, le paquet de retour contient exactement une fiche par dossier validé du site, la liste de remise et la liste des dossiers non validés avec leur motif.
8. Une fiche cochée « remise » sur le portable au rendez-vous est enregistrée comme remise (date, agent) au retour suivant ; le paquet est alors effacé du portable.
