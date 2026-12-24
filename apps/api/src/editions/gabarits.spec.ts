// Rendu HTML des éditions (I1-10) : en-tête et pied injectés depuis l'établissement, jamais écrits dans un gabarit
// (invariant 9) ; libellés des catalogues dans la langue du document (invariant 15) ; règles de mise en page.
import ExcelJS from 'exceljs';
import { classeurListe } from './excel.js';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Etablissement } from '../generated/prisma/client.js';
import { RACINE } from '../config/config.js';
import {
  enteteDepuisEtablissement,
  piedDepuisEtablissement,
  signatairesDepuisEtablissement,
} from './editions.service.js';
import {
  echapper,
  formatNombre,
  formatNote,
  htmlDocument,
  htmlEntete,
  htmlPied,
  remplir,
  taillePoliceEntete,
  type DocumentListe,
  type DonneesPied,
} from './gabarits.js';

const etablissement = (surcharge: Partial<Etablissement> = {}): Etablissement =>
  ({
    id: 'e1',
    numero: 3,
    version: 7,
    statut: 'VALIDEE',
    nomUniversiteFr: 'Université fictive',
    nomUniversiteEn: 'Fictitious University',
    nomFaculteFr: 'Faculté fictive',
    nomFaculteEn: 'Fictitious Faculty',
    sigleUniversite: 'UF',
    sigleFaculte: 'FF',
    langueSaisie: 'FR',
    lignesEnteteFr: ['RÉPUBLIQUE IMAGINAIRE', 'Devise – Fictive', 'UNIVERSITÉ FICTIVE', 'FACULTÉ FICTIVE'],
    lignesEnteteEn: ['IMAGINARY REPUBLIC', 'Fictitious – Motto', 'FICTITIOUS UNIVERSITY', 'FICTITIOUS FACULTY'],
    origineTraductions: {},
    disposition: 'TEXTE_LOGO_TEXTE',
    logoCentreChemin: 'universite.png',
    logoCentreSecondChemin: 'faculte.png',
    coordonneesEntete: 'BP 1 Ville fictive | Tél. 0',
    logoGaucheChemin: null,
    logoDroitChemin: null,
    adresse: null,
    contacts: null,
    signataires: {},
    lignesPiedFr: ['Pied français'],
    lignesPiedEn: ['English footer'],
    mentionsPiedParType: { LISTE_ETUDIANTS: { fr: 'Mention FR', en: 'Mention EN' } },
    elementsPied: {
      pagination: { actif: true, position: 'DROITE' },
      dateEdition: { actif: true, position: 'GAUCHE' },
      versionEntete: { actif: true, position: 'CENTRE' },
      empreinte: { actif: true, position: 'DROITE' },
    },
    dateEffet: new Date('2026-10-01'),
    enVigueur: true,
    soumiseLe: null,
    valideParId: null,
    valideLe: null,
    creeParId: 'u',
    creeLe: new Date(),
    ...surcharge,
  }) as Etablissement;

const document: DocumentListe = {
  titre: 'TITRE',
  libelleType: 'Liste',
  cartouche: [{ libelle: 'Niveau :', valeur: 'Licence 1' }],
  dateEdition: 'Édition du : 12/12/2026',
  sections: [
    {
      feuille: 'Liste',
      nouvellePage: false,
      colonnes: [
        { libelle: 'N°', type: 'nombre' },
        { libelle: 'Noms' },
        { libelle: 'Montant', type: 'montant' },
        { libelle: 'Date', type: 'date' },
      ],
      lignes: [[1, '<script>alert(1)</script>', 25000, new Date('2026-12-12T10:00:00Z')]],
      resume: ['Effectif : 1'],
    },
    { titre: 'SUITE', feuille: 'Suite', nouvellePage: true, colonnes: [{ libelle: 'N°' }], lignes: [], resume: [] },
  ],
};

