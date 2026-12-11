## A. Préinscription hors ligne sur les sites éloignés

> **Suspendue (retour de la FSEG du 06/12/2026, Q30).** La préinscription se fait en ligne sur le site officiel de l'université ; la faculté reprend le fichier numérique de la fiche, téléchargé depuis le site et lu automatiquement (RG-33), puis recevra les préinscrits par l'API de l'université (partie C). Cette partie est conservée pour mémoire et ne sera reprise que si la FSEG la redemande.

### A.1 Le besoin et la réponse

L'application ne fonctionne que sur le réseau local de la faculté, sans Internet. Or des préinscriptions se font parfois sur des sites éloignés (antennes, lycées, salons d'orientation), sans accès à ce réseau. La réponse proposée est une **application web progressive** (PWA) limitée à la préinscription : le même écran de saisie de dossier, installé sur des ordinateurs portables de la faculté, qui fonctionne sans réseau, garde les dossiers chiffrés sur le portable, puis les **téléverse au retour sur le réseau local**, où ils sont contrôlés et validés comme les dossiers saisis au guichet (DA-22, RG-48).

**Réponse à la question posée** : oui, une PWA permet de le faire, à quatre conditions :

1. **Pas de matricule hors ligne.** Le matricule est attribué une seule fois, par le serveur, à la validation du dossier (RG-34). Sur le site éloigné, le candidat reçoit un **récépissé provisoire** avec un numéro de dépôt (« HL-03-0147 ») et un **rendez-vous de retrait** ; entre-temps, l'agent téléverse les dossiers, la faculté les valide, le serveur génère les fiches de préinscription avec matricule et les remet à l'agent (paquet de retour), qui les distribue au rendez-vous contre signature.
2. **Des contrôles en deux temps.** Sur le site, le portable contrôle ce qu'il peut seul (champs obligatoires, formats, pièces cochées, reçu déjà saisi sur ce portable, doublon parmi un index réduit). Au retour, le serveur refait **tous** les contrôles (doublons sur toute la base, unicité du reçu bancaire, campagne ouverte) ; un dossier en conflit est mis de côté pour la scolarité, jamais rejeté en silence.
3. **Des portables enrôlés et chiffrés.** Seuls des portables de la faculté, enregistrés par l'administrateur, peuvent travailler hors ligne ; les données sur le portable sont chiffrées et ne s'ouvrent qu'avec le code de l'agent ; un portable perdu est révoqué.
4. **Une durée hors ligne limitée.** Le paquet de campagne chargé sur le portable est valable 14 jours (paramètre) ; au-delà, il faut repasser par le réseau local.

### A.2 Déroulement

```mermaid
flowchart TB
  subgraph LAN1["À la faculté, sur le réseau local (avant le départ)"]
    direction LR
    a1["ADM enrôle le portable<br/>(nom, agent, date de fin)"] --> a2["L'agent installe la PWA<br/>depuis le serveur et se connecte"]
    a2 --> a3["Chargement du paquet de campagne :<br/>formations ouvertes, pièces, montants,<br/>index anti-doublon réduit, validité 14 jours"]
  end
  subgraph SITE["Sur le site éloigné (sans réseau)"]
    direction LR
    b1["Déverrouillage par le code de l'agent"] --> b2["Saisie des dossiers, pièces photographiées<br/>ou numérisées, reçu bancaire"]
    b2 --> b3["Contrôles locaux ;<br/>numéro de dépôt provisoire"]
    b3 --> b4["Récépissé provisoire<br/>avec date et lieu du rendez-vous"]
  end
  subgraph LAN2["Retour à la faculté, sur le réseau local"]
    direction LR
    c1["Synchronisation : envoi des dossiers<br/>(reprise possible si coupure)"] --> c2["Le serveur refait tous les contrôles"]
    c2 --> c3["Dossiers SOUMIS dans É-23 ;<br/>conflits à traiter par GS"]
    c3 --> c4["Validation habituelle :<br/>matricule attribué (RG-34)"]
    c4 --> c5["Paquet de retour : fiches avec matricule,<br/>liste de remise, dossiers non validés"]
  end
  subgraph RDV["Rendez-vous sur le site"]
    direction LR
    d1["Remise des fiches<br/>contre signature"] --> d2["Remises cochées sur le portable,<br/>synchronisées au retour suivant"]
  end
  a3 --> b1
  b4 --> c1
  c5 --> d1
```

