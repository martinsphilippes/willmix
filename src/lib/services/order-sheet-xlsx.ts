import type { OrderSignature } from "./order-signature";
import { WELLMIX_SIGNATURE } from "@/lib/wellmix-signature";
import "server-only";

import {
  buildXlsx,
  cellRef,
  merge,
  put,
  xlsxSheet,
  type XlsxStyle,
  type XlsxValue,
} from "@/lib/simple-xlsx";
import type { PdfJpeg } from "@/lib/simple-pdf";
import { ORDER_SHEET_LOGO } from "@/lib/order-sheet-assets";
import {
  ORDER_SHEET_ARTWORK_COLUMN,
  orderSheetCurrencySign,
  orderSheetGeneralNotes,
  orderSheetStamp,
  orderSheetValuesA,
} from "@/lib/order-sheet-layout";
import type { OrderSheet, OrderSheetItem } from "./order-sheet";

/*
 * A folha do pedido em Excel (docs/ORDER_SIGNATURE.md, seção 2f), igual à
 * planilha que o Sankhya gera (`Pedido_Compra_Planilha`, Order_117653.xls):
 * uma aba só, o cabeçalho nas linhas 1 a 13, os títulos na linha 14, uma
 * linha por item com as colunas do modelo menos a L (A a AO na planilha), a linha TOTALS, os totais de
 * valor à direita e "Comments / Observações" no pé. Mesmas larguras,
 * mesclas, fontes e formatos de número do modelo; os dados são os mesmos do
 * PDF (`buildOrderSheet`). Medidas, pesos, quantidades e valores vão como
 * número.
 */

const fromBase64 = (asset: {
  base64: string;
  width: number;
  height: number;
}): PdfJpeg => ({
  bytes: Uint8Array.from(Buffer.from(asset.base64, "base64")),
  width: asset.width,
  height: asset.height,
});

