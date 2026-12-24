// É-11, É-13, É-14 : le chemin d'une note d'examen. L'opérateur la saisit par numéro d'anonymat, le responsable des
// examens demande la publication, le responsable de la faculté publie, et la note est dans les résultats.
// Les étapes d'avant (programmes, notes de TD, en-têtes, autres épreuves) et le calcul passent par l'API.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { Api, compteAyant, entrer, texte, verifierAccessibilite } from '../soutien/application.ts';

interface EpreuveASaisir {
  sessionId: string;
  epreuveId: string;
  codeMatiere: string;
  copies: number;
}
interface Resultats {
  matieres: { id: string; code: string; ue: { id: string }; formation: { id: string } }[];
  lignes: { matiereId: string; matricule: string; noteExamen: string | null; retenue: boolean }[];
}

test.describe.configure({ mode: 'serial' });
let epreuve: EpreuveASaisir;
let saisies: string[]; // notes tapées à l'écran, dans l'ordre des copies

// Entre 10 et 18 : pas de seconde frappe demandée (É-11) ; une valeur par copie, reconnaissable dans les résultats.
const noteDe = (i: number) => (10.25 + (i % 30) * 0.25).toFixed(2);

test.beforeAll(() => {
  test.setTimeout(300_000);
  const sortie = execFileSync('pnpm', ['--silent', '--filter', '@fseg/api', 'seed:e2e:session'], {
    cwd: fileURLToPath(new URL('../../', import.meta.url)),
    encoding: 'utf8',
  });
  const lignes = sortie.trim().split('\n');
  epreuve = JSON.parse(lignes.pop()!) as EpreuveASaisir;
  console.log(lignes.join('\n'));
});

test('l’opérateur saisit les notes par numéro d’anonymat et termine la saisie', async ({ page }) => {
  await entrer(page, compteAyant('F-23', 'E'));
  await page.goto(`/sessions/${epreuve.sessionId}/epreuves/${epreuve.epreuveId}/notes`);
  const champs = page.getByRole('textbox', { name: /^Note pour / });
  await expect(champs).toHaveCount(epreuve.copies);
  await expect(page.locator('main')).not.toContainText(/\d{2}EM\d{4}/); // anonymat : aucun matricule (invariant 3)
  await verifierAccessibilite(page);

  saisies = Array.from({ length: epreuve.copies }, (_, i) => noteDe(i));
  for (const [i, note] of saisies.entries()) {
    await champs.nth(i).fill(note.replace('.', ','));
    await champs.nth(i).press('Enter');
  }
  await page.getByRole('button', { name: texte('e11.actions.terminer') }).click();
  await expect(page.getByText(texte('e11.terminee'))).toBeVisible();

  await page.reload(); // relu depuis la base
  for (const [i, note] of saisies.entries())
    await expect(champs.nth(i)).toHaveValue(String(Number(note)).replace('.', ','));
});

test('la session est contrôlée, levée et calculée, puis publiée en deux temps', async ({ browser }) => {
  const examens = await Api.pour(compteAyant('F-25', 'V'));
  const pointage = await Api.pour('commission.e2e'); // second opérateur des en-têtes (seed/e2e.ts)
  await pointage.post(`/epreuves/${epreuve.epreuveId}/pointage-associations`, { reference: 'COMMISSION E2E' });
  await examens.post(`/epreuves/${epreuve.epreuveId}/pointage-notes`, { referenceFicheReport: 'FR-E2E' });
  await examens.post(`/sessions/${epreuve.sessionId}/controler`);
  await examens.post(`/sessions/${epreuve.sessionId}/lever-anonymat`, {
    motif: 'Levée du parcours de bout en bout',
    confirmation: 'LEVER',
  });
  await examens.post(`/sessions/${epreuve.sessionId}/calculer`);

  const motif = 'Résultats vérifiés par le parcours';
  await test.step('le responsable des examens demande la publication', async () => {
    const contexte = await browser.newContext();
    const page = await contexte.newPage();
    await entrer(page, compteAyant('F-40', 'E'));
    await page.goto(`/sessions/${epreuve.sessionId}`);
    await expect(page.getByRole('button', { name: texte('e13.actions.demanderPublication') })).toBeEnabled();
    await verifierAccessibilite(page);
    await page.getByRole('button', { name: texte('e13.actions.demanderPublication') }).click();
    const fenetre = page.getByRole('dialog');
    await fenetre.getByLabel(texte('commun.motif.libelle')).fill(motif);
    await fenetre.getByRole('button', { name: texte('e13.confirmations.demanderPublication.bouton') }).click();
    await expect(page.getByText(texte('e13.confirmations.demanderPublication.succes'))).toBeVisible();
    await contexte.close();
  });

  await test.step('le responsable de la faculté lit la demande et publie', async () => {
    const contexte = await browser.newContext();
    const page = await contexte.newPage();
    await entrer(page, compteAyant('F-40', 'V'));
    await page.goto('/sessions');
    await page.getByRole('button', { name: texte('e13.actions.publier'), exact: true }).click();
    const fenetre = page.getByRole('dialog');
    await expect(fenetre).toContainText(motif);
    const publier = fenetre.getByRole('button', { name: texte('e13.confirmations.publier.bouton') });
    await fenetre.getByLabel(texte('commun.motif.libelle')).fill('Publication du parcours de bout en bout');
    await expect(publier).toBeDisabled(); // le mot de confirmation manque encore
    const mot = texte('e13.confirmations.publier.mot');
    await fenetre.getByLabel(texte('commun.confirmation.saisirMot', { mot })).fill(mot);
    await publier.click();
    await expect(page.getByText(texte('e13.confirmations.publier.succes'))).toBeVisible();
    await expect(page.getByRole('listitem').getByText(texte('etatsSession.PUBLIEE')).first()).toBeVisible();
    await contexte.close();
  });
});

test('les notes saisies sont dans les résultats publiés', async ({ page }) => {
  const compte = compteAyant('F-27', 'E');
  const api = await Api.pour(compte);
  expect((await api.get<{ etat: string }>(`/sessions/${epreuve.sessionId}`)).etat).toBe('PUBLIEE');
  const resultats = await api.get<Resultats>(`/sessions/${epreuve.sessionId}/resultats`);
  const matieres = resultats.matieres.filter((m) => m.code === epreuve.codeMatiere); // une par formation concernée
  const lignes = resultats.lignes.filter((l) => matieres.some((m) => m.id === l.matiereId) && l.noteExamen !== null);
  const notes = (valeurs: (string | null)[]) => valeurs.map(Number).sort((a, b) => a - b);
  expect(notes(lignes.map((l) => l.noteExamen))).toEqual(notes(saisies));

  const ligne = lignes.find((l) => !l.retenue)!;
  const matiere = matieres.find((m) => m.id === ligne.matiereId)!;
  await entrer(page, compte);
  await page.goto(
    `/sessions/${epreuve.sessionId}/resultats?vue=matiere&formation=${matiere.formation.id}&ue=${matiere.ue.id}&matiere=${matiere.id}`,
  );
  const rangee = page.getByRole('row').filter({ hasText: ligne.matricule });
  await expect(rangee).toContainText(Number(ligne.noteExamen).toFixed(2).replace('.', ','));
  await verifierAccessibilite(page);
});