### A.3 Conception technique

| Sujet | Choix |
| --- | --- |
| Périmètre | Préinscription seulement (création et complément de dossiers, pièces, reçu). Aucun autre module n'est disponible hors ligne : notes, paiements des inscrits et délibérations restent sur le réseau local |
| Technologie | Même application React, déclarée PWA (manifeste, *service worker* Workbox) ; la route `/guichet-mobile` est la seule mise en cache ; installation depuis le serveur de la faculté en HTTPS (certificat de l'autorité interne installé sur les portables, condition des *service workers*) |
| Stockage local | IndexedDB ; chaque dossier et chaque image chiffrés en AES-GCM (WebCrypto) avec une clé dérivée du code de l'agent (PBKDF2, 600 000 itérations) ; stockage persistant demandé (`navigator.storage.persist`) ; environ 2 Mo par dossier avec ses images, soit 1 Go pour 500 dossiers |
| Identification | Identifiant unique (UUID) créé sur le portable pour chaque dossier : il rend l'envoi **idempotent** (un dossier envoyé deux fois après une coupure n'est créé qu'une fois) ; numéro de dépôt lisible « HL-<n° du portable>-<séquence> » imprimé sur le récépissé |
| Déverrouillage | L'agent se connecte une première fois sur le réseau local ; le portable garde une empreinte de vérification de son code (jamais le mot de passe) ; hors ligne, 5 erreurs de code effacent la clé et rendent les données illisibles jusqu'au retour sur le réseau |
| Paquet de campagne | Formations ouvertes, pièces exigées, montants, listes de valeurs, format du numéro de dépôt ; **index anti-doublon réduit** : empreintes (nom normalisé + date de naissance) des étudiants et dossiers existants, sans aucun nom en clair ; empreintes des reçus bancaires déjà utilisés ; date de fin de validité |
| Synchronisation | Au retour sur le réseau, bouton « Synchroniser » (et proposition automatique) ; envoi dossier par dossier, avec les images, dans l'ordre de saisie ; le serveur répond pour chaque dossier : accepté (SOUMIS), en conflit (doublon possible, reçu déjà utilisé, campagne fermée), refusé (paquet expiré, portable révoqué) ; rapport affiché et imprimable |
| Après synchronisation | Une copie locale n'est effacée qu'après l'accusé de réception du serveur ; le journal du serveur enregistre l'agent, le portable, la date de saisie sur le site et la date de réception |
| Rendez-vous et paquet de retour | L'agent fixe pour le site la date et le lieu du rendez-vous de retrait, imprimés sur chaque récépissé ; à la faculté, GS valide les dossiers du site (validation groupée des dossiers sans conflit, matricule attribué un par un), puis le serveur génère le paquet de retour : fiches de préinscription avec matricule (PDF par candidat et PDF unique), liste de remise à faire signer, dossiers non validés avec leur motif ; l'agent le télécharge chiffré sur le portable ou l'imprime ; au rendez-vous, il coche les fiches remises (hors ligne), synchronisées au retour suivant (`ficheRemiseLe`, `ficheRemiseParId`) |
| Portable perdu ou volé | ADM révoque le portable (É-20) : à sa prochaine connexion, il efface ses données ; sans le code de l'agent, les données chiffrées sont illisibles |
| Navigateurs | Chrome ou Edge récents sur des portables Windows ou Linux de la faculté ; pas de téléphone ni de tablette iOS (stockage moins fiable) |

**Solutions écartées** : une application de bureau installée (Electron) : plus lourde à mettre à jour ; un petit serveur local sur le portable : exposerait une base sur un appareil itinérant ; la saisie sur papier puis ressaisie : double travail et erreurs.

## B. Lecture automatique des documents (OCR et lecture d'écriture manuscrite)

> **Phase 3.** Rien de cette partie n'est implémenté dans le POC (phase 1) ni en phase 2 : les en-têtes de copies et les notes des fiches de report y sont saisis manuellement (décision du 08/12/2026).

> **La lecture automatique s'ajoute à ce qui existe ; elle ne remplace rien.** Les phases 1 et 2 sont livrées et fonctionnent entièrement sans elle. Les écrans de saisie manuelle (É-10, É-11, É-23), leurs contrôles, la double vérification par la commission (RG-31), les rôles et la séparation des saisies restent exactement les mêmes. La lecture n'est qu'un **mode supplémentaire** de ces écrans : un bouton « Lire des documents numérisés » à côté de la saisie habituelle, qui pré-remplit des valeurs que l'agent vérifie et confirme, puis qui passe par la même route d'enregistrement. Elle est désactivée par défaut, activée usage par usage par paramètre après le pilote, et sa panne ou sa désactivation ne change rien au travail : l'agent saisit à la main, comme dans les phases 1 et 2.

### B.1 Le besoin

Trois saisies sont longues et répétitives : le **dossier du candidat** (identité, diplôme, pièces) recopié depuis ses documents, souvent remis sous forme numérique ; les **en-têtes de copies** (numéro d'anonymat tamponné et matricule écrit à la main) ; les **fiches de report des notes** (numéro d'anonymat et note écrite à la main par l'enseignant). La lecture automatique propose les valeurs à partir du document numérisé ; **l'agent voit l'image à côté de chaque valeur, corrige si besoin et confirme** ; rien n'est enregistré sans sa confirmation (DA-23, RG-49).

- **OCR** (reconnaissance de caractères imprimés) : actes de naissance, relevés et diplômes du baccalauréat, cartes de candidat, numéros tamponnés.
- **Lecture d'écriture manuscrite** (souvent appelée HTR) : matricules et notes écrits à la main dans des cases.

### B.2 Principe : lire, montrer, faire confirmer

```mermaid
flowchart TB
  N["Numérisation<br/>scanner à chargeur, 300 ppp,<br/>ou PDF / photos du candidat"] --> L["Service de lecture local<br/>(sans Internet)"]
  L --> P["Valeurs proposées<br/>avec indice de confiance<br/>et zone de l'image"]
  P --> C{"Contrôles métier<br/>format, existence,<br/>bornes, unicité"}
  C --> E["Écran de vérification :<br/>image et valeur côte à côte,<br/>doutes surlignés en or"]
  E --> K["L'agent corrige ou confirme"]
  K --> S["Enregistrement normal<br/>(mêmes règles qu'à la main)<br/>+ lien vers l'image source"]
```

### B.3 Les trois usages

| Usage | Document | Ce qui est lu | Contrôles avant présentation | Profil, écran |
| --- | --- | --- | --- | --- |
| Dossier du candidat | Dossier numérique remis par le candidat (PDF, photos) ou pièces numérisées au guichet | Type de chaque pièce (acte de naissance, relevé du baccalauréat, diplôme, photo) pour cocher la liste des pièces ; noms, prénoms, date et lieu de naissance, sexe ; série, année, mention et centre du baccalauréat | Dates valides ; âge plausible ; série du baccalauréat dans la liste ; recherche des doublons sur les valeurs lues | GS, É-23 (saisie du dossier, panneau « Lire le dossier numérique ») et É-29 |
| En-têtes de copies | Lot d'en-têtes détachés, numérisés à la suite | Numéro d'anonymat (tamponné au composteur : OCR) ; matricule (écrit à la main par l'étudiant : lecture manuscrite **par liste fermée**, voir B.4) ; nom écrit par l'étudiant, s'il est lisible, comme second indice | Format du matricule (AAEMNNNNX, lettre de contrôle) ; inscrit à l'épreuve ; anonymat unique dans l'épreuve ; nom affiché pour contrôle visuel | OSE, É-10 en mode « lecture » (É-29) |
| Fiche de report des notes | Fiche **pré-imprimée par l'application** (G11) : numéros d'anonymat déjà imprimés dans l'ordre, une case par note, signée par l'enseignant | Note manuscrite de chaque ligne ; présence de la signature (montrée, non vérifiée) | Note entre 0 et 20 ; précision autorisée par le jeu de règles ; ligne vide = « à saisir », jamais 0 | OSN, É-11 en mode « lecture » (É-29) |

**La séparation des saisies est conservée (RG-39, DA-19)** : les images d'en-têtes, qui portent les noms, ne sont traitées et montrées que dans l'écran de l'opérateur des en-têtes ; les fiches de report, qui ne portent que des numéros d'anonymat, ne sont montrées qu'à l'opérateur des notes. Le **double contrôle par la commission** (pointage des listes, RG-31) reste obligatoire : la lecture remplace la première saisie, pas le contrôle.

### B.4 Documents lus : ce que la faculté peut changer, et ce qu'elle ne change pas

La lecture d'écriture manuscrite est fiable sur des chiffres écrits **dans des cases**, beaucoup moins sur une écriture libre. Les deux documents ne sont pas dans la même situation :

**1. Fiche de report des notes : pré-imprimée par l'application** (G11). C'est une simple feuille A4 imprimée sur l'imprimante du service, pas une copie d'examen : elle peut donc avoir la forme qui convient à la lecture. En-tête paramétré, code de la matière, session, un code QR qui identifie l'épreuve et la page, une rangée de cases par note (« _ _ , _ _ »), zone de signature de l'enseignant. Les numéros d'anonymat imprimés sont ceux de la **plage saisie dans É-10** (premier et dernier numéro des cahiers compostés), dans l'ordre ; un numéro de la plage sans copie est laissé vide par l'enseignant (copie absente ou annulée). Le code QR évite toute confusion d'épreuve ; les numéros imprimés évitent de lire l'anonymat.

**2. En-têtes de copies : lus tels qu'ils sont.** La faculté n'imprime pas ses copies (cahiers d'examen achetés) et le numéro d'anonymat est apposé au **composteur** pendant l'examen (Q14) : l'en-tête ne peut pas être redessiné avec des cases. La lecture s'adapte au document existant :

- **Numéro d'anonymat** : chiffres du composteur, réguliers et de même taille, lus par OCR avec une bonne fiabilité ; le numéro lu doit appartenir à la plage de l'épreuve et ne pas être déjà associé.
- **Matricule écrit librement** : il n'est pas lu « à l'aveugle » mais **par liste fermée**. Le lecteur ne cherche pas n'importe quelle suite de caractères : il compare l'écriture aux seuls matricules des étudiants autorisés à composer l'épreuve (quelques dizaines à quelques centaines), en retirant ceux déjà associés, et retient le plus probable. Le format du matricule (AAEMNNNNX) et sa lettre de contrôle éliminent les lectures impossibles. Le nom écrit sur l'en-tête, lu de la même façon parmi les noms des inscrits, sert de second indice : si matricule et nom désignent le même étudiant, la proposition est sûre.
- **Proposition douteuse** : si deux étudiants sont proches (écarts de confiance faibles, matricule et nom en désaccord), l'agent voit les **trois candidats les plus probables** avec leur nom et choisit d'un clic, ou saisit le matricule ; rien n'est retenu sans son choix.
- **Zones de lecture** : la faculté utilise un modèle de cahier d'examen ; l'OSE délimite une fois, sur un en-tête numérisé, les zones « tampon », « matricule » et « nom » (gabarit du modèle, paramètre `lecture.gabaritsEnTete`). Si le fournisseur change de modèle, un nouveau gabarit est délimité ; à défaut de gabarit, le tampon est repéré par sa couleur d'encre et les libellés imprimés du cahier (« Matricule », « Nom ») par OCR.
- **Attente réaliste** : plus de confirmations une à une que sur une fiche à cases ; le pilote (B.5) mesure le taux de matricules justes sans correction et le temps gagné par rapport à la saisie complète. Si le gain est insuffisant, la lecture des en-têtes reste désactivée et seule la fiche de report est lue.

### B.5 Conception technique

| Sujet | Choix |
| --- | --- |
| Service | Conteneur `lecture` sur le serveur, sans accès à Internet (comme la traduction, DA-18) : moteur OCR libre (Tesseract 5, langues française et anglaise) pour l'imprimé ; modèle de lecture manuscrite libre, exécuté localement, pour les chiffres et les lettres des matricules ; détection des cases et redressement des pages (OpenCV) ; pour les en-têtes, comparaison de l'écriture à la liste fermée des matricules et des noms des inscrits de l'épreuve ; lecture des codes QR |
| Matériel | Scanner à chargeur automatique, recto verso, 300 ppp, environ 40 pages par minute, qui enregistre en PDF ; le PDF est déposé dans l'écran (glisser-déposer). Processeur du serveur suffisant (environ 1 à 2 secondes par page) ; pas de carte graphique nécessaire |
| Confiance | Chaque valeur lue porte un indice de confiance ; au-dessous du seuil paramétré (proposé : 0,95 pour une note ou un matricule, 0,85 pour un champ d'identité), elle est surlignée en or et doit être confirmée une à une ; au-dessus, elle peut être confirmée par lot après un coup d'œil sur les vignettes |
| Traçabilité | Chaque valeur enregistrée garde son origine (`SAISIE`, `LECTURE_CONFIRMEE`, `LECTURE_CORRIGEE`), l'image et la zone lue, la valeur proposée et la valeur retenue, l'auteur de la confirmation ; le journal le montre |
| Images | Stockées dans l'espace protégé du serveur avec leur empreinte ; jamais servies à un profil qui n'a pas le droit de voir leur contenu ; durée de conservation selon Q76 |
| Mise en service | Pilote sur des documents réels de la FSEG (un lot d'en-têtes et de fiches de report d'une session passée, anonymisé) ; mesure du taux de valeurs justes sans correction ; activation par paramètre, usage par usage, seulement si la FSEG valide le résultat du pilote |
| Repli | En cas de panne du service de lecture, la saisie manuelle reste toujours disponible ; aucune saisie n'en dépend |

**Ce que la lecture automatique ne fait pas** : elle ne décide d'aucune note, n'enregistre rien seule, ne vérifie pas l'authenticité d'un document, ne lit pas les copies d'examen elles-mêmes, et n'envoie aucune image hors du serveur de la faculté.

### B.5 Fiche de préinscription de l'université (phase 3, avec la préinscription)

Le fichier téléchargé depuis le site de préinscription (exemplaire du 08/12/2026 : PDF de cinq pages généré par la plateforme, police intégrée, texte sélectionnable) se lit **sans OCR** :

1. **Couche texte** : extraction des mots avec leurs positions (par exemple `pdfjs-dist`), puis repérage des valeurs à droite de chaque libellé de la page 1 (« Nom », « Prénom(s) », « Date et lieu de naissance », « Niveau LMD »…). Le gabarit des libellés est un paramètre versionné ; un libellé introuvable laisse le champ vide et le signale.
2. **Code QR** (page 1, en haut à droite) : texte en clair, une ligne par champ (`Dossier :`, `Nom :`, `Ne(e) :`, `Sexe :`, `Etab :`, `Niveau :`, `Choix 1 :`, `Choix 2 :`, `Email :`, `Tel :`). Il sert de contrôle croisé avec la couche texte, et de source unique quand l'agent lit la fiche papier à la douchette (lecteur en mode clavier, aucun pilote).
3. **Contrôles** : `Etab` = FSEG ; numéro de dossier au format `UEB-\d{4}-\d{6}`, non déjà présent (`referenceExterne` unique) ; année académique de la fiche = année de la campagne ; doublon possible sur nom, prénoms et date de naissance (RG-36).
4. **Champs repris** : numéro de dossier, nom, prénoms, date et lieu de naissance, sexe, nationalité, téléphone, courriel, adresse, département, commune, région d'origine, niveau LMD et choix de filière, diplôme d'admission, série, moyenne, mention, année d'obtention, statut (CEMAC ou non), personne à contacter (tuteur). **Non repris** (minimisation des données) : profession des parents, statut matrimonial, sport, art, informations médicales, situation de handicap — sauf décision contraire de la faculté.
5. **Conservation** : le fichier entier est gardé comme pièce FICHE_PREINSCRIPTION du dossier, avec son empreinte SHA-256.

Les quitus des pages 4 et 5 ne prouvent pas un paiement ; celui de 3 000 FCFA (visite médicale) est générique et ne concerne pas le nouveau candidat, qui ne paie que les 11 000 FCFA : seul le reçu de la banque, vérifié par le service financier, l'atteste (RG-37, RG-37b, RG-52).

## C. Réception des préinscrits par l'API de l'université (phase ultérieure)

### C.1 Le besoin

Les candidats saisissent leur préinscription sur la plateforme en ligne de l'université ; la faculté ne reçoit rien et ressaisit tout à partir du dossier papier. En phase 3, le fichier numérique de la fiche, téléchargé depuis le site, et sa lecture réduisent cette ressaisie (RG-33, B). L'étape suivante supprime la double saisie : recevoir les données directement de la plateforme, par son interface de programmation (API), si l'université la met à disposition (Q84).

### C.2 Conception

- **Connecteur** : module `integration-universite` de l'API, seul à connaître le format de la plateforme ; il traduit chaque candidature en `DossierPreinscription` au statut IMPORTE, avec la référence de la candidature (`referenceExterne`, unique : une candidature reçue deux fois ne crée pas deux dossiers).
- **Mode** : interrogation périodique par le serveur de la faculté (tâche différée, toutes les heures pendant la campagne) ou à la demande d'un agent ; pas d'appel entrant vers le serveur de la faculté, qui reste sur le réseau local.
- **Réseau** : le serveur doit pouvoir joindre l'adresse de la plateforme ; sans connexion, rien ne change pour l'utilisateur (saisie et lecture de la fiche restent disponibles) et la tâche reprend plus tard.
- **Contrôle** : un dossier IMPORTE suit le même circuit qu'un dossier saisi (pièces vérifiées sur le dossier physique, doublons, validation, matricule). Les données reçues ne remplacent jamais une donnée déjà corrigée par un agent : un écart est signalé.
- **Sécurité** : identifiants d'accès à l'API conservés dans les secrets du serveur ; échanges en HTTPS ; journal de chaque réception (nombre de candidatures reçues, créées, en écart).

### C.3 Préparation avant l'accès

Le connecteur est développé en phase 3 sans attendre l'université :

- **contrat interne** : interface `SourceCandidatures` (`lister(depuis)`, `lire(reference)`), avec deux implémentations — `FicheNumerique` (lecture du fichier et du code QR, 82-B.5) et `ApiUniversite` ;
- **simulateur** : un service factice qui renvoie des candidatures au format observé sur la fiche (mêmes champs que le code QR et la page 1), pour écrire et tester la reprise, les doublons et les écarts ;
- **correspondance des champs** paramétrable (fichier versionné), pour s'adapter au format réel sans changer le code ;
- **activation** par paramètre (`integrationUniversite.actif`, adresse, identifiants dans les secrets), après un test sur l'environnement d'essai de l'université.

### C.4 À obtenir de l'université (Q84)

Existence de l'API, documentation, mode d'authentification, liste des champs (identité, diplôme, formation demandée, référence du paiement), filtres disponibles (par faculté, par date), environnement d'essai.
