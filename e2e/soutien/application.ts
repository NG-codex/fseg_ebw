// Outils communs des parcours : comptes du jeu fictif, textes du catalogue, connexion à l'écran, appels à l'API pour
// les étapes préparatoires, accessibilité.
import { readFileSync } from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, request, type APIRequestContext, type Page } from '@playwright/test';
import YAML from 'yaml';

const RACINE = new URL('../../', import.meta.url);
const lire = (chemin: string) => readFileSync(new URL(chemin, RACINE), 'utf8');

export type Droit = 'E' | 'V' | 'L';
export const habilitations = YAML.parse(lire('docs/habilitations.yaml')) as {
  profils: string[];
  fonctions: Record<string, { droits?: Record<string, Droit> }>;
  menu_lecture: Record<string, string[]>;
};

/** Compte du jeu fictif d'un profil (apps/api/src/seed/semer.ts). */
export const compteDuProfil = (profil: string) => `${profil.toLowerCase()}.dev`;

/** Compte du premier profil qui a ce droit : aucun code de profil n'est écrit dans un parcours (invariant 11). */
export function compteAyant(fonction: string, droit: Droit): string {
  const profil = habilitations.profils.find((p) => habilitations.fonctions[fonction]?.droits?.[p] === droit);
  if (!profil) throw new Error(`Aucun profil n'a le droit ${droit} sur ${fonction}.`);
  return compteDuProfil(profil);
}

const MOT_DE_PASSE = process.env.SEED_MOT_DE_PASSE ?? '';

const fr = JSON.parse(lire('packages/contrats/src/i18n/fr.json')) as object;

/** Texte français du catalogue : un parcours cherche ce que l'utilisateur lit, sans recopier les libellés. */
export function texte(cle: string, valeurs: Record<string, string | number> = {}): string {
  const trouve = cle.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], fr);
  if (typeof trouve !== 'string') throw new Error(`Texte absent du catalogue français : ${cle}`);
  return trouve.replace(/\{\{(\w+)\}\}/g, (_, nom: string) => String(valeurs[nom] ?? ''));
}

export async function seConnecter(page: Page, compte: string, motDePasse = MOT_DE_PASSE): Promise<void> {
  await page.goto('/connexion');
  await page.getByLabel(texte('e01.identifiant'), { exact: true }).fill(compte);
  await page.getByLabel(texte('e01.motDePasse'), { exact: true }).fill(motDePasse);
  await page.getByRole('button', { name: texte('e01.seConnecter') }).click();
}

export const menu = (page: Page) => page.getByRole('navigation', { name: texte('gabarit.navigationPrincipale') });

/** Connexion, puis attente de l'accueil : un clic plus tôt serait annulé par l'arrivée sur l'accueil. */
export async function entrer(page: Page, compte: string): Promise<void> {
  await seConnecter(page, compte);
  await expect(menu(page)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');
}

/** Appels à l'API avec un compte, pour les étapes qui précèdent ou suivent l'action testée. */
export class Api {
  private constructor(private readonly contexte: APIRequestContext) {}

  static async pour(compte: string): Promise<Api> {
    const contexte = await request.newContext({ baseURL: `http://127.0.0.1:${process.env.PORT ?? '3100'}` });
    const api = new Api(contexte);
    await api.post('/auth/connexion', { identifiant: compte, motDePasse: MOT_DE_PASSE });
    return api;
  }

  async get<T>(chemin: string): Promise<T> {
    return this.lire<T>(await this.contexte.get(`/api/v1${chemin}`), chemin);
  }

  async post<T>(chemin: string, corps: object = {}): Promise<T> {
    return this.lire<T>(await this.contexte.post(`/api/v1${chemin}`, { data: corps }), chemin);
  }

  private async lire<T>(r: Awaited<ReturnType<APIRequestContext['get']>>, chemin: string): Promise<T> {
    const corps = await r.text();
    if (!r.ok()) throw new Error(`${chemin} : ${r.status()} ${corps}`);
    return (corps ? JSON.parse(corps) : null) as T;
  }
}

/** Aucune erreur d'accessibilité grave (dossier § 12.2) sur l'écran affiché. */
export async function verifierAccessibilite(page: Page): Promise<void> {
  // Un contraste mesuré pendant un fondu serait faux : on attend la fin des transitions en cours.
  await page.evaluate(async () => {
    const finies = document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity);
    await Promise.all(finies.map((a) => a.finished.catch(() => undefined)));
  });
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    // Critère 2.5.3 : des liens dont le nom résume la ligne affichée (É-02, menu du compte) sont signalés à tort ou
    // demandent de revoir les libellés ; à traiter à part, l'écart est noté au journal (DA-81).
    .disableRules(['label-content-name-mismatch'])
    .analyze();
  const graves = violations
    .filter((v) => v.impact === 'critical' || v.impact === 'serious')
    .map(
      (v) =>
        `${v.id} : ${v.help} (${v.nodes
          .map((n) => n.target.join(' '))
          .slice(0, 3)
          .join(' ; ')})`,
    );
  expect.soft(graves, `Accessibilité de ${new URL(page.url()).pathname}`).toEqual([]);
}
