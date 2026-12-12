// Modèle de classeur de paramétrage (É-27, RG-45, I1-13) : feuilles, colonnes, mise en forme (ExcelJS : listes
// déroulantes alimentées par une feuille cachée, colonnes calculées et protégées, contrôles par formule) et
// lecture d'un classeur rechargé avec contrôle de sa structure. Les libellés des colonnes viennent du catalogue
// (FR ou EN) ; la structure est reconnue dans les deux langues.
import ExcelJS from 'exceljs';
import type { FeuilleParametrage } from '@fseg/contrats';
import { erreurs } from '../../commun/erreurs.js';
import { traduire, type Langue } from '../../commun/i18n.js';
import { type Cellule, valeurCellule } from '../lecture-fichier.js';

export const VERSION_MODELE = 'FSEG-PARAM-1';
export const FEUILLE_LISEZ_MOI = 'Lisez-moi';
export const FEUILLE_LISTES = 'Listes';
const LIGNES_LIBRES = 300; // lignes préparées (formules, listes) sous les données pour en ajouter

type Liste =
  'niveaux' | 'filieres' | 'specialites' | 'formations' | 'semestres' | 'modesTd' | 'ouiNon' | 'roles' | 'profils';

export interface Colonne {
  cle: string;
  nature: 'obligatoire' | 'facultative' | 'liste' | 'calculee';
  obligatoire?: boolean; // pour une colonne « liste »
  liste?: Liste;
  formule?: (ligne: number, langue: Langue) => string;
}

export interface DefinitionFeuille {
  feuille: FeuilleParametrage;
  nom: string; // nom de l'onglet (identique dans les deux langues)
  fonction: `F-${string}`; // fonction de l'écran remplacé (RG-45 § 2)
  colonnes: Colonne[];
}

