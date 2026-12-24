// Rendu HTML des éditions (dossier § 3.8, partie 50) : les gabarits de gabarits/ sont du HTML sans logique, avec trois
// substitutions seulement :
//   {{nom}}         valeur échappée ;
//   {{{nom}}}       fragment HTML déjà construit ici (lignes de tableau, en-tête) ;
//   {{@cle.texte}}  libellé du catalogue fr.json / en.json dans la langue du document (invariant 15).
// L'en-tête et le pied ne sont jamais écrits dans un gabarit (invariant 9) : ils sont construits ici à partir de la
// version de l'établissement enregistrée avec le document (É-21), puis insérés dans _entete.html et _pied.html.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ElementsPied } from '@fseg/contrats';
import { traduire, type Langue } from '../commun/i18n.js';
import { RACINE } from '../config/config.js';

export type Cellule = string | number | Date | null;

export interface Colonne {
  libelle: string;
  type?: 'texte' | 'nombre' | 'montant' | 'date' | 'note'; // note : deux décimales (« 11,50 »)
  largeur?: string; // ex. « 9mm »
  // Mise en page d'un PV (maquettes des éditions) : classes de la colonne (« centre », « gras », « moyen »), texte d'une
  // cellule vide (« — ») et notes sur deux chiffres avant la virgule (« 08,00 »). Sans effet sur l'export Excel.
  classe?: string;
  vide?: string;
  deuxChiffres?: boolean;
  // PV de synthèse (maquettes PV-semestriel, PV-annuel, PV-cycle) : en-tête de tableau sur deux niveaux ; les colonnes
  // consécutives d'un même groupe (UE, « Semestre 1 », « Année ») sont réunies sous son libellé.
  groupe?: string;
}

// PV de synthèse : petit tableau encadré sous le tableau principal (statistiques, décisions, mentions), une ligne de
// cellules « libellé valeur » ; `poids` : part de la largeur.
export interface TableauBilan {
  titre?: string;
  poids?: number;
  cellules: { libelle: string; valeur: string }[];
}

export type Cartouche = { libelle: string; valeur: string }[];

// Cartouche d'un PV sur deux colonnes (maquette PV-notes-matiere) : chaque ligne réunit une ou plusieurs paires
// « libellé : valeur » séparées par « · » ; « titre » (matière, en gras), « secondaire » (UE, plus petit), « espace ».
export interface LigneCartouche {
  parties: { libelle: string; valeur: string }[];
  style?: 'titre' | 'secondaire' | 'espace';
}
export interface CartoucheColonnes {
  gauche: LigneCartouche[];
  droite: LigneCartouche[];
}

// Bilan d'un PV sous son tableau (maquette PV-notes-matiere) : encadré des statistiques et répartition par tranches.
export interface Bilan {
  titreStatistiques: string;
  statistiques: { libelle: string; valeur: string }[];
  titreTranches: string;
  tranches: { libelle: string; effectif: number }[];
}

export interface Section {
  titre?: string;
  feuille: string; // nom de la feuille Excel
  nouvellePage: boolean;
  // PV par matière (partie 50, G1) : la section ouvre un PV, avec la date, l'en-tête, le titre et son propre cartouche.
  tete?: boolean;
  cartouche?: Cartouche;
  // PV : cartouche sur deux colonnes à la place du cartouche en liste (qui reste celui de l'export Excel).
  cartoucheColonnes?: CartoucheColonnes;
  colonnes: Colonne[];
  lignes: Cellule[][];
  resume: string[]; // lignes sous le tableau : « Effectif : 42 », total…
  // PV : encadrés sous le tableau ; le résumé n'est alors imprimé que dans l'export Excel.
  bilan?: Bilan;
  imprimes?: string[]; // lignes imprimées sous le bilan (résultats non publiés…)
  // PV : zone « Observations » en bas du PV (motif d'une levée d'anonymat malgré une alerte), imprimée si non vide.
  observations?: string[];
  // PV de synthèse (A4 paysage) : cartouche sur une ligne encadrée, légende des UE en encadrés côte à côte, tableaux
  // du bilan sous le tableau et lignes de légende (en gras ou en italique).
  cartoucheLigne?: { libelle: string; valeur: string }[];
  legendeUes?: { titre: string; detail: string; poids: number }[];
  tableauBilan?: TableauBilan[];
  legende?: string[];
  legendeGras?: boolean;
  legendeItalique?: boolean;
  excelSeulement?: boolean; // partie détaillée propre à l'export Excel (tranches avec pourcentages et cumuls)
}

