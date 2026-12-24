// Export Excel des listes (É-17, ExcelJS) : mêmes colonnes dans le même ordre que le PDF, cartouche en lignes de tête,
// nombres en nombres et dates en dates (contrat de l'interface, fiche des listes § 2). Une feuille par partie du
// document (ex. autorisés et non autorisés). L'identité de l'établissement vient de sa version en vigueur.
import ExcelJS from 'exceljs';
import type { DocumentListe } from './gabarits.js';

// Statut (« DOCUMENT PROVISOIRE » ou « DOCUMENT DÉFINITIF ») et référence du document : une ligne sous le titre de chaque
// feuille, et le pied de page de chaque feuille imprimée (DA-82).
export interface IdentiteDocument {
  statut: string;
  reference: string;
}

export async function classeurListe(
  doc: DocumentListe,
  etablissement: string[],
  identite: IdentiteDocument,
): Promise<Buffer> {
  const classeur = new ExcelJS.Workbook();
  const noms = new Set<string>();
  for (const s of doc.sections) {
    // Nom de feuille unique, 31 caractères au plus (règle d'Excel).
    let nom = s.feuille.slice(0, 31);
    for (let n = 2; noms.has(nom); n += 1) nom = `${s.feuille.slice(0, 26)} (${n})`;
    noms.add(nom);
    const f = classeur.addWorksheet(nom, {
      pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });
    for (const l of etablissement) f.addRow([l]).font = { bold: true };
    f.addRow([doc.titre]).font = { bold: true, size: 13 };
    const mention = `${identite.statut} · ${identite.reference}`;
    f.addRow([mention]).font = { bold: true };
    f.headerFooter.oddFooter = `&L${mention.replace(/&/g, '&&')}&R&P / &N`;
    if (s.titre) f.addRow([s.titre]).font = { bold: true };
    for (const c of [...doc.cartouche, ...(s.cartouche ?? [])]) f.addRow([c.libelle, c.valeur]);
    f.addRow([doc.dateEdition]);
    f.addRow([]);
    // Colonne d'un groupe (PV de synthèse : « Semestre 1 », « Année ») : le groupe précède le libellé.
    const entete = f.addRow(s.colonnes.map((c) => (c.groupe ? `${c.groupe} - ${c.libelle}` : c.libelle)));
    entete.font = { bold: true };
    entete.eachCell((cellule) => {
      cellule.border = {
        top: { style: 'thin' },
        bottom: { style: 'thin' },
        left: { style: 'thin' },
        right: { style: 'thin' },
      };
    });
    const premiere = entete.number;
    for (const l of s.lignes) f.addRow(l);
    s.colonnes.forEach((c, i) => {
      const col = f.getColumn(i + 1);
      col.width = c.type === 'texte' || !c.type ? 22 : 14;
      if (c.type === 'montant') col.numFmt = '#,##0';
      if (c.type === 'note') col.numFmt = '0.00';
      if (c.type === 'date') col.numFmt = 'dd/mm/yyyy';
    });
    f.getColumn(1).width = 8;
    if (s.lignes.length)
      f.autoFilter = {
        from: { row: premiere, column: 1 },
        to: { row: premiere + s.lignes.length, column: s.colonnes.length },
      };
    f.views = [{ state: 'frozen', ySplit: premiere }];
    f.pageSetup.printTitlesRow = `${premiere}:${premiere}`;
    f.addRow([]);
    for (const r of s.resume) f.addRow([r]).font = { bold: true };
  }
  return Buffer.from(await classeur.xlsx.writeBuffer());
}
