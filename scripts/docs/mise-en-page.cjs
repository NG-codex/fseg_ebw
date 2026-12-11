// Mise en page des documents du projet (Word) : page de garde aux deux logos, en-têtes, pieds de page, tableaux,
// listes, images. Utilisé par `pnpm docs:dossier` ; peut aussi servir seul : node mise-en-page.cjs config.json
// Format d'entrée : Markdown simplifié (titres #, ##, ###, ####, tableaux, listes, **gras**, `code`) et lignes
// « @@IMG chemin largeur hauteur [légende] » pour les images.
const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, AlignmentType,
  WidthType, ShadingType, BorderStyle, LevelFormat, Header, Footer, PageNumber, PageBreak,
  HeadingLevel, VerticalAlign,
} = require("docx");

const BLUE = "0B3D6E", GREY = "555555", FONT = "Arial";
const TOTAL = 9638; // 17 cm in DXA
const CFG = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const md = fs.readFileSync(CFG.md, "utf8").split("\n");
const LOGOS = CFG.logos || { gauche: "logo_cenadi2.png", droite: "logo_fseg.png" };

function runs(text, opts = {}) {
  const out = [];
  text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).forEach((p) => {
    if (!p) return;
    const b = p.startsWith("**"), c = p.startsWith("`");
    out.push(new TextRun({ text: b ? p.slice(2, -2) : c ? p.slice(1, -1) : p, bold: b || opts.bold, font: c ? "Courier New" : FONT, size: opts.size || 24, color: opts.color }));
  });
  return out;
}

const border = { style: BorderStyle.SINGLE, size: 4, color: "9AA5B1" };
const borders = { top: border, bottom: border, left: border, right: border };

function table(rows) {
  const ncol = rows[0].length;
  const mins = [], weights = [];
  for (let i = 0; i < ncol; i++) {
    const col = rows.map((r) => (r[i] || "").replace(/\*\*/g, ""));
    const longest = Math.max(...col.join(" ").split(/\s+/).map((w) => w.length), 2);
    mins.push(longest * 105 + 220);
    const body = col.slice(1);
    const avg = body.reduce((a, c) => a + c.length, 0) / Math.max(body.length, 1);
    weights.push(body.every((c) => !c) ? -1 : Math.max(avg, 4));
  }
  const maxW = Math.max(...weights);
  for (let k = 0; k < weights.length; k++) if (weights[k] < 0) weights[k] = Math.max(14, maxW * 0.9);
  let widths;
  const rest = TOTAL - mins.reduce((a, b) => a + b, 0);
  if (rest < 0) widths = mins.map((m) => Math.floor((TOTAL * m) / mins.reduce((a, b) => a + b, 0)));
  else { const ws = weights.reduce((a, b) => a + b, 0); widths = mins.map((m, i) => Math.floor(m + (rest * weights[i]) / ws)); }
  widths[widths.length - 1] += TOTAL - widths.reduce((a, b) => a + b, 0);
  return new Table({
    width: { size: TOTAL, type: WidthType.DXA },
    columnWidths: widths,
    rows: rows.map((r, ri) => new TableRow({
      tableHeader: ri === 0,
      cantSplit: true,
      children: widths.map((w, ci) => new TableCell({
        width: { size: w, type: WidthType.DXA },
        borders,
        shading: ri === 0 ? { fill: BLUE, type: ShadingType.CLEAR, color: "auto" } : (ri % 2 === 0 ? { fill: "F2F5F9", type: ShadingType.CLEAR, color: "auto" } : undefined),
        margins: { top: 50, bottom: 50, left: 80, right: 80 },
        children: [new Paragraph({ children: runs(r[ci] || "", { size: 24, bold: ri === 0, color: ri === 0 ? "FFFFFF" : undefined }) })],
      })),
    })),
  });
}