/** Coluna do modelo ("A" → 0, "AP" → 41). */
const modelCol = (letters: string) =>
  [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

/**
 * A coluna L do modelo saiu (dono, 18/12/2026): o código continua com as
 * letras do modelo e esta conta leva cada uma para a coluna da planilha
 * gerada (de M em diante, uma para a esquerda; L cai em K, o fim das mesclas
 * que iam até L).
 */
const REMOVED = modelCol("L");
const col = (letters: string) => {
  const c = modelCol(letters);
  return c >= REMOVED ? c - 1 : c;
};
/** Quantas colunas da planilha gerada uma mescla do modelo ocupa. */
const spanOf = (letter: string, span: number) =>
  col(modelEnd(letter, span)) - col(letter) + 1;
const modelEnd = (letter: string, span: number) => {
  let n = modelCol(letter) + span;
  let out = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
};

/** Larguras do modelo (caracteres), de A a AP, sem a coluna L. */
const WIDTHS = [
  5.0, 8.4, 13.4, 26.9, 13.4, 8.4, 8.4, 0.2, 8.2, 11.8, 3.4, 0.2, 0.2, 8.1,
  11.8, 20.2, 20.2, 8.4, 8.4, 8.4, 10.1, 8.4, 8.4, 8.4, 8.4, 8.4, 8.4, 8.4, 8.4,
  13.4, 8.4, 13.4, 8.4, 13.4, 8.4, 8.4, 10.1, 10.1, 8.4, 16.8, 18.0, 18.0,
].filter((_, i) => i !== REMOVED);
const COLUMNS = col("AP") + 1;

/** Alturas das linhas do cabeçalho e dos títulos (pontos), do modelo. */
const HEADER_HEIGHTS = [18, 7, 12, 6, 7, 6, 12, 1, 6, 6, 13, 1, 5, 30];

const box = (size: number, extra: XlsxStyle = {}): XlsxStyle => ({
  size,
  border: true,
  h: "left",
  v: "top",
  wrap: true,
  ...extra,
});
const label = box(9);
const small = box(7);
const strong = box(9, { bold: true, h: "center" });
// Títulos da linha 14 alinhados embaixo; a linha do item, no meio da
// célula (dono, 18/12/2026).
const title = box(7, { h: "center", v: "bottom" });
const cell = box(7, { h: "center", v: "center" });
const left = box(7, { v: "center" });
const num = (format: string, bold = false): XlsxStyle =>
  box(7, { h: "center", v: "center", format, bold });

/** Data do dia (AAAA-MM-DD) como no modelo, "15/02/2027". */
const day = (ymd: string | null) =>
  ymd && /^\d{4}-\d{2}-\d{2}/.test(ymd)
    ? `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}/${ymd.slice(0, 4)}`
    : "";

/** Texto só de dígitos vira número (o Purchase Order do Sankhya). */
const numeric = (v: string | null): XlsxValue =>
  v && /^\d+$/.test(v) ? Number(v) : (v ?? "");

type Column = [
  letter: string,
  value: XlsxValue,
  style: XlsxStyle,
  span?: number,
];

/** As colunas da linha do item, na ordem do modelo (de A a AP). */
function itemCells(item: OrderSheetItem): Column[] {
  const a = orderSheetValuesA(item);
  const m3 = num("#,##0.000");
  const cbm = num("#,##0.00000");
  return [
    ["A", item.n, box(7, { bold: true, h: "center", v: "center" })],
    ["B", item.contact, box(6, { h: "center", v: "center" })],
    ["C", "", cell],
    [
      "D",
      a[ORDER_SHEET_ARTWORK_COLUMN].replace(/\n/g, " "),
      box(8, {
        bold: true,
        h: "center",
        v: "center",
        color: "0000FF",
        underline: true,
      }),
    ],
    ["E", item.pantone, cell],
    ["F", item.factoryCode, cell],
    ["G", item.tradingCode, cell],
    ["H", item.wellmixCode, cell, 2],
    ["J", item.ean, cell],
    ["K", item.dunMaster, cell, 4],
    ["O", item.dunInner, cell],
    ["P", item.description, left],
    ["Q", item.descriptionPt, left, 2],
    ["S", item.batteries, cell],
    ["T", item.ncm, cell],
    ["U", item.li, cell],
    ["V", item.packing, cell],
    ["W", item.lengthM, m3],
    ["X", item.widthM, m3],
    ["Y", item.heightM, m3],
    ["Z", item.packLengthM, m3],
    ["AA", item.packWidthM, m3],
    ["AB", item.packHeightM, m3],
    ["AC", item.cbmCarton, cbm],
    ["AD", item.totalCbm, cbm],
    ["AE", item.netKg, m3],
    ["AF", item.totalNetKg, m3],
    ["AG", item.grossKg, m3],
    ["AH", item.totalGrossKg, m3],
    ["AI", item.piecesPerInner, num("#,##0.0")],
    ["AJ", item.piecesPerMaster, num("#,##0.0")],
    ["AK", item.masterCartons, num("#,##0.0")],
    // Em peças, só o número; outra unidade vai em texto, com a unidade.
    item.pieces
      ? ["AL", item.quantity, num("#,##0")]
      : ["AL", `${item.quantity.toLocaleString("pt-BR")} ${item.unit}`, cell],
    ["AM", item.price, num("#,##0.0000")],
    ["AN", item.total, num("#,##0.0000")],
    ["AO", item.comments, left],
    ["AP", item.factory, left],
  ];
}

/** Títulos da linha 14, como no modelo. */
const titles = (sign: string): Array<[string, string, number?]> => [
  ["A", "Item\nList\nNº"],
  ["B", "Supplier/\nFactory\nContact"],
  ["C", "Picture"],
  ["D", "Packing/Die Cut Artwork"],
  ["E", "Pantone"],
  ["F", "Supplier/\nFactory\nProduct Code"],
  ["G", "TradingCode"],
  ["H", "Wellmix Product Code", 2],
  ["J", "EAN Code"],
  ["K", "Dun Code\nMaster Carton", 4],
  ["O", "Dun Code\nInner Box"],
  ["P", "Product Description"],
  ["Q", "Portuguese Product Description", 2],
  ["S", "Any batteries?"],
  ["T", "NCM"],
  ["U", "Import authorization\nbefore shipment\n- LI"],
  ["V", "Packing"],
  ["W", "Product length\nper piece\n(meter)"],
  ["X", "Product width\nper piece\n(meter)"],
  ["Y", "Product height\nper piece\n(meter)"],
  ["Z", "Product packing\nlength\n(meter)"],
  ["AA", "Product packing\nwidth\n(meter)"],
  ["AB", "Product packing\nheight\n(meter)"],
  ["AC", "CBM\n(Master Carton)\n(meter)"],
  ["AD", "Total CBM"],
  ["AE", "Product Net\nWeight\n(KG)"],
  ["AF", "Total Order Net\nWeight\n(KG)"],
  ["AG", "Product Gross\nWeight\n(KG)"],
  ["AH", "Total Order Gross\nWeight\n(KG)"],
  ["AI", "Pieces per\nInner box"],
  ["AJ", "Pieces per\nMaster Carton"],
  ["AK", "Total Quantity\nof Master Cartons"],
  ["AL", "Total Quantity of pieces"],
  ["AM", `Price - ${sign}`],
  ["AN", `Total Value - ${sign}`],
  ["AO", "Comments /\nSpecifications"],
  ["AP", "Factory"],
];

export function renderOrderSheetXlsx(input: {
  sheet: OrderSheet;
  hash: string;
  printedBy: string | null;
  printedAt: string;
  photos?: Map<string, PdfJpeg>;
  artworkUrl?: string | null;
  /** O link de cada item (as imagens do produto, link público). */
  artworkUrlFor?: (item: OrderSheet["items"][number]) => string | null;
  /** Assinatura da Wellmix (a imagem, quando assinada pela padrão). */
  wellmix?: OrderSignature | null;
}): Uint8Array {
  const { sheet } = input;
  const h = sheet.header;
  const sign = orderSheetCurrencySign(sheet.currency);
  const ws = xlsxSheet("Pedido_Compra_Planilha", true);
  // Como o modelo: impressão em 100%, sem margem.
  ws.margin = 0;
  ws.widths = [...WIDTHS];
  HEADER_HEIGHTS.forEach((pt, r) => (ws.heights![r] = pt));
  /** Mescla pelo endereço do modelo ("D1:Q2"). */
  const area = (range: string, value: XlsxValue, style: XlsxStyle) => {
    const parse = (ref: string) => {
      const m = /^([A-Z]+)(\d+)$/.exec(ref)!;
      return [Number(m[2]) - 1, col(m[1])] as const;
    };
    const [from, to = from] = range.split(":");
    const [r0, c0] = parse(from);
    const [r1, c1] = parse(to);
    merge(ws, r0, c0, r1 - r0 + 1, c1 - c0 + 1, value, style);
  };

  /* Cabeçalho (linhas 1 a 13) --------------------------------------- */
  area("D1:Q2", h.company.toUpperCase(), box(12, { bold: true, h: "center" }));
  ws.images.push({
    row: 2,
    col: 0,
    cols: 3,
    rows: 11,
    jpeg: fromBase64(ORDER_SHEET_LOGO),
  });
  area("D3:D5", "Order Issued by:", label);
  area("E3:G5", h.issuedBy, label);
  area("D6:D9", "Date of issuance:", label);
  area("E6:G9", orderSheetStamp(h.issuedAt), label);
  area("D10:D13", "On:", label);
  area("E10:G13", orderSheetStamp(input.printedAt), label);
  area("H3:K4", "Partner:", small);
  area("M3:Q4", h.partner, small);
  area("H5:K7", "Forwarding Agent:", small);
  area("M5:Q7", h.forwardingAgent, small);
  area("I8:L10", "INCOTERM:", small);
  area("N9:Q10", h.incoterm, small);
  area("I11:L13", "Payment Condition:", small);
  area("M11:Q13", h.paymentCondition, small);
  area("U1:W1", "Date ETD:", label);
  area("X1:Z1", day(h.etd), strong);
  area("U2:W3", "Purchase Order:", label);
  area("X2:Z3", numeric(h.purchaseOrder), { ...strong, format: "#,##0" });
  area("U4:W6", "WELLMIX Number:", label);
  area("X4:Z6", h.wellmixNumber, { ...strong, format: "#,##0" });
  area("U7:W9", "Commission %:", label);
  area("X7:Z9", h.commissionPct, { ...strong, format: "#,##0.00" });
  area("U10:W11", "Lote:", label);
  area("X10:Z12", h.lot, strong);
  // A assinatura da Wellmix (dono, 18/12/2026): a imagem no alto à direita.
  if (input.wellmix?.method === "stamp") {
    area("AM1:AP1", "WELLMIX signature:", label);
    ws.images.push({
      row: 1,
      col: col("AM"),
      cols: 4,
      rows: 4,
      jpeg: fromBase64(WELLMIX_SIGNATURE),
    });
  }
  area("AM6:AN9", "Order print by:", label);
  area("AO6:AP9", input.printedBy, label);
  area("AM10:AN13", "Sent to partner on:", label);
  area("AO10:AP13", orderSheetStamp(h.sentToPartnerAt), label);

  /* Títulos (linha 14) ---------------------------------------------- */
  const HEAD = 13;
  for (const [letter, text, span = 1] of titles(sign))
    merge(ws, HEAD, col(letter), 1, spanOf(letter, span), text, title);

  /* Itens: uma linha por item --------------------------------------- */
  let row = HEAD + 1;
  for (const item of sheet.items) {
    for (const [letter, value, style, span = 1] of itemCells(item))
      merge(ws, row, col(letter), 1, spanOf(letter, span), value, style);
    const artUrl = input.artworkUrlFor?.(item) ?? input.artworkUrl;
    if (artUrl) ws.links.push({ ref: cellRef(row, col("D")), url: artUrl });
    const photo = item.photoDocumentId
      ? input.photos?.get(item.photoDocumentId)
      : null;
    if (photo) ws.images.push({ row, col: col("C"), jpeg: photo });
    ws.heights![row] = 80;
    row++;
  }

  /* Totais ---------------------------------------------------------- */
  const t = sheet.totals;
  put(ws, row, col("Q"), "TOTALS", box(7, { bold: true, h: "center" }));
  put(ws, row, col("AD"), t.cbm, num("#,##0.00000", true));
  put(ws, row, col("AF"), t.netKg, num("#,##0.000", true));
  put(ws, row, col("AH"), t.grossKg, num("#,##0.000", true));
  const values: Array<[number | null, string]> = [
    [t.value, "Total Amount:"],
    [t.commission, "Commission Value:"],
    [t.valueWithCommission, `Total Value + Commission Value - ${sign}`],
  ];
  const moneyFormat = `"${sign.replace(/"/g, "")} "#,##0.0000`;
  values.forEach(([v, text], i) => {
    // Moeda antes do valor (dono, 07/12/2026): o rótulo com a moeda à
    // esquerda e o valor à direita, como no PDF.
    put(ws, row + i, col("AO"), text, label);
    // A moeda do pedido antes do valor, pela formatação (dono, 18/12/2026):
    // a célula segue número.
    put(ws, row + i, col("AP"), v, num(moneyFormat, true));
  });
  ws.heights![row] = 20;
  ws.heights![row + 1] = 20;
  ws.heights![row + 2] = 25;
  row += 3;

  /* Comentários ----------------------------------------------------- */
  merge(
    ws,
    row,
    0,
    1,
    COLUMNS,
    "Comments / Observações:",
    box(14, { bold: true, h: "center", fill: "C0C0C0" }),
  );
  ws.heights![row] = 20;
  merge(
    ws,
    row + 1,
    0,
    1,
    COLUMNS,
    [...orderSheetGeneralNotes(sheet), `Document version: ${input.hash}`].join(
      "\n",
    ),
    box(7),
  );
  ws.heights![row + 1] = 151;

  return buildXlsx([ws]);
}
