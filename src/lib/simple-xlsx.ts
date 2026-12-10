import { crc32 } from "node:zlib";

/*
 * Gerador mínimo de planilha .xlsx, sem dependência: abas com células de
 * texto ou número, estilos (fonte, preenchimento, borda, alinhamento e
 * formato de número), células mescladas, largura de colunas, altura de
 * linhas, imagens JPEG ancoradas numa célula e links. O arquivo é um ZIP sem
 * compressão ("store"), como o `zip-stream`. Usado pela folha do pedido
 * (docs/ORDER_SIGNATURE.md, seção 2f).
 */

export interface XlsxStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  size?: number;
  /** Cor da fonte, "RRGGBB". */
  color?: string;
  /** Preenchimento, "RRGGBB". */
  fill?: string;
  border?: boolean;
  h?: "left" | "center" | "right";
  v?: "top" | "center" | "bottom";
  wrap?: boolean;
  /** Formato de número do Excel ("0.000", "#,##0"...). */
  format?: string;
}

export type XlsxValue = string | number | null | undefined;

export interface XlsxCell {
  value: XlsxValue;
  style?: XlsxStyle;
}

export interface XlsxImage {
  /** Linha e coluna da célula (do zero) onde a imagem começa. */
  row: number;
  col: number;
  /** Área disponível (colunas e linhas a partir da célula). */
  cols?: number;
  rows?: number;
  jpeg: { bytes: Uint8Array; width: number; height: number };
}

export interface XlsxSheet {
  name: string;
  /** Largura de cada coluna, em caracteres. */
  widths?: number[];
  /** Altura (pontos) por linha, do zero. */
  heights?: Record<number, number>;
  cells: Map<string, XlsxCell>;
  merges: string[];
  images: XlsxImage[];
  links: Array<{ ref: string; url: string }>;
  landscape?: boolean;
  /** Encaixar a largura numa página na impressão (padrão: não, 100%). */
  fitToWidth?: boolean;
  /** Margens da página, em polegadas (padrão 0.3). */
  margin?: number;
}

/** Referência A1 a partir de linha e coluna do zero. */
export function cellRef(row: number, col: number): string {
  let c = col + 1;
  let letters = "";
  while (c > 0) {
    const m = (c - 1) % 26;
    letters = String.fromCharCode(65 + m) + letters;
    c = Math.floor((c - 1) / 26);
  }
  return `${letters}${row + 1}`;
}

/** Aba vazia, para preencher com `put`, `merge`, `image` e `link`. */
export function xlsxSheet(name: string, landscape = false): XlsxSheet {
  return {
    name,
    cells: new Map(),
    merges: [],
    images: [],
    links: [],
    heights: {},
    landscape,
  };
}

export function put(
  sheet: XlsxSheet,
  row: number,
  col: number,
  value: XlsxValue,
  style?: XlsxStyle,
) {
  sheet.cells.set(`${row}:${col}`, { value, style });
}

/**
 * Mescla o retângulo e aplica o estilo em todas as células dele (a borda do
 * quadro mesclado só aparece inteira assim).
 */
export function merge(
  sheet: XlsxSheet,
  row: number,
  col: number,
  rows: number,
  cols: number,
  value: XlsxValue,
  style?: XlsxStyle,
) {
  for (let r = row; r < row + rows; r++)
    for (let c = col; c < col + cols; c++)
      put(sheet, r, c, r === row && c === col ? value : null, style);
  if (rows > 1 || cols > 1)
    sheet.merges.push(
      `${cellRef(row, col)}:${cellRef(row + rows - 1, col + cols - 1)}`,
    );
}

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    // Caracteres de controle não valem em XML.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

/* ------------------------------------------------------------------ */
/* Estilos                                                             */
/* ------------------------------------------------------------------ */

class Styles {
  fonts: string[] = ['<font><sz val="10"/><name val="Arial"/></font>'];
  fills: string[] = [
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
  ];
  borders: string[] = [
    "<border><left/><right/><top/><bottom/><diagonal/></border>",
  ];
  formats: string[] = [];
  xfs: string[] = [
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
  ];
  private index = new Map<string, number>();

