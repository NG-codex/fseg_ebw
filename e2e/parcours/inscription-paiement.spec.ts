// É-07, É-08 : l'agent de scolarité inscrit un ancien étudiant, enregistre ses reçus, et l'étudiant devient autorisé à
// composer. L'étudiant vient de apps/api/src/seed/e2e.ts.
import { expect, test, type Page } from '@playwright/test';
import { Api, compteAyant, entrer, menu, texte, verifierAccessibilite } from '../soutien/application.ts';

const MATRICULE = '24EM0900R';
const ANNEE = '2026-2027';

test('inscrire un ancien étudiant, encaisser ses reçus, puis le trouver parmi les autorisés', async ({ page }) => {
  await entrer(page, compteAyant('F-11', 'E'));

  await test.step('inscrire l’étudiant pour l’année', async () => {
    await menu(page)
      .getByRole('link', { name: texte('menu.inscriptions') })
      .click();
    await page.getByRole('textbox', { name: texte('e07.recherche.libelle') }).fill(MATRICULE);
    await page.getByRole('option', { name: new RegExp(MATRICULE) }).click();
    const fenetre = page.getByRole('dialog');
    await fenetre.getByRole('textbox', { name: texte('e07.inscription.formation') }).click();
    await page.getByRole('option').first().click();
    await verifierAccessibilite(page);
    await fenetre.getByRole('button', { name: texte('e07.inscription.bouton'), exact: true }).click();
    await expect(page.getByText(texte('e07.inscription.succes', { annee: ANNEE }))).toBeVisible();
    await expect(page).toHaveURL(/\/inscriptions\/[0-9a-f-]{36}/);
  });

  await test.step('enregistrer le reçu des droits puis celui des frais médicaux', async () => {
    await expect(page.getByText(texte('e07.situation.frais.NON_PAYES'), { exact: true })).toBeVisible();
    await enregistrerRecu(page, 'DROITS_UNIVERSITAIRES', 'E2E-DROITS-1');
    // Un numéro déjà enregistré est refusé, sans perdre la saisie.
    await remplirRecu(page, 'DROITS_UNIVERSITAIRES', 'E2E-DROITS-1');
    const fenetre = page.getByRole('dialog');
    await expect(fenetre.getByRole('alert')).toBeVisible();
    await expect(fenetre.getByLabel(texte('e07.recu.numero'))).toHaveValue('E2E-DROITS-1');
    await fenetre.getByLabel(texte('e07.recu.numero')).fill('E2E-DROITS-2');
    await fenetre.getByRole('button', { name: texte('commun.actions.enregistrer') }).click();
    await expect(page.getByText(texte('e07.recu.succes', { numero: 'E2E-DROITS-2' }))).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // Droits soldés : il ne reste que les frais médicaux ; ensuite le bouton disparaît.
    await enregistrerRecu(page, null, 'E2E-FRAIS-1');
    await expect(page.getByRole('button', { name: texte('e07.actions.enregistrerRecu') })).toHaveCount(0);
  });

  const chemin = new URL(page.url()).pathname;
  await test.step('les reçus sont conservés et l’étudiant est autorisé', async () => {
    await page.goto(chemin);
    for (const numero of ['E2E-DROITS-1', 'E2E-DROITS-2', 'E2E-FRAIS-1'])
      await expect(page.getByRole('row').filter({ hasText: numero })).toBeVisible();
    await expect(page.getByText(texte('e07.situation.oui'), { exact: true })).toHaveCount(2); // semestres 1 et 2
    await verifierAccessibilite(page);
  });

  await test.step('l’étape suivante le voit : liste des autorisés à composer', async () => {
    const api = await Api.pour(compteAyant('F-11', 'E'));
    const { elements } = await api.get<{ elements: { matricule: string; formationId: string; autorise: boolean }[] }>(
      '/autorisations?semestre=1',
    );
    const ligne = elements.find((e) => e.matricule === MATRICULE);
    expect(ligne?.autorise).toBe(true);
    await page.goto(`/inscriptions/autorisations?formation=${ligne!.formationId}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(texte('e08.titre'));
    await expect(page.getByRole('row').filter({ hasText: MATRICULE })).toBeVisible();
  });
});

async function remplirRecu(page: Page, nature: string | null, numero: string) {
  await page
    .getByRole('button', { name: texte('e07.actions.enregistrerRecu') })
    .first()
    .click();
  const fenetre = page.getByRole('dialog');
  if (nature)
    await fenetre
      .getByText(texte(`e07.recu.natures.${nature}`), { exact: true })
      .first()
      .click();
  const banque = fenetre.getByRole('textbox', { name: texte('e07.recu.banque') });
  if (!(await banque.inputValue())) {
    await banque.click();
    await page.getByRole('option', { name: texte('e07.recu.autreBanque') }).click();
    await fenetre.getByLabel(texte('e07.recu.nomBanque')).fill('Banque fictive');
  }
  await fenetre.getByLabel(texte('e07.recu.numero')).fill(numero);
  await fenetre.getByRole('button', { name: texte('commun.actions.enregistrer') }).click();
}

async function enregistrerRecu(page: Page, nature: string | null, numero: string) {
  await remplirRecu(page, nature, numero);
  await expect(page.getByText(texte('e07.recu.succes', { numero }))).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