// Document de type liste, entièrement résolu dans sa langue : seules les données restent à mettre en forme.
export interface DocumentListe {
  titre: string;
  libelleType: string;
  cartouche: Cartouche;
  dateEdition: string; // « Édition du : 12/12/2026 » (avec l'heure pour la liste des autorisés)
  sections: Section[];
  // Document de résultats : exécution du calcul dont il est tiré (référence imprimée en pied de page).
  execution?: { id: string; reference: string };
  // Mentions imprimées sous le titre : « CONFIDENTIEL — Responsable des examens », « Réimpression n° 2 » (RG-53).
  mentions?: string[];
  // Zones de signature : celles de l'établissement pour ce type (É-21), à défaut celles proposées par le document
  // (notes de TD : l'enseignant responsable, E-04).
  signatures?: Signature[];
  // Documents de l'étudiant (certificat, relevé) : une page par étudiant, mise en page par le code (fragments HTML
  // déjà échappés), chacune sous l'en-tête de l'établissement et sur une nouvelle page (impression en masse).
  pages?: PageDocument[];
}

export interface PageDocument {
  numero: string | null; // « N° FSEG-RN-2027-0001 » en haut à droite
  html: string;
}

export interface Signature {
  qualite: string;
  nom: string | null;
}

export interface DonneesEntete {
  disposition: 'TEXTE_LOGO_TEXTE' | 'LOGO_TEXTE_LOGO';
  lignesFr: string[];
  lignesEn: string[];
  coordonnees: string | null;
  // Logos en adresses data: (image/png;base64,…) ; absents si le fichier n'est pas dans le stockage.
  logos: { centre?: string; centreSecond?: string; gauche?: string; droit?: string };
}

export interface DonneesPied {
  lignesFr: string[];
  lignesEn: string[];
  mention: string | null; // mention propre au type de document, dans la langue du document
  libelleType: string;
  // Éléments automatiques, chacun actif ou non et placé à gauche, au centre ou à droite (É-21, maquette V04).
  elements: ElementsPied;
  dateEdition: string;
  reference: string | null; // null : aperçu d'É-21, qui n'est pas un document édité
  statut?: string; // « DOCUMENT PROVISOIRE » ou « DOCUMENT DÉFINITIF », devant la référence sur chaque page (DA-82)
  referenceCalcul: string | null;
  versionEntete: number | null; // null : aperçu d'un brouillon, sans numéro de version
  disposition?: 'DEUX_COLONNES' | 'CENTREE'; // lignes communes : français à gauche et anglais à droite, ou centrées
}

const DOSSIER = join(RACINE, 'gabarits');
const cache = new Map<string, string>();

// Police des maquettes des éditions (Public Sans, licence OFL, gabarits/polices/) incluse dans le document et dans le
// pied de page : le serveur l'imprime sans Internet, quelles que soient les polices installées.
const GRAISSES = [400, 500, 600, 700];
let polices: string | undefined;
export function stylePolices(): string {
  polices ??= GRAISSES.map((g) => {
    const donnees = readFileSync(join(DOSSIER, 'polices', `public-sans-latin-${g}-normal.woff2`)).toString('base64');
    return (
      `@font-face { font-family: 'Public Sans'; font-style: normal; font-weight: ${g}; ` +
      `src: url(data:font/woff2;base64,${donnees}) format('woff2'); }`
    );
  }).join('\n');
  return polices;
}

export function lireGabarit(nom: string): string {
  let g = cache.get(nom);
  if (g === undefined) {
    g = readFileSync(join(DOSSIER, nom), 'utf8');
    if (nom.endsWith('.html')) g = g.replace(/<!--[\s\S]*?-->\s*/g, ''); // commentaires de conception, pas dans le document
    cache.set(nom, g);
  }
  return g;
}

export function echapper(texte: string): string {
  return texte
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Remplit un gabarit. Une variable absente laisse une chaîne vide : un gabarit ne peut rien afficher qui ne vienne
// des données, de l'établissement ou du catalogue.
export function remplir(gabarit: string, valeurs: Record<string, string>, langue: Langue): string {
  return gabarit
    .replace(/\{\{\{\s*([\w.]+)\s*\}\}\}/g, (_t, nom: string) => valeurs[nom] ?? '')
    .replace(/\{\{@\s*([\w.]+)\s*\}\}/g, (_t, cle: string) => echapper(traduire(cle, langue)))
    .replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_t, nom: string) => echapper(valeurs[nom] ?? ''));
}