  private add(list: string[], xml: string) {
    const i = list.indexOf(xml);
    if (i >= 0) return i;
    list.push(xml);
    return list.length - 1;
  }

  id(style: XlsxStyle | undefined): number {
    if (!style) return 0;
    const key = JSON.stringify(style);
    const known = this.index.get(key);
    if (known !== undefined) return known;
    const font = this.add(
      this.fonts,
      `<font>${style.bold ? "<b/>" : ""}${style.italic ? "<i/>" : ""}${
        style.underline ? "<u/>" : ""
      }<sz val="${style.size ?? 10}"/>${
        style.color ? `<color rgb="FF${style.color}"/>` : ""
      }<name val="Arial"/></font>`,
    );
    const fill = style.fill
      ? this.add(
          this.fills,
          `<fill><patternFill patternType="solid"><fgColor rgb="FF${style.fill}"/><bgColor indexed="64"/></patternFill></fill>`,
        )
      : 0;
    const thin = '<color auto="1"/>';
    const border = style.border
      ? this.add(
          this.borders,
          `<border><left style="thin">${thin}</left><right style="thin">${thin}</right><top style="thin">${thin}</top><bottom style="thin">${thin}</bottom><diagonal/></border>`,
        )
      : 0;
    let numFmt = 0;
    if (style.format) {
      const i = this.formats.indexOf(style.format);
      numFmt = 164 + (i >= 0 ? i : this.formats.push(style.format) - 1);
    }
    const align =
      style.h || style.v || style.wrap
        ? `<alignment${style.h ? ` horizontal="${style.h}"` : ""}${
            style.v ? ` vertical="${style.v}"` : ""
          }${style.wrap ? ' wrapText="1"' : ""}/>`
        : "";
    this.xfs.push(
      `<xf numFmtId="${numFmt}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0"${
        numFmt ? ' applyNumberFormat="1"' : ""
      }${font ? ' applyFont="1"' : ""}${fill ? ' applyFill="1"' : ""}${
        border ? ' applyBorder="1"' : ""
      }${align ? ` applyAlignment="1">${align}</xf>` : "/>"}`,
    );
    const id = this.xfs.length - 1;
    this.index.set(key, id);
    return id;
  }

  xml(): string {
    const formats = this.formats.length
      ? `<numFmts count="${this.formats.length}">${this.formats
          .map(
            (f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(f)}"/>`,
          )
          .join("")}</numFmts>`
      : "";
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${formats}<fonts count="${this.fonts.length}">${this.fonts.join("")}</fonts><fills count="${this.fills.length}">${this.fills.join("")}</fills><borders count="${this.borders.length}">${this.borders.join("")}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${this.xfs.length}">${this.xfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  }
}

/* ------------------------------------------------------------------ */
/* Medidas (para encaixar as imagens nas células)                      */
/* ------------------------------------------------------------------ */

const EMU_PX = 9525;
const DEFAULT_WIDTH = 9.14;
const DEFAULT_HEIGHT = 15;
const colPx = (w: number) => Math.trunc(w * 7 + 5);
const rowPx = (pt: number) => Math.round((pt * 96) / 72);

/* ------------------------------------------------------------------ */
/* Aba                                                                 */
/* ------------------------------------------------------------------ */

function sheetXml(
  sheet: XlsxSheet,
  styles: Styles,
  drawingRid: string | null,
  linkRids: string[],
): string {
  const rows = new Map<number, Array<[number, XlsxCell]>>();
  for (const [key, cell] of sheet.cells) {
    const [r, c] = key.split(":").map(Number);
    if (!rows.has(r)) rows.set(r, []);
    rows.get(r)!.push([c, cell]);
  }
  for (const r of Object.keys(sheet.heights ?? {}).map(Number))
    if (!rows.has(r)) rows.set(r, []);
  const data = [...rows.keys()]
    .sort((a, b) => a - b)
    .map((r) => {
      const height = sheet.heights?.[r];
      const cells = rows
        .get(r)!
        .sort((a, b) => a[0] - b[0])
        .map(([c, cell]) => {
          const ref = cellRef(r, c);
          const s = styles.id(cell.style);
          const sAttr = s ? ` s="${s}"` : "";
          const v = cell.value;
          if (v === null || v === undefined || v === "")
            return `<c r="${ref}"${sAttr}/>`;
          if (typeof v === "number" && Number.isFinite(v))
            return `<c r="${ref}"${sAttr}><v>${v}</v></c>`;
          return `<c r="${ref}"${sAttr} t="inlineStr"><is><t xml:space="preserve">${esc(String(v))}</t></is></c>`;
        })
        .join("");
      return `<row r="${r + 1}"${
        height ? ` ht="${height}" customHeight="1"` : ""
      }>${cells}</row>`;
    })
    .join("");
  const margin = sheet.margin ?? 0.3;
  const cols = sheet.widths?.length
    ? `<cols>${sheet.widths
        .map(
          (w, i) =>
            `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`,
        )
        .join("")}</cols>`
    : "";
  const merges = sheet.merges.length
    ? `<mergeCells count="${sheet.merges.length}">${sheet.merges
        .map((m) => `<mergeCell ref="${m}"/>`)
        .join("")}</mergeCells>`
    : "";
  const links = sheet.links.length
    ? `<hyperlinks>${sheet.links
        .map((l, i) => `<hyperlink ref="${l.ref}" r:id="${linkRids[i]}"/>`)
        .join("")}</hyperlinks>`
    : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${
    sheet.fitToWidth ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : ""
  }<sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="${DEFAULT_HEIGHT}"/>${cols}<sheetData>${data}</sheetData>${merges}${links}<pageMargins left="${margin}" right="${margin}" top="${margin}" bottom="${margin}" header="0" footer="0"/><pageSetup paperSize="9" orientation="${
    sheet.landscape ? "landscape" : "portrait"
  }"${sheet.fitToWidth ? ' fitToWidth="1" fitToHeight="0"' : ""}/>${
    drawingRid ? `<drawing r:id="${drawingRid}"/>` : ""
  }</worksheet>`;
}

