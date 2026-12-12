// Aperçu rendu de l'identité de l'établissement (É-21, I1-05 ; critères 1, 4, 7, 9 et 10) : le brouillon en cours
// (non enregistré) est appliqué, par le même moteur que les éditions, à une page d'exemple du type de document
// choisi : en-tête (_entete.html), titre, cartouche et tableau d'exemple, signataires du type, pied de page avec sa
// mention et ses éléments automatiques à leur position. Rendu en image PNG de la première page (aperçu à côté du
// formulaire) ou en PDF A4. Aucune écriture ; les logos sont lus dans le stockage comme pour une édition.
import { Inject, Injectable } from '@nestjs/common';
import type { ApercuRequete } from '@fseg/contrats';
import { contexteCourant } from '../commun/contexte.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { CONFIG, type Config } from '../config/config.js';
import { logoEnDataUri } from './editions.service.js';
import {
  formatDate,
  formatHeure,
  htmlDocument,
  htmlEntete,
  htmlPied,
  type DocumentListe,
  type DonneesEntete,
  type DonneesPied,
} from './gabarits.js';
import { NavigateurPdf } from './navigateur.js';

const LIGNES_EXEMPLE = 5;

export interface Rendu {
  contenu: Buffer;
  type: 'image/png' | 'application/pdf';
}

@Injectable()
export class ApercuService {
  constructor(
    private readonly navigateur: NavigateurPdf,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  // HTML de la page et pied de page du brouillon : séparés du rendu pour être vérifiés sans Chromium.
  async pages(r: ApercuRequete, langue: Langue): Promise<{ html: string; pied: string }> {
    const c = r.contenu;
    const t = (cle: string, p?: Record<string, unknown>) => traduire(cle, langue, p);
    const stockage = this.config.CHEMIN_STOCKAGE;
    const [centre, centreSecond, gauche, droit] = await Promise.all(
      [c.logoCentre, c.logoCentreSecond, c.logoGauche, c.logoDroit].map((f) => logoEnDataUri(stockage, f)),
    );
    const entete: DonneesEntete = {
      disposition: c.disposition,
      lignesFr: c.lignesEnteteFr,
      lignesEn: c.lignesEnteteEn,
      coordonnees: c.coordonneesEntete,
      logos: { centre, centreSecond, gauche, droit },
    };
    const maintenant = new Date();
    const libelleType = t(`editions.typesDocument.${r.typeDocument}`);
    const etiquette = (cle: string) => t('editions.cartouche.etiquette', { libelle: t(`editions.cartouche.${cle}`) });
    const exemple: DocumentListe = {
      titre: libelleType.toLocaleUpperCase(langue === 'EN' ? 'en-GB' : 'fr-FR'),
      libelleType,
      cartouche: [
        { libelle: etiquette('anneeAcademique'), valeur: t('editions.apercu.annee') },
        { libelle: etiquette('niveau'), valeur: t('editions.apercu.niveau') },
        { libelle: etiquette('specialite'), valeur: t('editions.apercu.specialite') },
        { libelle: etiquette('semestre'), valeur: '1' },
        { libelle: etiquette('session'), valeur: t('editions.cartouche.sessions.NORMALE') },
        { libelle: etiquette('matiere'), valeur: t('editions.apercu.matiere') },
      ],
      dateEdition: t('editions.editionDuHeure', { date: formatDate(maintenant), heure: formatHeure(maintenant) }),
      sections: [
        {
          feuille: t('editions.feuilles.liste'),
          nouvellePage: false,
          colonnes: [
            { libelle: t('editions.colonnes.numero'), type: 'nombre', largeur: '10mm' },
            { libelle: t('editions.colonnes.matricule'), largeur: '26mm' },
            { libelle: t('editions.colonnes.nomsPrenoms') },
            { libelle: t('editions.colonnes.note'), type: 'nombre', largeur: '22mm' },
          ],
          lignes: Array.from({ length: LIGNES_EXEMPLE }, (_, i) => [
            i + 1,
            `26EM000${i + 1}A`,
            t('editions.apercu.etudiant', { n: i + 1 }),
            new Intl.NumberFormat(langue === 'EN' ? 'en-GB' : 'fr-FR', { minimumFractionDigits: 2 }).format(
              10 + i * 1.75,
            ),
          ]),
          resume: [t('editions.effectif', { n: LIGNES_EXEMPLE })],
        },
      ],
      signatures: (c.signataires[r.typeDocument] ?? []).map((s) => ({
        qualite: langue === 'EN' ? s.qualiteEn : s.qualite,
        nom: s.nom,
      })),
    };
    const mention = c.mentionsPiedParType[r.typeDocument];
    const pied: DonneesPied = {
      lignesFr: c.lignesPiedFr,
      lignesEn: c.lignesPiedEn,
      mention: (langue === 'EN' ? mention?.en : mention?.fr) || null,
      libelleType,
      elements: c.elementsPied,
      dateEdition: formatDate(maintenant),
      reference: null,
      referenceCalcul: t('editions.apercu.referenceCalcul'),
      versionEntete: null, // brouillon : pas encore de numéro de version
      disposition: c.dispositionPied,
    };
    return {
      html: htmlDocument('liste.html', exemple, {
        entete: htmlEntete(entete, langue),
        provisoire: true,
        filigrane: t('editions.apercu.filigrane'),
        langue,
      }),
      pied: htmlPied(pied, langue),
    };
  }

  async rendre(r: ApercuRequete, format: 'png' | 'pdf'): Promise<Rendu> {
    const { html, pied } = await this.pages(r, contexteCourant()?.langue ?? 'FR');
    return format === 'pdf'
      ? { contenu: await this.navigateur.imprimer(html, { pied, paysage: false }), type: 'application/pdf' }
      : { contenu: await this.navigateur.capturer(html, { pied, paysage: false }), type: 'image/png' };
  }
}