let stockage = '';
beforeAll(() => {
  stockage = mkdtempSync(join(tmpdir(), 'fseg-gabarits-'));
  mkdirSync(join(stockage, 'etablissement'));
  writeFileSync(join(stockage, 'etablissement', 'universite.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
});
afterAll(() => rmSync(stockage, { recursive: true, force: true }));

describe('gabarits : aucun texte écrit en dur (invariants 9 et 15)', () => {
  it('les gabarits HTML ne contiennent que des balises, des styles et des variables', () => {
    for (const nom of readdirSync(join(RACINE, 'gabarits')).filter((n) => n.endsWith('.html'))) {
      const texte = readFileSync(join(RACINE, 'gabarits', nom), 'utf8')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<style>[\s\S]*?<\/style>/g, '')
        .replace(/\{\{\{?[^}]*\}?\}\}/g, '')
        .replace(/<[^>]+>/g, '')
        .trim();
      expect({ nom, texte }).toEqual({ nom, texte: '' });
    }
  });

  it('en-tête : lignes, coordonnées et logos de la version de l’établissement, colonne française à gauche', async () => {
    const html = htmlEntete(await enteteDepuisEtablissement(etablissement(), stockage), 'FR');
    expect(html).toContain('RÉPUBLIQUE IMAGINAIRE');
    expect(html).toContain('FICTITIOUS FACULTY');
    expect(html).toContain('BP 1 Ville fictive');
    expect(html.indexOf('RÉPUBLIQUE IMAGINAIRE')).toBeLessThan(html.indexOf('IMAGINARY REPUBLIC'));
    expect(html).toContain('src="data:image/png;base64,iVBORw=="');
    expect((html.match(/<img /g) ?? []).length).toBe(1); // second logo absent du stockage : un seul logo
    // Une autre version de l'en-tête change le document.
    const autre = htmlEntete(
      await enteteDepuisEtablissement(
        etablissement({ lignesEnteteFr: ['AUTRE LIGNE'], coordonneesEntete: null }),
        stockage,
      ),
      'FR',
    );
    expect(autre).toContain('AUTRE LIGNE');
    expect(autre).not.toContain('RÉPUBLIQUE IMAGINAIRE');
    expect(autre).not.toContain('entete-coordonnees');
  });

  it('en-tête : deux logos centraux empilés, université en haut ; disposition logo · texte · logo', async () => {
    writeFileSync(join(stockage, 'etablissement', 'faculte.png'), Buffer.from([1]));
    const deux = htmlEntete(await enteteDepuisEtablissement(etablissement(), stockage), 'FR');
    expect((deux.match(/<img /g) ?? []).length).toBe(2);
    expect(deux).not.toContain('filet-logos'); // plus de filet : les logos sont l'un au-dessus de l'autre
    expect(deux.indexOf('base64,iVBORw==')).toBeLessThan(deux.indexOf('base64,AQ==')); // université d'abord, donc en haut
    const lateraux = htmlEntete(
      await enteteDepuisEtablissement(
        etablissement({
          disposition: 'LOGO_TEXTE_LOGO',
          logoGaucheChemin: '../../etc/universite.png',
          logoDroitChemin: 'x.gif',
        }),
        stockage,
      ),
      'EN',
    );
    expect(lateraux).toContain('logo-texte-logo');
    expect((lateraux.match(/<img /g) ?? []).length).toBe(1); // chemin ramené au dossier ; GIF refusé
    expect(lateraux).toContain('alt="Logo"');
  });

  it('en-tête : 9 px jusqu’à 4 lignes (maquettes), la police diminue jusqu’à 7 px pour 8 lignes', () => {
    expect(taillePoliceEntete(4)).toBe(9);
    expect(taillePoliceEntete(6)).toBe(8);
    expect(taillePoliceEntete(8)).toBe(7);
    expect(taillePoliceEntete(12)).toBe(7);
  });

  it('pied : lignes, mention du type dans la langue, éléments automatiques et « Page x sur y » de Chromium', () => {
    const e = etablissement();
    const fr = htmlPied(
      piedDepuisEtablissement(e, {
        type: 'LISTE_ETUDIANTS',
        libelleType: 'Liste des étudiants',
        langue: 'FR',
        dateEdition: '12/12/2026',
        reference: 'FF-LST-2026-0001',
      }),
      'FR',
    );
    expect(fr).toContain('Pied français');
    expect(fr).toContain('English footer');
    expect(fr).toContain('Mention FR');
    expect(fr).toContain('Réf. FF-LST-2026-0001');
    expect(fr).toContain('En-tête v3');
    // Chaque élément dans sa colonne (position paramétrée) ; le type ouvre la colonne de gauche.
    // La mention du type ouvre la colonne du centre (maquettes des éditions).
    expect(fr).toContain('<span class="centre">Mention FR<span class="sep"> · </span>En-tête v3</span>');
    expect(fr).toMatch(/<span class="gauche">Liste des étudiants<span class="sep"> · <\/span>Réf\. FF-LST-2026-0001/);
    expect(fr).toMatch(/<span class="droite">Page /);
    expect(fr).toContain("@font-face { font-family: 'Public Sans'");
    expect(fr).toContain('Page <span class="pageNumber"></span> sur <span class="totalPages"></span>');
    const en = htmlPied(
      piedDepuisEtablissement(e, {
        type: 'LISTE_ETUDIANTS',
        libelleType: 'List of students',
        langue: 'EN',
        dateEdition: '12/12/2026',
        reference: null,
      }),
      'EN',
    );
    expect(en).toContain('Mention EN');
    expect(en).toContain('Page <span class="pageNumber"></span> of <span class="totalPages"></span>');
    expect(en).not.toContain('Ref.');
    // Sans paramétrage : pagination et date par défaut, aucune ligne ni mention.
    const nu = piedDepuisEtablissement(
      etablissement({ elementsPied: {}, mentionsPiedParType: {}, lignesPiedFr: [], lignesPiedEn: [] }),
      { type: 'LISTE_PAIEMENTS', libelleType: 'L', langue: 'FR', dateEdition: '12/12/2026', reference: null },
    );
    expect(nu.elements).toMatchObject({
      pagination: { actif: true, position: 'DROITE' },
      dateEdition: { actif: true, position: 'GAUCHE' },
      versionEntete: { actif: false },
    });
    // Forme illisible : éléments par défaut de la maquette.
    const illisible = piedDepuisEtablissement(etablissement({ elementsPied: { pagination: 'oui' } }), {
      type: 'LISTE_PAIEMENTS',
      libelleType: 'L',
      langue: 'FR',
      dateEdition: '12/12/2026',
      reference: null,
    });
    expect(illisible.elements).toEqual(nu.elements);
    const html = htmlPied(nu, 'FR');
    expect(html).not.toContain('class="pied-lignes"');
    expect(html).not.toContain('class="pied-mention"');
    const calcul: DonneesPied = {
      ...nu,
      referenceCalcul: 'EXEC-1',
      elements: {
        ...nu.elements,
        referenceCalcul: { actif: true, position: 'GAUCHE' },
        pagination: { actif: false, position: 'DROITE' },
      },
    };
    expect(htmlPied(calcul, 'FR')).toContain('Réf. calcul : EXEC-1');
    expect(htmlPied(calcul, 'FR')).not.toContain('pageNumber');
    // Document définitif tiré d'un calcul : la référence du calcul reste imprimée, suivie de celle du document.
    expect(htmlPied({ ...calcul, reference: 'FF-PV-2027-0001' }, 'FR')).toContain(
      'Réf. calcul : EXEC-1<span class="sep"> · </span>Réf. FF-PV-2027-0001',
    );
  });
});

