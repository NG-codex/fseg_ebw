# É-01 Connexion

- **Route** : `/connexion` (publique) ; `/mot-de-passe` (changement obligatoire)
- **Profils** : tous
- **Fonctions** : F-52 (côté utilisateur)
- **Objectif** : authentifier un utilisateur nominatif et l'envoyer vers son tableau de bord.

## Disposition
Parcours « le fil de l'année » (proposition v3, `docs/maquettes/propositions/parcours-v3.html`, retenue le 14/12/2026 ; elle remplace la maquette V01 du 12/12/2026). Tout l'écran est vert forêt, en dégradé.

- **À gauche** : les logos de la faculté et de l'université sur pastilles blanches, le nom de la faculté et celui de l'université, lus depuis `Etablissement` en vigueur (route publique `GET /api/v1/etablissement/entete-public`), à défaut les textes de l'application. Au centre, « Année académique » et l'année en très grand (« 2026–2027 »), avec son fil : les mois de l'année, la part écoulée en or, un point « Aujourd'hui ». Aucune route publique ne sert l'année : le poste retient la dernière année ouverte qu'il a vue après une connexion (DA-53). Sur un poste qui n'en a vu aucune, « Gestion académique » s'affiche en grand à la place. En bas, le nom de l'application.
- **À droite** : des bandes verticales de motifs ndop (cercles, araignées, losanges or, zigzags, damiers, lisière or), dessinées par l'application. Au-dessus, le sélecteur FR | EN. Le formulaire est posé dans une **carte translucide** (blanc à 80 %, flou de l'arrière-plan, contraste du texte d'au moins 4,5 : 1). La carte contient : le titre « Connexion », une phrase d'aide, puis le message éventuel (erreur, session expirée, déconnexion). Viennent ensuite l'identifiant et le mot de passe (bouton afficher/masquer, avertissement « Majuscules activées »), le lien « Mot de passe oublié ? » (qui affiche : « Adressez-vous à l'administrateur de l'application. ») et le bouton « Se connecter ». Sous la carte : « Accès réservé au personnel de la faculté, depuis son réseau. »
- **Changement de mot de passe** (`/mot-de-passe`) : même cadre. La carte contient le titre, les deux champs et un fil de 4 segments qui se remplissent avec les critères respectés ; la liste des critères est lue par les lecteurs d'écran.

Logos, motifs et polices sont des fichiers de l'application, sans appel à Internet.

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
- 15/12/2026 : écran refait selon le parcours « le fil de l'année » (voir « Disposition » et DA-53). Compte bloqué : le bouton affiche l'heure de fin du blocage et se réactive seul. `?deconnecte=1` (venue du menu du compte) affiche « Vous êtes déconnecté » ; `?expiree=1` affiche « Session expirée ». La variante sombre de la carte, prévue par la proposition, n'est pas reprise. Voir le journal du 15/12/2026.
- Écrans `/connexion` (V01) et `/mot-de-passe` (V02) repris sur les contrats du serveur ; après connexion : changement de mot de passe obligatoire, sinon la page demandée avant la connexion (`?retour=`, adresse interne seulement), sinon le tableau de bord (É-02) ; le tableau de bord de pilotage (É-26) n'est pas dans la phase 1.
- Écran réalisé d'après la maquette V01 du 12/12/2026 : fond dessiné (SVG) à l'échelle de la maquette, fixé aux bords de la fenêtre quelles que soient ses proportions ; logos de la faculté et de l'université servis par l'application (`apps/web/src/assets/`). Voir le journal du 12/12/2026.
