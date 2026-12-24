## Analyse des menaces et des risques de sécurité

L'analyse porte sur ce qui compte le plus pour la faculté : l'exactitude des notes et des décisions, le secret de l'anonymat jusqu'à la levée, l'authenticité des documents signés et la protection des données personnelles des étudiants. Les menaces sont classées selon la méthode STRIDE (usurpation d'identité, altération, répudiation, divulgation, indisponibilité, élévation de privilèges) et cotées en probabilité (P) et impact (I), de 1 (faible) à 3 (fort). Le niveau est le produit P × I : 1 ou 2 faible, 3 ou 4 moyen, 6 ou 9 élevé. La cotation « résiduelle » tient compte des mesures prévues.

| N° | Catégorie | Menace | P | I | Niveau initial | Mesures prévues | Niveau résiduel |
| --- | --- | --- | --- | --- | --- | --- | --- |
| M-01 | Usurpation | Un agent utilise le compte d'un collègue (mot de passe prêté, poste resté ouvert) pour saisir ou valider des notes | 3 | 3 | 9 élevé | Comptes nominatifs ; expiration après 30 minutes d'inactivité ; poste et adresse IP dans le journal ; charte d'utilisation signée ; double authentification proposée pour RE, RF et ADM (Q75) | 2 × 3 = 6 élevé sans Q75 ; 3 moyen avec |
| M-02 | Usurpation | Vol de la session d'un utilisateur sur le réseau local | 1 | 3 | 3 moyen | HTTPS ; cookie HttpOnly, Secure, SameSite ; aucune exposition à Internet | 1 × 3 = 3 moyen |
| M-03 | Usurpation | Mot de passe deviné ou essayé en série | 2 | 3 | 6 élevé | 10 caractères minimum ; hachage Argon2 ; blocage temporaire après 5 échecs ; alerte au-delà de 20 échecs par heure (P6) | 1 × 3 = 3 moyen |
| M-04 | Altération | Modification d'une note après sa saisie, pour avantager un étudiant | 2 | 3 | 6 élevé | Notes en versions successives motivées ; double contrôle par pointage (É-12) ; validation par RE ; verrouillage à la publication ; matière acquise non modifiable | 1 × 3 = 3 moyen |
| M-05 | Altération | Modification directe en base par une personne qui y a accès (administrateur), sans passer par l'application | 2 | 3 | 6 élevé | Rôles PostgreSQL séparés ; journal en ajout seul **et chaîné** (C17, DA-20) avec ancrage quotidien hors de la base ; résultats recalculables à partir des notes ; empreinte des PV archivés | 1 × 3 = 3 moyen |
| M-06 | Altération | Document imprimé falsifié (PV, relevé, liste du jury) | 2 | 3 | 6 élevé | Référence unique et empreinte du document archivé imprimées en pied de page ; statut provisoire ou définitif imprimé en toutes lettres et affiché par la vérification (DA-82) ; vérification d'une référence depuis le centre des éditions (É-17) ; signatures et cachet | 1 × 3 = 3 moyen |
| M-07 | Altération | Reçu de paiement falsifié ou utilisé deux fois | 2 | 2 | 4 moyen | Unicité (banque, numéro de reçu) en base (C2, C3) ; annulation validée par RF ; rapprochement avec les relevés bancaires (procédure de la scolarité) | 1 × 2 = 2 faible |
| M-08 | Répudiation | Un utilisateur conteste avoir saisi, corrigé ou validé une donnée | 2 | 2 | 4 moyen | Journal nominatif dans la même transaction que l'opération, avec ancienne et nouvelle valeur et motif ; chaînage (DA-20) | 1 × 2 = 2 faible |
| M-09 | Divulgation | Fuite de la correspondance anonymat-étudiant avant la levée de l'anonymat | 2 | 3 | 6 élevé | Profils OSE et OSN incompatibles (DA-19) ; l'API de saisie des notes ne renvoie aucune identité ; listes de contrôle imprimées par RE seul et journalisées | 1 × 3 = 3 moyen |
| M-10 | Divulgation | Fuite de données personnelles par export Excel ou copie sur clé USB | 2 | 2 | 4 moyen | Exports nominatifs réservés (GS, RE, RF) et journalisés ; statistiques sans catégorie de moins de 5 étudiants ; base de recette anonymisée | 2 × 2 = 4 moyen (dépend aussi des règles internes de la faculté) |
| M-11 | Divulgation | Vol ou perte d'un disque de sauvegarde | 1 | 3 | 3 moyen | Sauvegardes chiffrées (P2) ; clé conservée séparément ; rotation de deux disques | 1 × 2 = 2 faible |
| M-12 | Indisponibilité | Panne du serveur ou coupure longue pendant une saisie de notes, une délibération ou une préinscription | 2 | 3 | 6 élevé | RAID 1, onduleur, restauration testée chaque trimestre, serveur de secours, procédures RB-01 et RB-06 ; aucune mise à jour en période sensible | 1 × 3 = 3 moyen |
| M-13 | Indisponibilité | Rançongiciel venu d'un poste de travail infecté | 2 | 3 | 6 élevé | Serveur sans partage de fichiers avec les postes ; imports analysés sans macro ; copie de sauvegarde hors ligne et hors du bâtiment ; restauration (RB-06) | 1 × 3 = 3 moyen |
| M-14 | Élévation de privilèges | Un utilisateur obtient un profil qui ne lui revient pas, ou un cumul interdit | 1 | 3 | 3 moyen | Attribution par ADM seul, validation de RE et SJ par RF ; incompatibilités refusées par l'application ; dérogations signalées à RF et journalisées | 1 × 3 = 3 moyen |
| M-15 | Élévation de privilèges | Appel direct à l'API pour contourner l'interface | 2 | 3 | 6 élevé | Droits vérifiés par le serveur sur chaque route (`@Droit`) ; tests d'habilitation générés pour chaque fonction et chaque profil (Livre 10) | 1 × 3 = 3 moyen |

