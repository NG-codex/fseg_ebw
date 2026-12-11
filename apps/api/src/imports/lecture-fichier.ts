// Lecture d'un fichier d'import (É-05) : classeur Excel (.xlsx, première feuille) ou CSV (séparateur « ; » ou
// « , »). La ligne d'en-têtes est la première ligne qui porte au moins deux cellules remplies (un titre au-dessus
// du tableau est ignoré). Aucune macro n'est exécutée : ExcelJS ne lit que les valeurs (dossier § 9, Entrées).
import { Readable } from 'node:stream';
import ExcelJS from 'exceljs';
import { erreurs } from '../commun/erreurs.js';

export type Cellule = string | number | Date | null;

export interface Classeur {
  entetes: string[];
  lignes: { numero: number; cellules: Cellule[] }[]; // numéro de la ligne dans le fichier (comme Excel l'affiche)
}

export function valeurCellule(v: ExcelJS.CellValue): Cellule {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v;
  if (typeof v === 'number' || typeof v === 'string') return typeof v === 'string' ? v.trim() || null : v;
  if (typeof v === 'boolean') return v ? 'OUI' : 'NON';
  if (typeof v === 'object') {
    if ('result' in v) return valeurCellule(v.result as ExcelJS.CellValue); // formule : sa valeur calculée
    if ('richText' in v)
      return (
        v.richText
          .map((t) => t.text)
          .join('')
          .trim() || null
      );
    if ('text' in v) return String(v.text).trim() || null; // lien hypertexte
  }
  return String(v as unknown).trim() || null;
}

export async function lireClasseur(contenu: Buffer, nomFichier: string): Promise<Classeur> {
  const classeur = new ExcelJS.Workbook();
  try {
    if (/\.csv$/i.test(nomFichier)) {
      const texte = contenu.toString('utf8').replace(/^\uFEFF/, '');
      const delimiter =
        (texte.split('\n')[0] ?? '').split(';').length > (texte.split('\n')[0] ?? '').split(',').length ? ';' : ',';
      await classeur.csv.read(Readable.from(texte), { parserOptions: { delimiter } });
    } else if (/\.xlsx$/i.test(nomFichier)) {
      await classeur.xlsx.load(contenu as unknown as ArrayBuffer);
    } else {
      throw erreurs.regleMetier('erreurs.imports.formatFichier', undefined, 'fichier');
    }
  } catch (e) {
    if (e instanceof Error && 'statut' in e) throw e;
    throw erreurs.regleMetier('erreurs.imports.fichierIlisible', undefined, 'fichier');
  }
  const feuille = classeur.worksheets[0];
  if (!feuille) throw erreurs.regleMetier('erreurs.imports.fichierVide', undefined, 'fichier');

  const brutes: { numero: number; cellules: Cellule[] }[] = [];
  feuille.eachRow({ includeEmpty: false }, (ligne, numero) => {
    const valeurs = ligne.values as ExcelJS.CellValue[]; // indice 0 inutilisé par ExcelJS
    brutes.push({ numero, cellules: valeurs.slice(1).map(valeurCellule) });
  });
  const indexEntetes = brutes.findIndex((l) => l.cellules.filter((c) => c !== null).length >= 2);
  if (indexEntetes < 0) throw erreurs.regleMetier('erreurs.imports.fichierVide', undefined, 'fichier');
  const entetes = brutes[indexEntetes]!.cellules.map((c) => (c === null ? '' : String(c)));
  const lignes = brutes
    .slice(indexEntetes + 1)
    .filter((l) => l.cellules.some((c) => c !== null))
    .map((l) => ({ numero: l.numero, cellules: entetes.map((_, i) => l.cellules[i] ?? null) }));
  return { entetes, lignes };
}

// Texte d'une cellule, sans espaces superflus ; null si vide.
export function texte(c: Cellule | undefined): string | null {
  if (c === null || c === undefined) return null;
  if (c instanceof Date) return c.toISOString().slice(0, 10);
  const t = String(c).replace(/\s+/g, ' ').trim();
  return t || null;
}

// Date d'une cellule : date Excel, ou texte JJ/MM/AAAA (ou JJ-MM-AAAA, AAAA-MM-JJ). null si vide ; undefined si illisible.
export function lireDate(c: Cellule | undefined): Date | null | undefined {
  if (c === null || c === undefined || c === '') return null;
  if (c instanceof Date)
    return Number.isNaN(c.getTime())
      ? undefined
      : new Date(Date.UTC(c.getUTCFullYear(), c.getUTCMonth(), c.getUTCDate()));
  if (typeof c === 'number') return new Date(Date.UTC(1899, 11, 30) + Math.round(c) * 86_400_000); // numéro de série Excel
  const t = String(c).trim();
  let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  if (m) return dateValide(+m[3]!, +m[2]!, +m[1]!);
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return dateValide(+m[1]!, +m[2]!, +m[3]!);
  return undefined;
}

function dateValide(annee: number, mois: number, jour: number): Date | undefined {
  const d = new Date(Date.UTC(annee, mois - 1, jour));
  return d.getUTCFullYear() === annee && d.getUTCMonth() === mois - 1 && d.getUTCDate() === jour ? d : undefined;
}

// Montant en FCFA entiers : « 25 000 », « 25000 », « 25.000 », « 25 000 FCFA ». null si vide ; undefined si illisible.
export function lireMontant(c: Cellule | undefined): number | null | undefined {
  if (c === null || c === undefined || c === '') return null;
  if (typeof c === 'number') return Number.isInteger(c) && c >= 0 ? c : undefined;
  const t = String(c)
    .replace(/fcfa|f\b/gi, '')
    .replace(/[\s\u00a0.]/g, '')
    .trim();
  if (!t) return null;
  return /^\d+$/.test(t) ? Number.parseInt(t, 10) : undefined;
}