const ob = (cle: string): Colonne => ({ cle, nature: 'obligatoire' });
const fa = (cle: string): Colonne => ({ cle, nature: 'facultative' });
const li = (cle: string, liste: Liste, obligatoire = false): Colonne => ({ cle, nature: 'liste', liste, obligatoire });
const texteFormule = (cle: string, langue: Langue) =>
  traduire(`parametrage.controles.${cle}`, langue).replace(/"/g, "'");

export const FEUILLES: DefinitionFeuille[] = [
  {
    feuille: 'FORMATIONS',
    nom: 'Formations',
    fonction: 'F-02',
    colonnes: [
      li('niveau', 'niveaux', true),
      li('filiere', 'filieres', true),
      li('specialite', 'specialites'),
      { cle: 'formation', nature: 'calculee', formule: (l) => `IF(A${l}="","",A${l}&" "&IF(C${l}="",B${l},C${l}))` },
    ],
  },
  {
    feuille: 'UE',
    nom: 'UE',
    fonction: 'F-03',
    colonnes: [
      li('formation', 'formations', true),
      ob('code'),
      ob('intitule'),
      fa('intituleEn'),
      li('semestre', 'semestres', true),
      ob('credits'),
      {
        cle: 'creditsMatieres',
        nature: 'calculee',
        formule: (l) => `IF(B${l}="","",SUMIFS('Matières'!$F:$F,'Matières'!$A:$A,A${l},'Matières'!$B:$B,B${l}))`,
      },
      {
        cle: 'controle',
        nature: 'calculee',
        formule: (l, langue) => `IF(B${l}="","",IF(G${l}=F${l},"OK","${texteFormule('credits', langue)}"))`,
      },
    ],
  },
  {
    feuille: 'MATIERES',
    nom: 'Matières',
    fonction: 'F-03',
    colonnes: [
      li('formation', 'formations', true),
      ob('ue'),
      ob('code'),
      ob('intitule'),
      fa('intituleEn'),
      ob('credits'),
      ob('poidsEe'),
      ob('poidsTd'),
      fa('poidsTpe'),
      li('modeTd', 'modesTd'),
      {
        cle: 'controle',
        nature: 'calculee',
        formule: (l, langue) =>
          `IF(C${l}="","",IF(G${l}+H${l}+I${l}=100,"OK","${texteFormule('ponderation', langue)}"))`,
      },
    ],
  },
  { feuille: 'REGLES', nom: 'Règles', fonction: 'F-05', colonnes: [ob('parametre'), ob('valeur')] },
  {
    feuille: 'ENSEIGNANTS',
    nom: 'Enseignants',
    fonction: 'F-49',
    colonnes: [
      ob('code'),
      ob('nom'),
      ob('prenoms'),
      fa('grade'),
      fa('departement'),
      fa('telephone'),
      fa('courriel'),
      li('actif', 'ouiNon'),
    ],
  },
  {
    feuille: 'AFFECTATIONS',
    nom: 'Affectations',
    fonction: 'F-67',
    colonnes: [
      li('formation', 'formations', true),
      ob('matiere'),
      ob('enseignant'),
      li('role', 'roles', true),
      fa('groupeTd'),
      ob('dateDebut'),
      li('actif', 'ouiNon'),
    ],
  },
  {
    feuille: 'COMPTES',
    nom: 'Comptes',
    fonction: 'F-52',
    colonnes: [ob('identifiant'), ob('nom'), fa('prenoms'), fa('courriel'), fa('telephone'), fa('profils')],
  },
];

export const definition = (f: FeuilleParametrage): DefinitionFeuille => FEUILLES.find((d) => d.feuille === f)!;

export const libelleColonne = (cle: string, langue: Langue) => traduire(`parametrage.colonnes.${cle}`, langue);

// ─── Génération ───

export type ValeurEcrite = string | number | Date | null;

export interface ContenuClasseur {
  annee: { id: string; libelle: string };
  langue: Langue;
  listes: Record<Liste, string[]>;
  feuilles: { feuille: FeuilleParametrage; lignes: Record<string, ValeurEcrite>[] }[];
}

const COULEURS = { obligatoire: 'FFFFF9C4', liste: 'FFE8F5E9', calculee: 'FFE0E0E0', facultative: 'FFFFFFFF' };
const remplir = (argb: string): ExcelJS.Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const lettre = (n: number) => String.fromCharCode(64 + n);

export async function genererClasseur(c: ContenuClasseur): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'FSEG';
  const t = (cle: string) => traduire(cle, c.langue);

  const lisezMoi = wb.addWorksheet(FEUILLE_LISEZ_MOI);
  lisezMoi.addRow([t('parametrage.lisezMoi.titre')]).font = { bold: true, size: 14 };
  lisezMoi.addRow([t('parametrage.lisezMoi.version'), VERSION_MODELE]);
  lisezMoi.addRow([t('parametrage.lisezMoi.annee'), c.annee.libelle]);
  lisezMoi.addRow([t('parametrage.lisezMoi.anneeId'), c.annee.id]);
  lisezMoi.addRow([t('parametrage.lisezMoi.genereLe'), new Date().toISOString()]);
  lisezMoi.addRow([]);
  lisezMoi.addRow([t('parametrage.lisezMoi.mode')]);
  lisezMoi.getColumn(1).width = 40;
  lisezMoi.getColumn(2).width = 40;
  await lisezMoi.protect('', { selectLockedCells: true, selectUnlockedCells: true });

  const listes = wb.addWorksheet(FEUILLE_LISTES, { state: 'hidden' });
  const colonnesListes = Object.keys(c.listes) as Liste[];
  const plage = new Map<Liste, string>();
  colonnesListes.forEach((nom, i) => {
    const col = lettre(i + 1);
    listes.getCell(`${col}1`).value = nom;
    c.listes[nom].forEach((v, j) => (listes.getCell(`${col}${j + 2}`).value = v));
    plage.set(nom, `${FEUILLE_LISTES}!$${col}$2:$${col}$${Math.max(2, c.listes[nom].length + 1)}`);
  });

  for (const { feuille, lignes } of c.feuilles) {
    const d = definition(feuille);
    const ws = wb.addWorksheet(d.nom, { views: [{ state: 'frozen', ySplit: 1 }] });
    const entete = ws.addRow(d.colonnes.map((col) => libelleColonne(col.cle, c.langue)));
    entete.font = { bold: true };
    const derniere = lignes.length + 1 + LIGNES_LIBRES;
    d.colonnes.forEach((col, i) => {
      const colonne = ws.getColumn(i + 1);
      colonne.width = Math.max(14, libelleColonne(col.cle, c.langue).length + 2);
      const couleur = col.nature === 'liste' && col.obligatoire ? COULEURS.obligatoire : COULEURS[col.nature];
      for (let n = 2; n <= derniere; n++) {
        const cellule = ws.getCell(n, i + 1);
        cellule.fill = remplir(col.nature === 'liste' ? COULEURS.liste : couleur);
        cellule.protection = { locked: col.nature === 'calculee' };
        if (col.cle === 'dateDebut') cellule.numFmt = 'dd/mm/yyyy';
        if (col.formule) cellule.value = { formula: col.formule(n, c.langue) };
        if (col.liste)
          cellule.dataValidation = {
            type: 'list',
            allowBlank: !col.obligatoire,
            formulae: [plage.get(col.liste)!],
            showErrorMessage: col.liste !== 'formations', // une formation créée dans le fichier n'est pas encore listée
          };
      }
    });
    lignes.forEach((l, j) => {
      d.colonnes.forEach((col, i) => {
        if (col.nature !== 'calculee' && l[col.cle] !== undefined && l[col.cle] !== null)
          ws.getCell(j + 2, i + 1).value = l[col.cle]!;
      });
    });
    entete.eachCell((cellule) => (cellule.protection = { locked: true }));
    await ws.protect('', {
      selectLockedCells: true,
      selectUnlockedCells: true,
      formatColumns: true,
      insertRows: true,
      sort: true,
      autoFilter: true,
    });
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

// ─── Lecture ───

export interface LigneLue {
  numero: number;
  valeurs: Record<string, Cellule>;
}

export interface ClasseurLu {
  versionModele: string;
  anneeId: string;
  feuilles: Map<FeuilleParametrage, LigneLue[]>;
}

const normaliser = (s: unknown) =>
  String(s ?? '')
    .trim()
    .toLowerCase();

// Structure exigée (É-27 critère 5) : Lisez-moi avec la version reconnue, et pour chaque feuille connue présente,
// les colonnes du modèle dans l'ordre (libellés français ou anglais) ; une colonne « Résultat de l'analyse »
// ajoutée par le rapport est tolérée en dernier.
export async function lireClasseurParametrage(contenu: Buffer): Promise<ClasseurLu> {
  const wb = new ExcelJS.Workbook();
  const refus = () => erreurs.regleMetier('erreurs.parametrage.structure', undefined, 'fichier');
  try {
    await wb.xlsx.load(contenu as unknown as ArrayBuffer);
  } catch {
    throw refus();
  }
  const lisezMoi = wb.getWorksheet(FEUILLE_LISEZ_MOI);
  const versionModele = String(valeurCellule(lisezMoi?.getCell('B2').value ?? null) ?? '');
  const anneeId = String(valeurCellule(lisezMoi?.getCell('B4').value ?? null) ?? '');
  if (!lisezMoi || versionModele !== VERSION_MODELE || !anneeId) throw refus();

  const feuilles = new Map<FeuilleParametrage, LigneLue[]>();
  for (const d of FEUILLES) {
    const ws = wb.getWorksheet(d.nom);
    if (!ws) continue;
    const entetes = (ws.getRow(1).values as ExcelJS.CellValue[]).slice(1).map((v) => normaliser(valeurCellule(v)));
    while (entetes.length && !entetes.at(-1)) entetes.pop();
    const attendues = (l: Langue) => d.colonnes.map((c) => normaliser(libelleColonne(c.cle, l)));
    const conforme = (l: Langue) => {
      const a = attendues(l);
      const resultat = normaliser(libelleColonne('resultat', l));
      const reste = entetes.slice(a.length);
      return (
        a.every((x, i) => entetes[i] === x) && (reste.length === 0 || (reste.length === 1 && reste[0] === resultat))
      );
    };
    if (!conforme('FR') && !conforme('EN')) throw refus();
    const lignes: LigneLue[] = [];
    ws.eachRow({ includeEmpty: false }, (row, numero) => {
      if (numero === 1) return;
      const valeurs: Record<string, Cellule> = {};
      let remplie = false;
      d.colonnes.forEach((c, i) => {
        if (c.nature === 'calculee') return;
        const v = valeurCellule(row.getCell(i + 1).value);
        valeurs[c.cle] = v;
        if (v !== null) remplie = true;
      });
      if (remplie) lignes.push({ numero, valeurs });
    });
    feuilles.set(d.feuille, lignes);
  }
  return { versionModele, anneeId, feuilles };
}

// Rapport (É-27 « Télécharger le rapport ») : le classeur d'origine avec la colonne « Résultat de l'analyse ».
export async function annoterClasseur(
  contenu: Buffer,
  resultats: Map<string, Map<number, string>>, // nom de l'onglet → numéro de ligne → texte
  langue: Langue,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(contenu as unknown as ArrayBuffer);
  for (const [nom, lignes] of resultats) {
    const ws = wb.getWorksheet(nom);
    if (!ws) continue;
    ws.unprotect();
    const d = FEUILLES.find((f) => f.nom === nom)!;
    const col = d.colonnes.length + 1;
    ws.getCell(1, col).value = libelleColonne('resultat', langue);
    ws.getCell(1, col).font = { bold: true };
    ws.getColumn(col).width = 60;
    for (const [n, texte] of lignes) ws.getCell(n, col).value = texte;
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
