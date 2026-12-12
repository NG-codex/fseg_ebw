// Impression PDF par Chromium sans interface (Playwright, dossier § 3.8) : un seul navigateur, lancé à la première
// impression et gardé ouvert, une page par document, fermée après usage. Lancé sans bac à sable (`--no-sandbox`),
// qu'AppArmor empêche sur Ubuntu 23.10 et suivants ; il n'ouvre que le HTML produit par l'API, sans réseau.
// Fichier volontairement mince (aucune règle métier) : il n'entre pas dans la mesure de couverture des services.
import { existsSync } from 'node:fs';
import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { chromium, type Browser } from 'playwright';
import { ErreurApi } from '../commun/erreurs.js';

export interface OptionsImpression {
  pied: string; // gabarit de pied de page de Chromium (_pied.html rempli)
  paysage: boolean;
}

// Chromium est-il installé (`pnpm exec playwright install chromium`) ? Les tests du PDF réel en dépendent.
export function chromiumDisponible(): boolean {
  try {
    return existsSync(chromium.executablePath());
  } catch {
    return false;
  }
}

// Page A4 à 96 points par pouce (210 × 297 mm).
const A4_PX = { largeur: 794, hauteur: 1123 };

@Injectable()
export class NavigateurPdf implements OnApplicationShutdown {
  private navigateur: Promise<Browser> | undefined;

  private ouvrir(): Promise<Browser> {
    this.navigateur ??= chromium
      .launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] })
      .then((b) => {
        b.on('disconnected', () => (this.navigateur = undefined));
        return b;
      })
      .catch((e: unknown) => {
        this.navigateur = undefined;
        throw new ErreurApi(500, 'ERREUR_INTERNE', {
          cle: 'erreurs.editions.navigateurIndisponible',
          details: String(e),
        });
      });
    return this.navigateur;
  }

  async imprimer(html: string, o: OptionsImpression): Promise<Buffer> {
    const navigateur = await this.ouvrir();
    const contexte = await navigateur.newContext({ javaScriptEnabled: false, offline: true });
    try {
      const page = await contexte.newPage();
      await page.setContent(html, { waitUntil: 'load' });
      return await page.pdf({
        format: 'A4',
        landscape: o.paysage,
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate: o.pied,
        margin: { top: '10mm', bottom: '22mm', left: '12mm', right: '12mm' },
      });
    } finally {
      await contexte.close();
    }
  }

  // Image PNG de la première page (aperçu d'É-21) : page A4 à l'écran, marges de l'impression, pied de page posé au
  // bas de la page (le pied de Chromium n'existe qu'à l'impression) avec « Page 1 sur 1 ».
  async capturer(html: string, o: OptionsImpression): Promise<Buffer> {
    const navigateur = await this.ouvrir();
    const largeur = o.paysage ? A4_PX.hauteur : A4_PX.largeur;
    const hauteur = o.paysage ? A4_PX.largeur : A4_PX.hauteur;
    const contexte = await navigateur.newContext({
      javaScriptEnabled: false,
      offline: true,
      viewport: { width: largeur, height: hauteur },
      deviceScaleFactor: 1.5,
    });
    try {
      const page = await contexte.newPage();
      await page.emulateMedia({ media: 'print' });
      const pied = o.pied.replace(/<span class="(pageNumber|totalPages)"><\/span>/g, '1');
      const cadre =
        '<style>body { padding: 10mm 12mm 22mm; min-height: 297mm; } ' +
        '.apercu-pied { position: fixed; left: 0; right: 0; bottom: 4mm; display: flex; }</style>' +
        `<div class="apercu-pied">${pied}</div>`;
      await page.setContent(html.replace('</body>', `${cadre}</body>`), { waitUntil: 'load' });
      return await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: largeur, height: hauteur } });
    } finally {
      await contexte.close();
    }
  }

  async onApplicationShutdown(): Promise<void> {
    const n = this.navigateur;
    this.navigateur = undefined;
    if (n) await (await n.catch(() => undefined))?.close();
  }
}