function drawingXml(sheet: XlsxSheet): string {
  const widthOf = (c: number) => colPx(sheet.widths?.[c] ?? DEFAULT_WIDTH);
  const heightOf = (r: number) => rowPx(sheet.heights?.[r] ?? DEFAULT_HEIGHT);
  const anchors = sheet.images
    .map((img, i) => {
      // Área da imagem: as colunas e linhas pedidas; a foto cabe inteira,
      // centrada, com 4 px de folga.
      let w = 0;
      for (let c = img.col; c < img.col + (img.cols ?? 1); c++) w += widthOf(c);
      let h = 0;
      for (let r = img.row; r < img.row + (img.rows ?? 1); r++)
        h += heightOf(r);
      const scale = Math.min(
        (w - 8) / img.jpeg.width,
        (h - 8) / img.jpeg.height,
      );
      const pw = Math.max(1, Math.round(img.jpeg.width * scale));
      const ph = Math.max(1, Math.round(img.jpeg.height * scale));
      // O deslocamento só vale dentro da primeira célula: a sobra vai lá.
      const offX = Math.min(Math.round((w - pw) / 2), widthOf(img.col) - 1);
      const offY = Math.min(Math.round((h - ph) / 2), heightOf(img.row) - 1);
      return `<xdr:oneCellAnchor><xdr:from><xdr:col>${img.col}</xdr:col><xdr:colOff>${
        Math.max(0, offX) * EMU_PX
      }</xdr:colOff><xdr:row>${img.row}</xdr:row><xdr:rowOff>${
        Math.max(0, offY) * EMU_PX
      }</xdr:rowOff></xdr:from><xdr:ext cx="${pw * EMU_PX}" cy="${
        ph * EMU_PX
      }"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${i + 2}" name="Picture ${
        i + 1
      }"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${
        i + 1
      }"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${
        pw * EMU_PX
      }" cy="${ph * EMU_PX}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${anchors}</xdr:wsDr>`;
}

/* ------------------------------------------------------------------ */
/* ZIP                                                                 */
/* ------------------------------------------------------------------ */

const enc = new TextEncoder();

function zip(files: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = enc.encode(file.name);
    const crc = crc32(file.data) >>> 0;
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(8, 0, true);
    local.setUint16(10, 0, true);
    local.setUint16(12, 0x21, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, file.data.length, true);
    local.setUint32(22, file.data.length, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    parts.push(new Uint8Array(local.buffer), name, file.data);
    const dir = new DataView(new ArrayBuffer(46));
    dir.setUint32(0, 0x02014b50, true);
    dir.setUint16(4, 20, true);
    dir.setUint16(6, 20, true);
    dir.setUint16(8, 0x0800, true);
    dir.setUint16(10, 0, true);
    dir.setUint16(12, 0, true);
    dir.setUint16(14, 0x21, true);
    dir.setUint32(16, crc, true);
    dir.setUint32(20, file.data.length, true);
    dir.setUint32(24, file.data.length, true);
    dir.setUint16(28, name.length, true);
    dir.setUint32(42, offset, true);
    central.push(new Uint8Array(dir.buffer), name);
    offset += 30 + name.length + file.data.length;
  }
  const centralSize = central.reduce((a, b) => a + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
  let at = 0;
  for (const p of all) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Pasta de trabalho                                                   */
/* ------------------------------------------------------------------ */

/** Nome de aba válido no Excel (até 31 caracteres, sem []:*?/\). */
const sheetName = (name: string) =>
  name.replace(/[[\]:*?/\\]/g, " ").slice(0, 31) || "Sheet";

export function buildXlsx(sheets: XlsxSheet[]): Uint8Array {
  const styles = new Styles();
  const files: Array<{ name: string; data: Uint8Array }> = [];
  const text = (name: string, xml: string) =>
    files.push({ name, data: enc.encode(xml) });
  const REL =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  let imageCount = 0;
  let drawingCount = 0;
  const overrides: string[] = [];

  sheets.forEach((sheet, si) => {
    const n = si + 1;
    const rels: string[] = [];
    let drawingRid: string | null = null;
    if (sheet.images.length) {
      drawingCount++;
      const d = drawingCount;
      drawingRid = `rId${rels.length + 1}`;
      rels.push(
        `<Relationship Id="${drawingRid}" Type="${REL}/drawing" Target="../drawings/drawing${d}.xml"/>`,
      );
      text(`xl/drawings/drawing${d}.xml`, drawingXml(sheet));
      const imgRels = sheet.images.map((img, i) => {
        imageCount++;
        files.push({
          name: `xl/media/image${imageCount}.jpeg`,
          data: img.jpeg.bytes,
        });
        return `<Relationship Id="rId${i + 1}" Type="${REL}/image" Target="../media/image${imageCount}.jpeg"/>`;
      });
      text(
        `xl/drawings/_rels/drawing${d}.xml.rels`,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${imgRels.join("")}</Relationships>`,
      );
      overrides.push(
        `<Override PartName="/xl/drawings/drawing${d}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`,
      );
    }
    const linkRids = sheet.links.map((l) => {
      const rid = `rId${rels.length + 1}`;
      rels.push(
        `<Relationship Id="${rid}" Type="${REL}/hyperlink" Target="${esc(l.url)}" TargetMode="External"/>`,
      );
      return rid;
    });
    text(
      `xl/worksheets/sheet${n}.xml`,
      sheetXml(sheet, styles, drawingRid, linkRids),
    );
    if (rels.length)
      text(
        `xl/worksheets/_rels/sheet${n}.xml.rels`,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join("")}</Relationships>`,
      );
    overrides.push(
      `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    );
  });

  text(
    "xl/workbook.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}"><bookViews><workbookView/></bookViews><sheets>${sheets
      .map(
        (s, i) =>
          `<sheet name="${esc(sheetName(s.name))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
      )
      .join("")}</sheets></workbook>`,
  );
  text(
    "xl/_rels/workbook.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
      )
      .join(
        "",
      )}<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
  );
  // Os estilos por último: só aqui todos os usados estão registrados.
  text("xl/styles.xml", styles.xml());
  text(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  );
  text(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${overrides.join("")}</Types>`,
  );
  // [Content_Types].xml primeiro no arquivo, como o Excel grava.
  const ct = files.pop()!;
  return zip([ct, ...files]);
}
