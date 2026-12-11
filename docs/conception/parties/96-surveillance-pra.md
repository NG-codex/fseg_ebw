### P9. Journaux techniques et surveillance

**Journaux techniques** (distincts du journal d'audit métier) : l'API écrit une ligne JSON par requête et par événement technique (bibliothèque pino), collectée par journald sur le serveur.

| Champ | Contenu |
| --- | --- |
| `horodatage`, `niveau` | Date ISO, niveau (`info`, `warn`, `error`) |
| `correlation` | Identifiant de la requête, affiché à l'utilisateur en cas d'erreur interne |
| `utilisateur`, `profil` | Identifiants techniques, jamais le nom |
| `route`, `methode`, `statut`, `duree_ms` | Requête et réponse |
| `code` | Code d'erreur stable le cas échéant |

Chaque ligne porte aussi le corps de la requête (`requete.corps`) et, en cas d'erreur, son code, son champ et le détail des valeurs refusées (`erreur`) ; une erreur interne y joint sa pile (`erreur_technique`), retrouvée par la corrélation affichée à l'utilisateur. Le contenu suit le paramètre `LOG_PAYLOAD` (décision du 11/12/2026, DA-27) :

| Mode | Usage | Secrets (mots de passe, jetons, secret TOTP) | Notes, noms, matricules, identité |
| --- | --- | --- | --- |
| `masque` | Production et recette sur données réelles (valeur par défaut si `NODE_ENV=production`) | Masqués | Masqués (`[MASQUÉ]`) |
| `complet` | Développement et tests, données fictives (valeur par défaut hors production) | Masqués | En clair |

L'API refuse de démarrer avec `LOG_PAYLOAD=complet` en production. Ainsi, en production, aucune note, aucun nom, aucun matricule, aucun mot de passe n'est écrit dans les journaux techniques : un en-tête de copie (anonymat et matricule) et une note (anonymat et note) ne peuvent jamais y être rapprochés (invariant 3). La liste des champs masqués est unique (`apps/api/src/commun/journalisation.ts`) ; un test échoue si un champ d'identité ou de note du modèle de données n'y figure pas. En développement, les journaux s'affichent lisiblement dans le terminal (pino-pretty) et sont aussi écrits dans `logs/api.<n>.log` à la racine du dépôt (rotation quotidienne, 14 fichiers, ignorés par Git). Conservation en production : 90 jours (rotation journald), puis effacement.

**Point de santé** : `GET /api/v1/sante` répond sans authentification `{ statut, base, stockage, traduction, version }` ; il sert au redémarrage automatique des conteneurs et au tableau de bord de l'administrateur.

**Indicateurs et alertes** (complètent P6) :

| Indicateur | Mesure | Seuil d'alerte | Action |
| --- | --- | --- | --- |
| Disponibilité de l'API | Point de santé toutes les minutes | 3 échecs consécutifs | Redémarrage automatique du conteneur, puis alerte |
| Temps de réponse | 95e centile des requêtes de lecture | > 1 s sur 15 min | Analyser les requêtes lentes (journal PostgreSQL) |
| Erreurs internes | Proportion de réponses 5xx | > 1 % sur 15 min | Lire les journaux par identifiant de corrélation |
| Tâches différées | Tâches `ECHOUEE` ; tâches en attente depuis plus de 10 min | ≥ 1 | Lire l'erreur, relancer |
| Journal d'audit | Vérification nocturne du chaînage | Écart détecté | Procédure d'incident RB-05 (P8) |
| Certificat HTTPS | Date d'expiration | < 30 jours | Renouveler le certificat interne |
| PostgreSQL | Connexions, verrous en attente, taille de la base | Connexions > 80 % du maximum ; verrou > 30 s | Analyser la requête bloquante |
| Mémoire du serveur | Utilisation | > 90 % sur 15 min | Vérifier Chromium et les tâches en cours |

Les alertes s'affichent sur le tableau de bord de l'administrateur dès sa connexion et, si la faculté dispose d'une messagerie interne, partent aussi par courriel ; rien ne dépend d'un service sur Internet.

### P10. Performances

| Objectif | Valeur cible | Mesure |
| --- | --- | --- |
| Utilisateurs simultanés | 20 sessions actives, dont 4 opérateurs de saisie | Scénario de charge |
| Enregistrement d'une note ou d'un en-tête | < 300 ms au 95e centile | Scénario de charge |
| Ouverture d'un écran de liste | < 1 s au 95e centile | Scénario de charge |
| Calcul d'une session de niveau | < 20 s | Jeu de recette |
| Calcul et édition d'un PV de niveau | < 60 s (ENF-07) | Jeu de recette |
| Tableau de bord de pilotage | < 2 s (agrégats gardés 5 min en mémoire) | Mesure manuelle |

**Scénario de charge** (k6, avant chaque livraison) : 4 opérateurs qui enregistrent une note toutes les 3 secondes pendant 20 minutes, 10 utilisateurs qui consultent des listes, 2 éditions de PV lancées en parallèle, un calcul de session pendant la saisie d'une autre session.

**Réglages de départ de PostgreSQL** pour un serveur de 16 Go : `shared_buffers = 4GB`, `effective_cache_size = 10GB`, `work_mem = 32MB`, `maintenance_work_mem = 512MB`, `max_connections = 50` (l'API utilise un groupe de 15 connexions), journal des requêtes de plus de 500 ms. Les index sont ceux du dictionnaire des tables (Livre 7) ; tout ajout est justifié par une requête lente mesurée.

### P11. Reprise après sinistre

**Objectifs** : perte de données maximale admissible (RPO) et durée d'interruption maximale admissible (RTO), par scénario.

| Scénario | Protection | RPO | RTO | Procédure |
| --- | --- | --- | --- | --- |
| Panne d'un disque | Miroir des deux SSD | 0 | 0 (remplacement à chaud ou à l'arrêt suivant) | P7 |
| Panne du serveur | Sauvegarde nocturne et archivage continu des journaux de transactions sur disque externe | Quelques minutes (dernier journal archivé) | 4 heures sur le serveur de secours | P3, restauration à un instant donné |
| Erreur de manipulation grave (suppression en base hors application) | Archivage continu des journaux de transactions | Quelques minutes avant l'erreur | 4 heures | P3, restauration à l'instant précédant l'erreur sur une base séparée, puis report contrôlé |
| Logiciel de rançon ou compromission | Disques externes déconnectés après la copie ; copie hebdomadaire hors du bâtiment | 24 heures (disque externe) à 7 jours (copie hors site) | 1 jour ouvré après réinstallation propre | Plan de réponse à incident (Livre 9), P1 puis P3 |
| Incendie, vol, inondation du local | Copie hebdomadaire hors du bâtiment (rotation de deux disques) | 7 jours | 2 jours ouvrés (acquisition ou prêt d'un serveur) | P1 puis P3 |

**Pendant une session d'examens**, la sauvegarde manuelle avant chaque publication et la copie du disque externe le soir même ramènent le RPO à quelques heures pour les données les plus sensibles.

**Exercice annuel** : chaque année, hors période d'examens, l'administrateur restaure la sauvegarde complète sur le serveur de recette, vérifie le chaînage du journal d'audit, compare le nombre de notes et de documents avec la production et consigne la durée obtenue ; un RTO dépassé déclenche une révision de la procédure.