**Risques résiduels élevés** : M-01 reste élevé tant que la double authentification n'est pas retenue pour les profils qui valident et publient (Q75). La faculté peut aussi le réduire par l'organisation (un agent par poste, verrouillage du poste à chaque absence).

**Plan de réponse à un incident de sécurité**

| Phase | Ce qui est fait | Qui |
| --- | --- | --- |
| 1. Détection | Alerte de supervision (P6), rupture du chaînage du journal, signalement d'un utilisateur ou d'un étudiant (requête) | ADM, RE |
| 2. Confinement | Blocage des comptes concernés ; si l'intégrité des notes est en cause, suspension des saisies et des publications de la session ; conservation des journaux | ADM sur instruction de RF |
| 3. Analyse | Lecture du journal (É-20) ; vérification du chaînage ; comparaison avec la dernière sauvegarde saine et les PV archivés | ADM, RE, équipe CENADI |
| 4. Rétablissement | Corrections par nouvelles versions motivées, ou restauration (RB-06) ; recalcul ; réédition des documents concernés | RE, ADM |
| 5. Retour d'expérience | Rapport d'incident au Doyen et au CENADI ; mesures complémentaires ; mise à jour de cette analyse | RF, CENADI |

## Protection des données personnelles

La loi n° 2024/017 du 23 décembre 2024 relative à la protection des données à caractère personnel au Cameroun, en vigueur depuis juin 2026, s'applique aux données des étudiants et des agents. Le tableau ci-dessous montre comment l'application permet à l'Université d'en respecter les principes. Il ne remplace pas l'analyse juridique, qui revient au service juridique de l'Université (articles précis, formalités auprès de l'autorité de protection des données, Q76).

| Principe | Ce que fait l'application |
| --- | --- |
| Finalité déterminée | Les données servent à la gestion de la scolarité, des examens et des diplômes. La fiche de préinscription porte une mention d'information paramétrable (pied de page du type `FICHE_PREINSCRIPTION`, É-21) |
| Minimisation | Seules les données utiles sont saisies (identité, contact, diplôme d'accès, pièces du dossier) ; les écrans de saisie des notes n'affichent aucune identité ; les statistiques regroupent les petites catégories |
| Exactitude | Toute correction d'identité passe par une demande motivée et validée (RG-35, É-24) ; historique conservé |
| Durée de conservation | Notes, PV et décisions : conservation permanente (archives de la faculté). Pièces de préinscription, journal d'audit, sauvegardes : durées à fixer par l'Université (Q76) ; l'application permet l'archivage puis la purge des pièces numérisées au terme de la durée fixée |
| Sécurité et confidentialité | Mesures du Livre 1 (§ 9) et analyse des menaces ci-dessus ; accès limité par profil ; journal chaîné |
| Droits des personnes | Accès : relevé de notes et fiche étudiant éditables à la demande ; rectification : É-24 ; chaque demande et sa suite sont journalisées |
| Absence de transfert | Données hébergées sur le réseau local de la faculté ; aucun service sur Internet, y compris pour la traduction (DA-18) |
| Responsabilités | Responsable du traitement : l'Université d'Ebolowa (FSEG) ; le CENADI conçoit et installe l'application. À formaliser dans le procès-verbal de mise en service |
