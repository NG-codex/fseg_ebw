// É-01, É-02 : chaque rôle se connecte, voit le menu prévu par docs/habilitations.yaml (DA-79), et chaque entrée de
// son menu ouvre un écran utilisable.
import { expect, test } from '@playwright/test';
import { MENU, type MenuEntry } from '../../apps/web/src/layout/menu.ts';
import {
  compteDuProfil,
  entrer,
  habilitations,
  menu,
  seConnecter,
  texte,
  verifierAccessibilite,
} from '../soutien/application.ts';

// Menu attendu, lu dans habilitations.yaml sans passer par le code qui le calcule (serveur et interface).
function menuAttendu(profil: string): string[] {
  const attendue = (e: MenuEntry) => {
    const droits = e.fonctions.map((f) => habilitations.fonctions[f]?.droits?.[profil]).filter(Boolean);
    const travail = droits.some((d) => d !== 'L');
    return (
      e.fonctions.length === 0 || travail || (droits.length > 0 && habilitations.menu_lecture[profil]?.includes(e.key))
    );
  };
  return MENU.flatMap((e) => e.children ?? [e])
    .filter(attendue)
    .map((e) => texte(`menu.${e.key}`));
}

const analyses = new Set<string>(); // écran déjà analysé avec un autre rôle

for (const profil of habilitations.profils)
  test(`rôle ${profil} : connexion, menu et ouverture de chaque écran du menu`, async ({ page }) => {
    await entrer(page, compteDuProfil(profil));
    const liens = menu(page).getByRole('link');
    const attendus = menuAttendu(profil);
    await expect(liens).toHaveCount(attendus.length);
    const libelles = (await liens.locator('span:last-child').allInnerTexts()).map((l) => l.trim());
    expect([...libelles].sort()).toEqual([...attendus].sort());

    for (const libelle of attendus)
      await test.step(libelle, async () => {
        await liens.filter({ has: page.getByText(libelle, { exact: true }) }).click();
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.getByText(texte('commun.accesRefuse.titre'))).toHaveCount(0);
        await page.waitForLoadState('networkidle');
        await expect(page.getByRole('alert')).toHaveCount(0);
        const chemin = new URL(page.url()).pathname;
        if (analyses.has(chemin)) return;
        analyses.add(chemin);
        await verifierAccessibilite(page);
      });
  });

test('un mauvais mot de passe est refusé avec un message clair', async ({ page }) => {
  await seConnecter(page, compteDuProfil(habilitations.profils[0]!), 'mauvais-mot-2026');
  await expect(page.getByRole('alert')).toContainText(texte('e01.erreurs.identifiants'));
  await verifierAccessibilite(page);
});

test('la déconnexion ferme la session', async ({ page }) => {
  await entrer(page, compteDuProfil(habilitations.profils[0]!));
  await page.getByRole('button', { name: new RegExp(`^${texte('gabarit.menuCompte')}`) }).click();
  await page.getByRole('menuitem', { name: texte('gabarit.seDeconnecter') }).click();
  await expect(page).toHaveURL(/\/connexion/);
  await page.goto('/etudiants');
  await expect(page).toHaveURL(/\/connexion/);
});