const body = [];
let numInst = 0;
let i = 0;
while (i < md.length) {
  const ln = md[i].trimEnd();
  if (!ln) { i++; continue; }
  if (ln.startsWith("@@IMG ")) {
    const [, p, w, h, ...leg] = ln.split(" ");
    const type = /\.jpe?g$/i.test(p) ? "jpg" : "png";
    body.push(new Paragraph({ alignment: AlignmentType.CENTER, keepNext: leg.length > 0, spacing: { before: 120, after: leg.length ? 40 : 120 }, children: [new ImageRun({ type, data: fs.readFileSync(p), transformation: { width: Number(w), height: Number(h) } })] }));
    if (leg.length) body.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 140 }, children: [new TextRun({ text: leg.join(" "), font: FONT, italics: true, size: 20, color: GREY })] }));
    i++; continue;
  }
  if (ln.startsWith("```") && ln.trim() !== "```latex") {
    i++;
    while (i < md.length && !md[i].startsWith("```")) {
      body.push(new Paragraph({ spacing: { after: 0 }, shading: { fill: "F2F4F7", type: ShadingType.CLEAR, color: "auto" }, indent: { left: 200, right: 200 }, children: [new TextRun({ text: md[i] || " ", font: "Courier New", size: 18 })] }));
      i++;
    }
    i++; body.push(new Paragraph({ spacing: { after: 100 }, children: [] }));
    continue;
  }
  if (ln.startsWith("```")) {
    const src = [];
    i++;
    while (i < md.length && !md[i].startsWith("```")) { src.push(md[i]); i++; }
    i++;
    let t = src.join(" ").replace(/\\text\{([^}]*)\}_\{([^}]*)\}/g, "$1 ($2)").replace(/\\text\{([^}]*)\}/g, "$1")
      .replace(/\\times/g, "×").replace(/\{,\}/g, ",").replace(/\s+/g, " ").trim();
    body.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 80 }, children: [new TextRun({ text: t, font: "Cambria Math", italics: true, size: 24 })] }));
    continue;
  }
  if (ln.startsWith("#### ")) { body.push(new Paragraph({ style: "Heading3", children: [new TextRun(ln.slice(5))] })); i++; continue; }
  if (ln.startsWith("# ")) { body.push(new Paragraph({ style: "Livre", pageBreakBefore: true, children: [new TextRun(ln.slice(2))] })); i++; continue; }
  if (ln.startsWith("### ")) { body.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(ln.slice(4))] })); i++; continue; }
  if (ln.startsWith("## ")) { body.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(ln.slice(3))] })); i++; continue; }
  if (ln.startsWith("|")) {
    const rows = [];
    while (i < md.length && md[i].startsWith("|")) {
      const cells = md[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      if (!cells.every((c) => /^[-: ]*$/.test(c))) rows.push(cells);
      i++;
    }
    body.push(table(rows), new Paragraph({ spacing: { after: 80 }, children: [] }));
    if (!md.slice(i).some((x) => x.trim())) body.pop();
    continue;
  }
  let m;
  if ((m = ln.match(/^- \[ \] (.*)/))) { body.push(new Paragraph({ numbering: { reference: "check", level: 0 }, children: runs(m[1]) })); i++; continue; }
  if (ln.startsWith("- ")) { body.push(new Paragraph({ numbering: { reference: "bul", level: 0 }, children: runs(ln.slice(2)) })); i++; continue; }
  if ((m = ln.match(/^\d+\. (.*)/))) { const prevLine = md.slice(0, i).reverse().find((x) => x.trim()) || ""; if (!/^\d+\. /.test(prevLine)) numInst++; body.push(new Paragraph({ numbering: { reference: "num", level: 0, instance: numInst }, children: runs(m[1]) })); i++; continue; }
  const label = /^\*\*[^*]+\*\*( \(.*\))?( :)?$/.test(ln);
  const prevIsHeading = body.length && body[body.length - 1] instanceof Paragraph && md.slice(0, i).reverse().find((x) => x.trim()) .startsWith("## ");
  body.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, keepNext: label || prevIsHeading, spacing: { after: 100 }, children: runs(ln) }));
  i++;
}

