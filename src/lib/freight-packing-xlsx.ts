import type { FreightBookingSheet, FreightPackingRow } from "@/lib/db/schema";
import { formatDate } from "@/lib/dates";
import {
  invoiceValue,
  packingTotals,
  packingValue,
} from "@/lib/freight-packing";
import type { PdfJpeg } from "@/lib/simple-pdf";
import {
  buildXlsx,
  merge,
  put,
  xlsxSheet,
  type XlsxStyle,
  type XlsxValue,
} from "@/lib/simple-xlsx";

/*
 * O packing list da Solicitação de Container em Excel (dono, 24/12/2026;
 * docs/FREIGHT_BOOKING.md, seção 9): sempre em inglês, uma linha por produto,
 * com cada variação na sua. O preço de compra nunca entra: o valor é o
 * Preço/kg do cadastro vezes o peso líquido.
 */

export interface PackingListInput {
  number: number;
  mode: "sea" | "air";
  sheet: FreightBookingSheet;
  rows: readonly FreightPackingRow[];
  bookingNumber: string | null;
  photos: ReadonlyMap<string, PdfJpeg>;
}

const HEAD = [
  "Photo",
  "Order",
  "Product code",
  "Description",
  "Variation",
  "Pieces",
  "Cartons",
  "Net weight (kg)",
  "Gross weight (kg)",
  "CBM",
  "Price/kg (USD)",
  "Value (USD)",
  "Dangerous goods",
] as const;
const WIDTHS = [12, 14, 18, 42, 20, 10, 10, 14, 14, 10, 13, 14, 14];

const CELL: XlsxStyle = { border: true, v: "center", size: 10 };
const NUMBER: XlsxStyle = { ...CELL, h: "right" };
const LABEL: XlsxStyle = { bold: true, size: 10, fill: "EFF1F5", border: true };

export function renderPackingList(input: PackingListInput): Uint8Array {
  const { sheet: s, rows } = input;
  const x = xlsxSheet("Packing List", true);
  x.widths = WIDTHS;
  x.fitToWidth = true;
  const last = HEAD.length;
  merge(x, 0, 0, 1, last, "WELLMIX - PACKING LIST", {
    bold: true,
    size: 16,
    h: "center",
  });
  const facts: Array<[string, string]> = [
    ["Request", `#${input.number}`],
    ["Purchase Order", s.orderNumbers.map((n) => `#${n}`).join(", ") || "-"],
    ["Booking Number", input.bookingNumber ?? "-"],
    ["Supplier", s.supplierName ?? "-"],
    ["Freight", input.mode === "sea" ? "Sea" : "Air"],
    ["Incoterm", [s.incoterm, s.namedPlace].filter(Boolean).join(" ") || "-"],
    ["Port of Loading", s.originPort ?? "-"],
    ["Port of Discharge", s.destinationPort ?? "-"],
    [
      "Estimated Ready Date",
      s.cargoReadyAt ? formatDate(s.cargoReadyAt, "en-GB") : "-",
    ],
  ];
  let row = 2;
  for (const [label, value] of facts) {
    merge(x, row, 0, 1, 2, label, LABEL);
    merge(x, row, 2, 1, last - 2, value, CELL);
    row++;
  }
  row++;
  HEAD.forEach((h, c) =>
    put(x, row, c, h, { ...LABEL, h: "center", v: "center", wrap: true }),
  );
  x.heights![row] = 30;
  row++;
  for (const r of rows) {
    const values: XlsxValue[] = [
      null,
      `#${r.orderCode}`,
      r.code,
      r.name,
      r.variation,
      r.pieces,
      r.cartons,
      r.netKg,
      r.grossKg,
      r.cbm,
      r.pricePerKg,
      packingValue(r),
      r.battery ? "Yes" : "No",
    ];
    values.forEach((v, c) =>
      put(
        x,
        row,
        c,
        v,
        c === 2
          ? { ...CELL, bold: true }
          : c >= 5 && c <= 11
            ? NUMBER
            : { ...CELL, wrap: c === 3 || c === 4 },
      ),
    );
    const jpeg = r.photoId ? input.photos.get(r.photoId) : undefined;
    if (jpeg) x.images.push({ row, col: 0, jpeg });
    x.heights![row] = 56;
    row++;
  }
  const sum = packingTotals(rows);
  const total: XlsxStyle = { ...NUMBER, bold: true, fill: "EFF1F5" };
  merge(x, row, 0, 1, 5, "Total", { ...total, h: "left" });
  [
    sum.pieces,
    sum.cartons,
    sum.netKg,
    sum.grossKg,
    sum.cbm,
    null,
    invoiceValue(rows),
    null,
  ].forEach((v, i) => put(x, row, 5 + i, v, total));
  return buildXlsx([x]);
}
