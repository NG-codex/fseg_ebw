## Tâche

<!-- ID du plan d'incréments (ex. I1-12) et questions FSEG concernées (Qx, Hx).
     Titre de la demande au format « type(module): résumé » (ex. feat(evaluations): saisie par anonymat) :
     la fusion se fait en un seul commit qui prend ce titre ; l'intégration continue le contrôle. -->

## Ce qui change

## Documentation de conception (obligatoire)

- [ ] Entrée ajoutée dans `docs/conception/journal-des-modifications.md`
- [ ] Sections concernées de `docs/conception/dossier-de-conception.md` mises à jour (ou « aucune » justifié dans le journal)
- [ ] `pnpm docs:generer` lancé (parties générées à jour)
- [ ] `docs/conception/etat-avancement.md` mis à jour
- [ ] Fiches `docs/` concernées (règles, habilitations, écrans) alignées sur ce qui a été réalisé
- [ ] Hypothèse confirmée par la FSEG : statut passé de PROVISOIRE à CONFIRMÉE (règles, README, dossier § 14)

## Vérifications

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm docs:verifier`
- [ ] `bash scripts/ci/detecter-secrets.sh --index` : aucun secret dans les fichiers ajoutés
- [ ] Intégration continue verte (« Intégration continue verte ») et revue du second développeur