// Cover
const c = (text, o = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: o.after || 0 }, children: [new TextRun({ text, font: FONT, bold: o.bold, size: o.size || 16, color: o.color || GREY, italics: o.italics })] });
const nob = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: nob, bottom: nob, left: nob, right: nob };
const logoCell = (img, w, h, lines) => new TableCell({
  width: { size: 4000, type: WidthType.DXA }, borders: noBorders, verticalAlign: VerticalAlign.BOTTOM,
  children: [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new ImageRun({ type: "png", data: fs.readFileSync(img), transformation: { width: w, height: h } })] }),
    ...lines.map((l) => c(l, { bold: true, size: 15 }))],
});
const cover = [
  new Table({
    width: { size: TOTAL, type: WidthType.DXA }, columnWidths: [4000, 1638, 4000],
    rows: [new TableRow({ children: [
      logoCell(LOGOS.gauche, 105, 131, ["MINISTÈRE DES FINANCES", "CENTRE NATIONAL DE DÉVELOPPEMENT", "DE L'INFORMATIQUE (CENADI)", "Division de l'Exploitation et des Logiciels"]),
      new TableCell({ width: { size: 1638, type: WidthType.DXA }, borders: noBorders, children: [new Paragraph({ children: [] })] }),
      logoCell(LOGOS.droite, 130, 119, ["UNIVERSITÉ D'EBOLOWA", "Faculté des Sciences Économiques", "et de Gestion (FSEG)"]),
    ] })],
  }),
  new Paragraph({ spacing: { before: 1800, after: 300 }, border: { bottom: { style: BorderStyle.SINGLE, size: 18, color: BLUE, space: 1 } }, children: [] }),
  ...CFG.title.map((t) => c(t, { bold: true, size: CFG.titleSize || 56, color: BLUE, after: 60 })),
  new Paragraph({ spacing: { after: 180 }, children: [] }),
  c("Projet de développement de l'application web", { size: 28, color: "333333" }),
  c("de gestion académique de la Faculté des Sciences", { size: 28, color: "333333" }),
  c("Économiques et de Gestion (FSEG)", { size: 28, color: "333333", after: 300 }),
  new Paragraph({ spacing: { after: 1300 }, border: { bottom: { style: BorderStyle.SINGLE, size: 18, color: BLUE, space: 1 } }, children: [] }),
];
const info = CFG.info;
const ib = { style: BorderStyle.SINGLE, size: 4, color: "C8D0DA" };
cover.push(new Table({
  width: { size: 7938, type: WidthType.DXA }, columnWidths: [2268, 5670], alignment: AlignmentType.CENTER,
  rows: info.map(([k, v]) => new TableRow({ children: [
    new TableCell({ width: { size: 2268, type: WidthType.DXA }, borders: { top: ib, bottom: ib, left: ib, right: ib }, shading: { fill: "EEF2F7", type: ShadingType.CLEAR, color: "auto" }, margins: { top: 70, bottom: 70, left: 120, right: 80 }, children: [new Paragraph({ children: [new TextRun({ text: k, bold: true, font: FONT, size: 22, color: BLUE })] })] }),
    new TableCell({ width: { size: 5670, type: WidthType.DXA }, borders: { top: ib, bottom: ib, left: ib, right: ib }, margins: { top: 70, bottom: 70, left: 120, right: 80 }, children: [new Paragraph({ children: [new TextRun({ text: v, font: FONT, size: 22 })] })] }),
  ] })),
}));
cover.push(new Paragraph({ spacing: { before: 1300 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: CFG.lieuDate || "Yaoundé, novembre 2026", font: FONT, italics: true, size: 20, color: GREY })] }));

const small = (t) => new TextRun({ text: t, font: FONT, size: 16, color: GREY });
const doc = new Document({
  creator: "M. BOKENGUE Jeannot Constant – CENADI / DEL",
  title: CFG.header,
  styles: {
    default: { document: { run: { font: FONT, size: 24 } } },
    paragraphStyles: [{ id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
      run: { font: FONT, size: 32, bold: true, color: BLUE }, paragraph: { spacing: { before: 280, after: 140 }, keepNext: true, keepLines: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
      run: { font: FONT, size: 28, bold: true, color: "1F5F99" }, paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, keepLines: true, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
      run: { font: FONT, size: 24, bold: true, color: "1F5F99" }, paragraph: { spacing: { before: 160, after: 80 }, keepNext: true, keepLines: true, outlineLevel: 2 } },
      { id: "Livre", name: "Livre", basedOn: "Normal", next: "Normal", quickFormat: true,
      run: { font: FONT, size: 36, bold: true, color: BLUE }, paragraph: { spacing: { before: 2400, after: 400 }, alignment: AlignmentType.CENTER, keepNext: true, outlineLevel: 0 } }],
  },
  numbering: { config: [
    { reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 260 }, spacing: { after: 40 } } } }] },
    { reference: "check", levels: [{ level: 0, format: LevelFormat.BULLET, text: "☐", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 300 }, spacing: { after: 40 } }, run: { font: "Segoe UI Symbol" } } }] },
    { reference: "num", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 300 }, spacing: { after: 40 } } } }] },
  ] },
  sections: [
    { properties: { page: { margin: { top: 1000, bottom: 1000, left: 1134, right: 1134 } } }, children: cover },
    {
      properties: { page: { margin: { top: 1300, bottom: 1200, left: 1134, right: 1134 }, pageNumbers: { start: 1 } } },
      headers: { default: new Header({ children: [new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "C8D0DA", space: 4 } }, tabStops: [{ type: "right", position: TOTAL }], children: [small("CENADI / DEL\t" + CFG.header)] })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ border: { top: { style: BorderStyle.SINGLE, size: 4, color: "C8D0DA", space: 4 } }, tabStops: [{ type: "right", position: TOTAL }], children: [small((CFG.footer || "Version 0.1 – Projet soumis à validation") + "\tPage "), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: GREY })] })] }) },
      children: body,
    },
  ],
});
Packer.toBuffer(doc).then((b) => fs.writeFileSync(CFG.out, b));
