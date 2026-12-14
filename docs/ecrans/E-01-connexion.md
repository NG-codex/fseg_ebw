# É-01 Connexion

- **Route** : `/connexion` (publique) ; `/mot-de-passe` (changement obligatoire)
- **Profils** : tous
- **Fonctions** : F-52 (côté utilisateur)
- **Objectif** : authentifier un utilisateur nominatif et l'envoyer vers son tableau de bord.

## Disposition
Maquette retenue (É-01 / V01, image fournie par l'équipe de l'interface le 12/12/2026, qui remplace la maquette Stitch à fond de forêt) : fond gris très clair, vagues vertes bordées de filets or en haut à gauche et le long du bas, grilles de points et lauriers en filigrane. À gauche : « UNIVERSITÉ D'EBOLOWA » et « Faculté des Sciences Économiques et de Gestion (FSEG) » derrière un filet vert vertical ; le nom de l'application en grand (« Système de **Gestion** Académique **de la** **FSEG** »), un filet or et vert, la devise « Innover • Gérer • Réussir » ; en bas, « UNIVERSITÉ D'EBOLOWA | FSEG » sur la vague verte. À droite : les logos de la faculté et de l'université séparés par un filet or, puis une **carte de connexion** blanche aux coins arrondis, filet vert en haut : « Bienvenue », « Connectez-vous pour accéder à votre espace », identifiant et mot de passe dans des champs arrondis avec leur icône (libellés lus par les lecteurs d'écran), bouton afficher/masquer, lien « Mot de passe oublié ? » (affiche : « Adressez-vous à l'administrateur de l'application. »), bouton « Se connecter », mention « Accès sécurisé ». Sélecteur FR | EN en haut à droite. Les noms de l'université et de la faculté et le sigle sont lus depuis `Etablissement` en vigueur (route publique `GET /api/v1/etablissement/entete-public`), à défaut les textes de l'application ; les logos et le fond sont des fichiers de l'application, sans appel à Internet ; contraste du texte de la carte d'au moins 4,5 : 1. « Se souvenir de moi » et « Ou se connecter avec » de l'image ne sont pas repris : aucune fonction ne leur correspond.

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

## Réalisation de l'interface (en cours, 12/12/2026)
- Écrans `/connexion` (V01) et `/mot-de-passe` (V02) repris sur les contrats du serveur ; après connexion : changement de mot de passe obligatoire, sinon la page demandée avant la connexion (`?retour=`, adresse interne seulement), sinon le tableau de bord (É-02) ; le tableau de bord de pilotage (É-26) n'est pas dans la phase 1.
- Écran réalisé d'après la maquette V01 du 12/12/2026 : fond dessiné (SVG) à l'échelle de la maquette, fixé aux bords de la fenêtre quelles que soient ses proportions ; logos de la faculté et de l'université servis par l'application (`apps/web/src/assets/`). Voir le journal du 12/12/2026.