describe('gabarits : document, langue et mise en page', () => {
  it('document : en-tête inséré, données échappées, nombres français, page suivante, tableau vide', () => {
    const html = htmlDocument('liste.html', document, {
      entete: '<header>X</header>',
      provisoire: false,
      langue: 'FR',
    });
    expect(html).toContain('<html lang="fr">');
    expect(html).toContain('<header>X</header>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>');
    expect(html).toContain('25 000');
    expect(html).toContain('12/12/2026');
    expect(html).toContain('class="partie nouvelle-page"');
    expect(html).toContain('Aucun élément ne correspond aux critères choisis.');
    expect(html).not.toContain('class="filigrane"');
    expect(html).toContain('<thead>');
  });

  it('DA-82 : statut en toutes lettres en haut du document, devant la date ou le numéro, et au pied de page', () => {
    const o = { entete: '', provisoire: true, langue: 'FR' as const, statut: 'DOCUMENT PROVISOIRE' };
    expect(htmlDocument('liste.html', document, o)).toContain(
      `<p class="date-edition"><strong>DOCUMENT PROVISOIRE</strong> · ${document.dateEdition}</p>`,
    );
    const pages = {
      ...document,
      pages: [
        { numero: 'N° FF-PROV-2027-0001', html: '' },
        { numero: null, html: '' },
      ],
    };
    const html = htmlDocument('document-etudiant.html', pages, o);
    expect(html).toContain('<strong>DOCUMENT PROVISOIRE</strong> · N° FF-PROV-2027-0001</p>');
    expect(html).toContain('<p class="numero-document"><strong>DOCUMENT PROVISOIRE</strong></p>');
    const pied = piedDepuisEtablissement(etablissement(), {
      type: 'LISTE_ETUDIANTS',
      libelleType: 'Liste',
      langue: 'FR',
      dateEdition: '12/12/2026',
      reference: 'FF-LST-2026-0001',
      statut: 'DOCUMENT DÉFINITIF',
    });
    expect(htmlPied(pied, 'FR')).toContain('<strong>DOCUMENT DÉFINITIF</strong> · Réf. FF-LST-2026-0001');
  });

  it('DA-82 : classeur Excel, statut et référence sous le titre et au pied de chaque feuille', async () => {
    for (const statut of ['DOCUMENT PROVISOIRE', 'DOCUMENT DÉFINITIF']) {
      const contenu = await classeurListe(document, ['Faculté'], { statut, reference: 'Réf. F&F-LST-2026-0001' });
      const classeur = new ExcelJS.Workbook();
      await classeur.xlsx.load(contenu as unknown as ArrayBuffer);
      expect(classeur.worksheets.length).toBeGreaterThan(0);
      for (const f of classeur.worksheets) {
        expect(f.getRow(3).getCell(1).value).toBe(`${statut} · Réf. F&F-LST-2026-0001`);
        expect(f.headerFooter.oddFooter).toContain(`${statut} · Réf. F&&F-LST-2026-0001`);
      }
    }
  });

  it('langue : filigrane et libellés du catalogue dans la langue du document', () => {
    const fr = htmlDocument('liste.html', document, { entete: '', provisoire: true, langue: 'FR' });
    const en = htmlDocument('liste.html', document, { entete: '', provisoire: true, langue: 'EN' });
    expect(fr).toContain('>PROVISOIRE<');
    expect(en).toContain('>PROVISIONAL<');
    expect(en).toContain('<html lang="en">');
    expect(en).toContain('No record matches the selected criteria.');
    expect(formatNombre(25000, 'EN')).toBe('25,000');
    expect(formatNombre(11.5, 'FR')).toBe('11,5');
  });

  it('PV (maquette PV-notes-matiere) : cartouche en deux colonnes, cellules vides, notes sur deux chiffres, bilan', () => {
    const pv: DocumentListe = {
      titre: 'PROCÈS VERBAL DES NOTES',
      libelleType: 'PV',
      cartouche: [],
      dateEdition: 'Édition du : 18/02/2027',
      sections: [
        {
          feuille: 'MAT1402',
          nouvellePage: false,
          tete: true,
          cartouche: [{ libelle: 'Statut :', valeur: 'Définitif' }],
          cartoucheColonnes: {
            gauche: [
              { parties: [{ libelle: 'Cycle :', valeur: 'LICENCE' }] },
              {
                parties: [
                  { libelle: 'Semestre :', valeur: '2' },
                  { libelle: 'Session :', valeur: 'NORMALE' },
                ],
              },
            ],
            droite: [{ style: 'titre', parties: [{ libelle: 'Matière :', valeur: 'MAT1402 – MATHÉMATIQUES I' }] }],
          },
          colonnes: [
            { libelle: 'EE /20', type: 'note', vide: '—', deuxChiffres: true },
            { libelle: 'Déc', classe: 'centre gras' },
          ],
          lignes: [
            [8, 'NV'],
            [null, 'AB'],
          ],
          resume: ['Inscrits : 2 (Excel)'],
          bilan: {
            titreStatistiques: 'Statistiques',
            statistiques: [{ libelle: 'Inscrits', valeur: '2' }],
            titreTranches: 'Répartition des notes par tranches',
            tranches: [{ libelle: '[0-2[', effectif: 0 }],
          },
          imprimes: ['1 non publié'],
        },
        { feuille: 'Tranches', nouvellePage: false, colonnes: [], lignes: [], resume: [], excelSeulement: true },
      ],
    };
    const html = htmlDocument('pv.html', pv, { entete: '', provisoire: true, langue: 'FR' });
    expect(html).toContain('<body class="pv">');
    expect(html).toContain('<section class="cartouche-pv">');
    expect(html).toContain(
      '<span class="libelle">Semestre :</span> 2 &nbsp;·&nbsp; <span class="libelle">Session :</span> NORMALE',
    );
    expect(html).toContain('<p class="titre-matiere"><span class="libelle">Matière :</span>');
    expect(html).not.toContain('Statut :'); // le cartouche en liste ne sert qu'à l'export Excel
    expect(html).toContain('<td class="nombre">08,00</td>');
    expect(html).toContain('<td class="nombre">—</td>');
    expect(html).toContain('<td class="centre gras">AB</td>');
    expect(html).toContain('<p class="titre-bloc">Statistiques</p><p>Inscrits <span class="valeur">2</span></p>');
    expect(html).toContain('<th>[0-2[</th>');
    expect(html).toContain('<p>1 non publié</p>');
    expect(html).not.toContain('(Excel)');
    expect(html).not.toContain('Tranches');
    expect(html).toContain('<div class="filigrane" aria-hidden="true"><span>PROVISOIRE</span></div>');
    expect(html).toContain("font-family: 'Public Sans'; font-style: normal; font-weight: 600;");
    expect(formatNote(8, 'FR', true)).toBe('08,00');
    expect(formatNote(8, 'FR')).toBe('8,00');
  });

  it('feuille de style : A4, en-tête de tableau répété, aucune ligne coupée, saut de page', () => {
    const css = readFileSync(join(RACINE, 'gabarits', '_style.css'), 'utf8');
    expect(css).toMatch(/@page\s*\{\s*size:\s*A4 portrait/);
    expect(css).toMatch(/thead\s*\{\s*display:\s*table-header-group/);
    expect(css).toMatch(/tr\s*\{\s*break-inside:\s*avoid;\s*page-break-inside:\s*avoid/);
    expect(css).toMatch(/\.nouvelle-page\s*\{\s*break-before:\s*page/);
  });

  it('substitution : variables échappées, fragments bruts, libellés du catalogue, absentes vides', () => {
    expect(remplir('{{a}}|{{{b}}}|{{@editions.filigrane}}|{{c}}', { a: '<i>', b: '<b>' }, 'EN')).toBe(
      '&lt;i&gt;|<b>|PROVISIONAL|',
    );
    expect(echapper(`"'&`)).toBe('&quot;&#39;&amp;');
  });
});

describe('gabarits : listes de contrôle et aperçu (I2-09, I1-05)', () => {
  it('mentions sous le titre et zones de signature', () => {
    const html = htmlDocument(
      'liste.html',
      {
        ...document,
        mentions: ['CONFIDENTIEL', 'Réimpression n° 2'],
        signatures: [
          { qualite: 'L’enseignant <responsable>', nom: 'NOM' },
          { qualite: 'Le Doyen', nom: null },
        ],
      },
      { entete: '', provisoire: true, langue: 'FR', filigrane: 'APERÇU' },
    );
    expect(html).toContain('<p class="mention">CONFIDENTIEL</p><p class="mention">Réimpression n° 2</p>');
    expect(html).toContain('L’enseignant &lt;responsable&gt;');
    expect((html.match(/class="signature"/g) ?? []).length).toBe(2);
    expect(html).toContain('>APERÇU<');
    expect(htmlDocument('liste.html', document, { entete: '', provisoire: false, langue: 'FR' })).not.toContain(
      'class="signatures"',
    );
  });

  it('signataires de l’établissement par type, dans la langue du document', () => {
    const e = etablissement({
      signataires: {
        NOTES_TD: [
          { qualite: 'Le Doyen', qualiteEn: 'The Dean', nom: 'NOM' },
          { qualite: 'Le Président', qualiteEn: '', nom: '' },
          { nom: 'sans qualité' },
        ],
      },
    });
    expect(signatairesDepuisEtablissement(e, 'NOTES_TD', 'EN')).toEqual([
      { qualite: 'The Dean', nom: 'NOM' },
      { qualite: 'Le Président', nom: null },
    ]);
    expect(signatairesDepuisEtablissement(e, 'PV_UE', 'FR')).toEqual([]);
    expect(signatairesDepuisEtablissement(etablissement({ signataires: null as never }), 'PV_UE', 'FR')).toEqual([]);
  });

  it('pied centré (É-21) : lignes de la langue du document ; version de l’en-tête d’un brouillon', () => {
    const base = piedDepuisEtablissement(etablissement({ dispositionPied: 'CENTREE' }), {
      type: 'LISTE_ETUDIANTS',
      libelleType: 'L',
      langue: 'EN',
      dateEdition: '12/12/2026',
      reference: null,
    });
    const en = htmlPied(base, 'EN');
    expect(en).toContain('pied-lignes centree');
    expect(en).toContain('English footer');
    expect(en).not.toContain('Pied français');
    const brouillon = htmlPied({ ...base, versionEntete: null, lignesEn: [] }, 'EN');
    expect(brouillon).toContain('Header (draft)');
    expect(brouillon).toContain('Pied français'); // sans ligne anglaise : les lignes françaises
  });
});

describe('gabarits : feuille de présence (décision du 18/12/2026)', () => {
  it('cases d’émargement vides et assez hautes pour signer, signatures des surveillants', () => {
    const html = htmlDocument(
      'liste.html',
      {
        ...document,
        titre: 'FEUILLE DE PRÉSENCE',
        sections: [
          {
            feuille: 'Liste',
            nouvellePage: false,
            colonnes: [
              { libelle: 'N°', type: 'nombre' },
              { libelle: 'Matricule' },
              { libelle: 'N° de table / copie' },
              { libelle: 'Signature', classe: 'emargement' },
            ],
            lignes: [[1, 'X1', null, null]],
            resume: ['Nombre de présents : ________'],
          },
        ],
        signatures: [
          { qualite: 'Surveillant 1 (nom et signature)', nom: null },
          { qualite: 'Surveillant 2 (nom et signature)', nom: null },
        ],
      },
      { entete: '', provisoire: false, langue: 'FR' },
    );
    expect(html).toContain('<th scope="col" class="emargement">Signature</th>');
    expect(html).toContain('<td>X1</td><td></td><td class="emargement"></td>');
    expect(html).toContain('<p>Nombre de présents : ________</p>');
    expect((html.match(/class="signature"/g) ?? []).length).toBe(2);
    const css = readFileSync(join(RACINE, 'gabarits', '_style.css'), 'utf8');
    expect(css).toMatch(/td\.emargement\s*\{\s*height:\s*8mm/);
  });
});
