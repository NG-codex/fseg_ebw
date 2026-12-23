-- Invariant 1 (contrôle C10) : une requête d'étudiant et une notification ne sont jamais supprimées physiquement.
-- Une requête se clôt par un traitement motivé ; une notification est marquée lue (notification_lecture), jamais effacée.
REVOKE DELETE, TRUNCATE ON "requete", "notification", "notification_lecture" FROM fseg_app;