// ─── formats (GUIDE-DEVELOPPEMENT.md, « Conventions ») ───

const LOCALE: Record<Langue, string> = { FR: 'fr-FR', EN: 'en-GB' };
const FUSEAU = 'Africa/Douala';

export function formatNombre(n: number, langue: Langue): string {
  return new Intl.NumberFormat(LOCALE[langue], { maximumFractionDigits: 2 }).format(n);
}

export function formatDate(d: Date): string {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: FUSEAU,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function formatHeure(d: Date): string {
  return new Intl.DateTimeFormat('fr-FR', { timeZone: FUSEAU, hour: '2-digit', minute: '2-digit' }).format(d);
}

export function formatNote(n: number, langue: Langue, deuxChiffres = false): string {
  return new Intl.NumberFormat(LOCALE[langue], {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    minimumIntegerDigits: deuxChiffres ? 2 : 1,
  }).format(n);
}

export function formatCellule(c: Cellule, type: Colonne['type'], langue: Langue, col?: Colonne): string {
  if (c === null) return col?.vide ?? '';
  if (c instanceof Date) return formatDate(c);
  if (typeof c === 'number' && type === 'note') return formatNote(c, langue, col?.deuxChiffres);
  if (typeof c === 'number' && (type === 'nombre' || type === 'montant')) return formatNombre(c, langue);
  return String(c);
}

// ─── en-tête (_entete.html) ───

// La police diminue avec le nombre de lignes : 9 px jusqu'à 4 lignes (maquettes des éditions), 7 px pour 8 lignes
// (partie 50, « Bloc d'en-tête commun »).
export function taillePoliceEntete(lignes: number): number {
  return lignes <= 4 ? 9 : Math.max(7, 9 - (lignes - 4) * 0.5);
}

function lignes(textes: string[]): string {
  return textes.map((t, i) => `<p class="ligne ligne-${i + 1}">${echapper(t)}</p>`).join('');
}

function logo(src: string | undefined, classe: string, langue: Langue): string {
  return src ? `<img class="${classe}" src="${src}" alt="${echapper(traduire('editions.logo', langue))}">` : '';
}

export function htmlEntete(e: DonneesEntete, langue: Langue): string {
  const centre = e.disposition === 'TEXTE_LOGO_TEXTE';
  const logosCentre = centre
    ? [
        // Logos empilés au centre : le premier (université) en haut, le second (faculté) en dessous (consigne de l'utilisateur, 23/12/2026).
        logo(e.logos.centre, 'logo', langue),
        logo(e.logos.centreSecond, 'logo', langue),
      ].join('')
    : '';
  return remplir(
    lireGabarit('_entete.html'),
    {
      disposition: e.disposition === 'TEXTE_LOGO_TEXTE' ? 'texte-logo-texte' : 'logo-texte-logo',
      taillePolice: String(taillePoliceEntete(Math.max(e.lignesFr.length, e.lignesEn.length))),
      lignesFr: lignes(e.lignesFr),
      lignesEn: lignes(e.lignesEn),
      logosCentre: logosCentre ? `<div class="entete-logos">${logosCentre}</div>` : '',
      logoGauche: centre ? '' : `<div class="entete-logos">${logo(e.logos.gauche, 'logo', langue)}</div>`,
      logoDroit: centre ? '' : `<div class="entete-logos">${logo(e.logos.droit, 'logo', langue)}</div>`,
      coordonnees: e.coordonnees ? `<p class="entete-coordonnees">${echapper(e.coordonnees)}</p>` : '',
    },
    langue,
  );
}

// ─── pied de page (_pied.html, gabarit de pied de Chromium : répété sur chaque page) ───

// Chromium remplace le contenu des éléments pageNumber et totalPages à l'impression de chaque page.
function pagination(langue: Langue): string {
  const texte = echapper(traduire('editions.pied.page', langue, { page: '\u0001', total: '\u0002' }));
  return texte
    .replace('\u0001', '<span class="pageNumber"></span>')
    .replace('\u0002', '<span class="totalPages"></span>');
}

export function htmlPied(p: DonneesPied, langue: Langue): string {
  const el = p.elements;
  // Le libellé du type ouvre la colonne de gauche ; le statut et la référence du
  // document sont toujours imprimés, à la place réservée à la référence de calcul ; l'empreinte ne peut pas figurer dans le document qu'elle identifie (journal).
  const colonnes: Record<'GAUCHE' | 'CENTRE' | 'DROITE', string[]> = {
    GAUCHE: [echapper(p.libelleType)],
    CENTRE: [],
    DROITE: [],
  };
  const placer = (e: ElementsPied[keyof ElementsPied], html: string, toujours = false) => {
    if (html && (toujours || e.actif)) colonnes[e.position].push(html);
  };
  // La mention du type de document occupe le centre (maquettes des éditions), avant les éléments placés au centre.
  if (p.mention) colonnes.CENTRE.push(echapper(p.mention));
  if (p.referenceCalcul)
    placer(
      el.referenceCalcul,
      echapper(traduire('editions.pied.referenceCalcul', langue, { reference: p.referenceCalcul })),
    );
  if (p.reference)
    placer(
      el.referenceCalcul,
      (p.statut ? `<strong>${echapper(p.statut)}</strong> · ` : '') +
        echapper(traduire('editions.pied.reference', langue, { reference: p.reference })),
      true,
    );
  placer(
    el.versionEntete,
    echapper(
      p.versionEntete === null
        ? traduire('editions.pied.versionEnteteBrouillon', langue)
        : traduire('editions.pied.versionEntete', langue, { version: p.versionEntete }),
    ),
  );
  placer(el.dateEdition, echapper(traduire('editions.pied.dateEdition', langue, { date: p.dateEdition })));
  placer(el.pagination, pagination(langue));
  const colonne = (c: string[]) => c.join('<span class="sep"> · </span>');
  // Disposition « centrée » (É-21) : les seules lignes de la langue du document, sur une colonne centrée.
  const centrees = langue === 'EN' && p.lignesEn.length ? p.lignesEn : p.lignesFr;
  const communes = !(p.lignesFr.length || p.lignesEn.length)
    ? ''
    : p.disposition === 'CENTREE'
      ? `<div class="pied-lignes centree"><div>${lignes(centrees)}</div></div>`
      : `<div class="pied-lignes"><div>${lignes(p.lignesFr)}</div><div class="en">${lignes(p.lignesEn)}</div></div>`;
  return remplir(
    lireGabarit('_pied.html'),
    {
      polices: stylePolices(),
      lignes: communes,
      gauche: colonne(colonnes.GAUCHE),
      centre: colonne(colonnes.CENTRE),
      droite: colonne(colonnes.DROITE),
    },
    langue,
  );
}

// ─── document (gabarit du type, ex. liste.html) ───

function htmlCartouche(c: Cartouche): string {
  if (!c.length) return '';
  const lignesC = c
    .map((x) => `<p><span class="libelle">${echapper(x.libelle)}</span> ${echapper(x.valeur)}</p>`)
    .join('');
  return `<section class="cartouche">${lignesC}</section>`;
}

function htmlMentions(mentions: string[] | undefined): string {
  if (!mentions?.length) return '';
  return `<div class="mentions">${mentions.map((m) => `<p class="mention">${echapper(m)}</p>`).join('')}</div>`;
}

// Zones de signature côte à côte sous le dernier tableau, jamais séparées de leur qualité.
function htmlSignatures(signatures: Signature[] | undefined): string {
  if (!signatures?.length) return '';
  const zones = signatures
    .map(
      (s) =>
        `<div class="signature"><p class="qualite">${echapper(s.qualite)}</p>` +
        `<p class="nom">${s.nom ? echapper(s.nom) : ''}</p></div>`,
    )
    .join('');
  return `<section class="signatures">${zones}</section>`;
}

function htmlCartoucheColonnes(c: CartoucheColonnes): string {
  const ligne = (l: LigneCartouche) =>
    `<p${l.style ? ` class="${l.style === 'titre' ? 'titre-matiere' : l.style}"` : ''}>` +
    l.parties
      .map((x) => `<span class="libelle">${echapper(x.libelle)}</span> ${echapper(x.valeur)}`)
      .join(' &nbsp;·&nbsp; ') +
    '</p>';
  return (
    `<section class="cartouche-pv"><div class="gauche">${c.gauche.map(ligne).join('')}</div>` +
    `<div class="droite">${c.droite.map(ligne).join('')}</div></section>`
  );
}

function htmlBilan(b: Bilan): string {
  const statistiques = b.statistiques
    .map((x) => `${echapper(x.libelle)} <span class="valeur">${echapper(x.valeur)}</span>`)
    .join(' · ');
  const tetes = b.tranches.map((x) => `<th>${echapper(x.libelle)}</th>`).join('');
  const effectifs = b.tranches.map((x) => `<td>${x.effectif}</td>`).join('');
  return (
    `<section class="bilan">` +
    `<div class="bloc statistiques"><p class="titre-bloc">${echapper(b.titreStatistiques)}</p><p>${statistiques}</p></div>` +
    `<div class="bloc tranches"><p class="titre-bloc">${echapper(b.titreTranches)}</p>` +
    `<table><thead><tr>${tetes}</tr></thead><tbody><tr>${effectifs}</tr></tbody></table></div></section>`
  );
}

function htmlCartoucheLigne(c: { libelle: string; valeur: string }[]): string {
  const parties = c
    .map((x) =>
      x.valeur
        ? `<span class="libelle">${echapper(x.libelle)}</span> ${echapper(x.valeur)}`
        : `<span class="libelle">${echapper(x.libelle)}</span>`,
    )
    .join(' &nbsp;·&nbsp; ');
  return `<section class="cartouche-ligne">${parties}</section>`;
}

function htmlLegendeUes(l: { titre: string; detail: string; poids: number }[]): string {
  if (!l.length) return '';
  const ues = l
    .map(
      (u) =>
        `<div class="ue" style="flex: ${u.poids} 1 0"><span class="titre-ue">${echapper(u.titre)}</span> ${echapper(u.detail)}</div>`,
    )
    .join('');
  return `<section class="legende-ues">${ues}</section>`;
}

function htmlTableauxBilan(tableaux: TableauBilan[], legende: string[], classe: string): string {
  const blocs = tableaux
    .map((b) => {
      const tete = b.titre
        ? `<thead><tr><th colspan="${Math.max(1, b.cellules.length)}">${echapper(b.titre)}</th></tr></thead>`
        : '';
      const cellules = b.cellules
        .map((c) => `<td><span class="libelle">${echapper(c.libelle)}</span> ${echapper(c.valeur)}</td>`)
        .join('');
      return `<div class="bloc-bilan" style="flex: ${b.poids ?? 1} 1 0"><table>${tete}<tbody><tr>${cellules}</tr></tbody></table></div>`;
    })
    .join('');
  const lignesL = legende.map((l) => `<p class="legende${classe}">${echapper(l)}</p>`).join('');
  return `<section class="bilan-synthese"><div class="blocs">${blocs}</div>${lignesL}</section>`;
}

// En-tête du tableau : une ligne, ou deux quand des colonnes sont groupées (PV de synthèse).
function htmlTetes(colonnes: Colonne[], aligner: (c: Colonne) => string): string {
  const th = (c: Colonne, attributs = '') =>
    `<th scope="col"${attributs}${aligner(c)}${c.largeur ? ` style="width:${c.largeur}"` : ''}>${echapper(c.libelle)}</th>`;
  if (!colonnes.some((c) => c.groupe)) return `<tr>${colonnes.map((c) => th(c)).join('')}</tr>`;
  let haut = '';
  for (let i = 0; i < colonnes.length;) {
    const c = colonnes[i]!;
    if (!c.groupe) {
      haut += th(c, ' rowspan="2"');
      i += 1;
      continue;
    }
    let n = 1;
    while (colonnes[i + n]?.groupe === c.groupe) n += 1;
    haut += `<th scope="colgroup" colspan="${n}" class="groupe">${echapper(c.groupe)}</th>`;
    i += n;
  }
  const bas = colonnes
    .filter((c) => c.groupe)
    .map((c) => th(c))
    .join('');
  return `<tr>${haut}</tr><tr>${bas}</tr>`;
}

function htmlObservations(observations: string[] | undefined, langue: Langue): string {
  if (!observations?.length) return '';
  const lignesO = observations.map((o) => `<p>${echapper(o)}</p>`).join('');
  return `<section class="bilan"><div class="bloc"><p class="titre-bloc">${echapper(traduire('editions.pv.observations', langue))}</p>${lignesO}</div></section>`;
}

function htmlSection(s: Section, langue: Langue, tete: string): string {
  const aligner = (c: Colonne) => {
    const classes = [
      c.type === 'nombre' || c.type === 'montant' || c.type === 'note' ? 'nombre' : '',
      c.classe ?? '',
    ].filter(Boolean);
    return classes.length ? ` class="${classes.join(' ')}"` : '';
  };
  const tetes = htmlTetes(s.colonnes, aligner);
  const corps = s.lignes.length
    ? s.lignes
        .map(
          (l) =>
            `<tr>${l.map((v, i) => `<td${aligner(s.colonnes[i]!)}>${echapper(formatCellule(v, s.colonnes[i]?.type, langue, s.colonnes[i]))}</td>`).join('')}</tr>`,
        )
        .join('')
    : `<tr><td class="vide" colspan="${s.colonnes.length}">${echapper(traduire('editions.aucun', langue))}</td></tr>`;
  const titre = s.titre ? `<h2 class="sous-titre">${echapper(s.titre)}</h2>` : '';
  const resume = (s.bilan || s.tableauBilan ? (s.imprimes ?? []) : s.resume)
    .map((r) => `<p>${echapper(r)}</p>`)
    .join('');
  const cartouche = s.cartoucheLigne
    ? htmlCartoucheLigne(s.cartoucheLigne)
    : s.cartoucheColonnes
      ? htmlCartoucheColonnes(s.cartoucheColonnes)
      : s.cartouche
        ? htmlCartouche(s.cartouche)
        : '';
  const bilanSynthese = s.tableauBilan
    ? htmlTableauxBilan(s.tableauBilan, s.legende ?? [], s.legendeGras ? ' gras' : s.legendeItalique ? ' italique' : '')
    : '';
  return (
    `<section class="partie${s.nouvellePage ? ' nouvelle-page' : ''}">${s.tete ? tete : ''}` +
    `${cartouche}${s.legendeUes ? htmlLegendeUes(s.legendeUes) : ''}${titre}` +
    `<table class="liste"><thead>${tetes}</thead><tbody>${corps}</tbody></table>` +
    `${s.bilan ? htmlBilan(s.bilan) : ''}${bilanSynthese}<div class="resume">${resume}</div>${htmlObservations(s.observations, langue)}</section>`
  );
}

export function htmlDocument(
  gabarit: string,
  doc: DocumentListe,
  o: { entete: string; provisoire: boolean; langue: Langue; filigrane?: string; statut?: string },
): string {
  // Statut en toutes lettres en haut à droite, devant la date d'édition ou le numéro (DA-82) : aucune ligne de plus.
  const statut = o.statut ? `<strong>${echapper(o.statut)}</strong>` : '';
  const avecStatut = (texte: string) => [statut, texte && echapper(texte)].filter(Boolean).join(' · ');
  // Tête d'un PV (date d'édition, en-tête, titre), répétée en tête de chaque section qui ouvre un PV.
  const tete =
    `<p class="date-edition">${avecStatut(doc.dateEdition)}</p>${o.entete}` +
    `<h1 class="titre">${echapper(doc.titre)}</h1>`;
  // Documents de l'étudiant : chaque page porte son numéro, l'en-tête et son contenu (gabarit document-etudiant.html).
  const pages = (doc.pages ?? [])
    .map(
      (p, i) =>
        `<article class="page-etudiant${i ? ' nouvelle-page' : ''}">` +
        `${p.numero || statut ? `<p class="numero-document">${avecStatut(p.numero ?? '')}</p>` : ''}${o.entete}${p.html}</article>`,
    )
    .join('');
  return remplir(
    lireGabarit(gabarit),
    {
      pages,
      langue: o.langue.toLowerCase(),
      style: `${stylePolices()}\n${lireGabarit('_style.css')}`,
      titre: doc.titre,
      dateEdition: avecStatut(doc.dateEdition),
      entete: o.entete,
      filigrane: o.provisoire
        ? `<div class="filigrane" aria-hidden="true"><span>${echapper(o.filigrane ?? traduire('editions.filigrane', o.langue))}</span></div>`
        : '',
      mentions: htmlMentions(doc.mentions),
      cartouche: htmlCartouche(doc.cartouche),
      sections: doc.sections
        .filter((s) => !s.excelSeulement)
        .map((s) => htmlSection(s, o.langue, tete))
        .join(''),
      signatures: htmlSignatures(doc.signatures),
    },
    o.langue,
  );
}
