# 5. Tests et barrières de qualité

## 5.1 Du critère d'acceptation au test

Chaque fiche se termine par un tableau « Identifiant, Critère, Niveau, Titre du test ». Pour chaque ligne :

1. choisir le niveau indiqué (unitaire, intégration, fonctionnel) ;
2. reprendre le titre exact : il cite l'écran et le numéro du critère, par exemple « É-11 critère 2 — borne » ;
3. écrire le test, le lancer, constater qu'il échoue pour la bonne raison ;
4. écrire le code, relancer, constater qu'il passe.

Exemple de test unitaire (Vitest et Testing Library) :

```tsx
it('É-11 critère 2 — borne (CA-E11-02)', async () => {
  rendreAvecServeurFictif(<PageNotesAnonymat />, { adresse: '/evaluations/notes?epreuve=ep-1' });
  const cellule = await screen.findByRole('textbox', { name: /note de la copie 0412/i });
  await userEvent.type(cellule, '21{Enter}');
  expect(await screen.findByText('La note doit être comprise entre 0 et 20.')).toBeVisible();
  expect(requetesEnvoyees('PUT', '/copies/')).toHaveLength(0);
});
```

Exemple de test fonctionnel (Playwright) :

```ts
test('É-01 critère 1 — connexion réussie @fumee @phase1', async ({ page }) => {
  await page.goto('/connexion');
  await page.getByLabel('Identifiant').fill(process.env.COMPTE_GS!);
  await page.getByLabel('Mot de passe').fill(process.env.MOT_DE_PASSE_GS!);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
});
```

Les identifiants de test viennent de variables d'environnement, jamais du code.

## 5.2 Barrières à lancer avant de pousser

```bash
pnpm format:verifier && pnpm lint && pnpm typecheck && pnpm deps:verifier && pnpm i18n:verifier
pnpm test:unitaire && pnpm test:integration
pnpm test:fonctionnel --grep @fumee
pnpm build
```

Ce sont les mêmes que celles de l'intégration continue (seuils dans `plan.md` § 9). Une barrière rouge sur le poste sera rouge dans la demande de fusion.

## 5.3 Test instable

Un test qui échoue sans changement de code est corrigé ou supprimé dans la journée ; il n'est jamais mis de côté pour faire passer une fusion.
