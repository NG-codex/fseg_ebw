# É-01 Connexion

- **Route** : `/connexion` (publique) ; `/mot-de-passe` (changement obligatoire)
- **Profils** : tous
- **Fonctions** : F-52 (côté utilisateur)
- **Objectif** : authentifier un utilisateur nominatif et l'envoyer vers son tableau de bord.

## Disposition
Maquette retenue (É-01 / V01) : écran partagé. À gauche, un panneau vert forêt (#1A4A2E, légèrement translucide sur une photographie de forêt) : logo de la FSEG (sur pastille blanche), « République du Cameroun · Université d'Ebolowa · Paix – Travail – Patrie », badge de l'année académique, nom de la faculté, phrase de présentation et trois rubriques (Scolarité et maquettes LMD ; Examens et anonymat ; Jurys et actes officiels), pied « Service des Examens · FSEG » et boîte postale. À droite, la photographie de forêt plein cadre et, centrée, une **carte de connexion translucide** (420 px, fond blanc à environ 15 % d'opacité avec flou d'arrière-plan, filet or #C9A227) : « Espace sécurisé », « Connexion à votre compte », identifiant, mot de passe avec bouton afficher/masquer, lien « Mot de passe oublié ? » (affiche : « Adressez-vous à l'administrateur de l'application. »), bouton « Se connecter ». Sélecteur FR | EN en haut à droite. Les textes, le logo et l'année sont lus depuis `Etablissement` en vigueur (route publique `GET /api/v1/etablissement/entete-public`) ; les images de fond sont des fichiers de l'application, sans appel à Internet ; contraste du texte de la carte d'au moins 4,5 : 1.

## Champs et validations
| Champ | Type | Règle |
| --- | --- | --- |
| Identifiant | texte | obligatoire |
| Mot de passe | mot de passe, avec bouton afficher/masquer | obligatoire |

Changement de mot de passe (première connexion ou réinitialisation) : nouveau mot de passe (≥ 10 caractères, au moins une lettre et un chiffre), confirmation identique.

**Double authentification (Q75, si activée)** : pour un compte qui détient un profil listé dans le paramètre d'installation `DOUBLE_AUTHENTIFICATION_PROFILS` (proposé : RE,RF,ADM ; vide = désactivée), un second écran demande le code à 6 chiffres de l'application d'authentification (TOTP, sans Internet) ; à la première connexion, un QR code permet d'enrôler le téléphone. Trois codes faux comptent comme un échec de connexion.

## Actions
| Action | Effet |
| --- | --- |
| Se connecter | `POST /api/v1/auth/connexion` ; succès → cookie de session HttpOnly, SameSite=Strict ; redirection vers `/` (É-02) ou `/mot-de-passe` si `doitChangerMotDePasse` |
| Changer le mot de passe | `POST /api/v1/auth/mot-de-passe` ; succès → É-02 |

## États et conditions
- 5 échecs consécutifs → compte bloqué 15 minutes (`bloqueJusqua`) ; compteur remis à 0 au succès.
- Compte inactif → refus.
- Session expirée après 30 minutes d'inactivité → retour à `/connexion` avec message.

## Messages
- « Identifiant ou mot de passe incorrect. » (ne jamais préciser lequel)
- « Compte temporairement bloqué après plusieurs essais. Réessayez après hh:mm. »
- « Ce compte est désactivé. Contactez l'administrateur. »
- « Votre session a expiré. Reconnectez-vous. »

## Critères d'acceptation
1. Identifiants valides → tableau de bord ; journal `CONNEXION_REUSSIE`.
2. Mauvais mot de passe → message générique ; journal `CONNEXION_ECHOUEE`.
3. 5e échec → blocage 15 min, même avec le bon mot de passe pendant ce délai.
4. Première connexion → changement de mot de passe imposé avant tout autre écran.
5. Mot de passe stocké en argon2id ; jamais renvoyé ni journalisé.
6. L'écran de connexion propose FR | EN avant authentification ; après connexion, l'interface s'affiche dans la langue enregistrée pour le compte.
