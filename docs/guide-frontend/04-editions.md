# 4. Réaliser les éditions

Les documents imprimés (procès-verbal des notes par matière, listes) sont produits par le serveur. Le travail du frontend est :

1. la fenêtre de paramètres et les boutons d'impression des écrans (fiches `editions/G1-pv-notes-matiere.md` § 3 et `editions/listes-phase1.md` § 4) ;
2. le suivi de la tâche d'édition et le téléchargement (composant `BoutonEdition`) ;
3. les PDF d'exemple du serveur fictif, fidèles aux maquettes ;
4. les tests « Document » qui lisent le texte du PDF.

## 4.1 Lire un PDF dans un test

Utilitaire T631 : télécharger le fichier dans le test Playwright, en extraire le texte avec `pdf-parse`, puis vérifier la présence et l'ordre des libellés. Exemple pour le critère CA-G1-04 : les en-têtes de colonnes « N° », « Matricule », « Noms et prénoms », « Ano », « EE /20 », « TD /20 », « Moy /20 », « Crédit », « Déc », « Cote », « Mention » apparaissent dans cet ordre.

## 4.2 Fidélité

Les maquettes du procès-verbal sont dans `maquettes/G1-…png` (définitif, provisoire, et deux agrandissements). Points qui reviennent souvent en revue : aucune zone de signature ni de date de signature ; un procès-verbal par matière, chacun sur une nouvelle page avec sa propre pagination ; filigrane « PROVISOIRE » tant que la session n'est pas délibérée ; étudiants en dette dans une section séparée, hors statistiques.

## 4.3 Questions à porter

Les questions QE-01 à QE-08 et QL-01 à QL-04 sont à transmettre à l'équipe serveur et à la Faculté (tâches T633 et T656). Les réponses sont consignées dans les fiches.
