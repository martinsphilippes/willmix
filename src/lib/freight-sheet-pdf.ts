import { formatDate } from "@/lib/dates";
import type { FreightBookingSheet } from "@/lib/db/schema";
import { pdfWrap, SimplePdf } from "@/lib/simple-pdf";

/*
 * PDF da ficha "WELLMIX – BOOKING REQUEST" (dono, 22/12/2026;
 * docs/FREIGHT_BOOKING.md): sempre em inglês, para o agente de carga. Nunca
 * leva o preço de compra; o valor da invoice é o Preço/kg vezes o peso
 * líquido (dono, 24/12/2026). O PDF não escreve chinês: o campo diz que o texto
 * está no portal.
 */

const DASH = "-";
/** Fora do que a fonte do PDF escreve (chinês, japonês, coreano). */
const NOT_PRINTABLE = /[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/;

const day = (iso: string | null) =>
  iso
    ? formatDate(iso, "en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : DASH;
const num = (n: number | null, digits: number) =>
  n === null
    ? DASH
    : n.toLocaleString("en-US", { maximumFractionDigits: digits });
const printable = (text: string | null) => {
  if (!text?.trim()) return DASH;
  if (!NOT_PRINTABLE.test(text)) return text;
  const rest = text
    .replace(new RegExp(NOT_PRINTABLE.source, "g"), "")
    .replace(/\s+/g, " ")
    .trim();
  return `${/[A-Za-z0-9]{3}/.test(rest) ? `${rest} ` : ""}(full text in the portal)`;
};

export interface FreightSheetInput {
  number: number;
  mode: "sea" | "air";
  sheet: FreightBookingSheet;
  /** Categoria da família, em inglês. */
  family: string | null;
  /** Número do booking que o agente informou. */
  reference: string | null;
  /** Data do agendamento do booking (dia ISO). */
  bookingDate: string | null;
  /** Valor da invoice (USD); nulo enquanto faltar o Preço/kg de um produto. */
  invoiceValue: number | null;
  notes: string | null;
}

/** "40HC" → "40'HC". */
const containerName = (code: string | null) =>
  code ? code.replace(/^(\d{2})(?=[A-Z])/i, "$1'") : DASH;

/** As linhas da ficha (campo e valor), na ordem do modelo do dono. */
export function freightSheetRows(input: FreightSheetInput): [string, string][] {
  const { sheet: s, mode } = input;
  const sea = mode === "sea";
  const reach = [s.contactEmail, s.contactPhone].filter(Boolean).join(" / ");
  return [
    ["Purchase Order", s.orderNumbers.map((n) => `#${n}`).join(", ") || DASH],
    ["Booking Number", printable(input.reference)],
    ["Booking Date", day(input.bookingDate)],
    ["Supplier Name", printable(s.supplierName)],
    ["Loading Address", printable(s.loadingAddress)],
    ["Contact Person", printable(s.contactName)],
    ["E-mail / Phone", printable(reach)],
    [
      "Incoterm / Named Place",
      printable([s.incoterm, s.namedPlace].filter(Boolean).join(" ")),
    ],
    ["Estimated Ready Date", day(s.cargoReadyAt)],
    ...(sea
      ? ([
          ["Container Quantity", num(s.containers, 0)],
          ["Container Type", `${containerName(s.containerCode)} - Standard`],
        ] as [string, string][])
      : []),
    [
      "Commodity",
      printable([input.family, s.commodity].filter(Boolean).join(": ")),
    ],
    [
      "Gross Weight (kg)",
      s.grossKg === null
        ? DASH
        : s.grossPerContainerKg !== null
          ? `${num(s.grossKg, 0)} total / ${num(s.grossPerContainerKg, 0)} per container`
          : num(s.grossKg, 2),
    ],
    ["Total CBM", num(s.totalCbm, 3)],
    ["Port of Loading", printable(s.originPort)],
    ["Port of Discharge", printable(s.destinationPort)],
    ["Inspection Status", s.inspected ? "Approved" : "Pending"],
    [
      "Dangerous Goods",
      s.dangerousGoods === null ? DASH : s.dangerousGoods ? "Yes" : "No",
    ],
    ["Freight Reference", sea ? "Sea" : "Air"],
    [
      "Invoice Value",
      input.invoiceValue === null
        ? DASH
        : `USD ${input.invoiceValue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    ],
    ["Special Instructions", printable(input.notes)],
  ];
}

export function renderFreightSheet(input: FreightSheetInput): Uint8Array {
  const pdf = new SimplePdf();
  const left = 42;
  const right = pdf.width - 42;
  const split = left + 160;
  pdf.text(pdf.width / 2, 56, "WELLMIX - BOOKING REQUEST", {
    size: 16,
    bold: true,
    align: "center",
  });
  pdf.text(
    pdf.width / 2,
    74,
    input.mode === "sea"
      ? "Ocean Freight | FCL | China - Brazil"
      : "Air Freight | China - Brazil",
    { size: 10, align: "center", color: [0.35, 0.35, 0.35] },
  );
  pdf.text(right, 92, `Request #${input.number}`, { size: 9, align: "right" });
  let y = 100;
  for (const [label, value] of freightSheetRows(input)) {
    const lines = pdfWrap(value, 10, right - split - 16);
    const height = Math.max(24, lines.length * 13 + 11);
    if (y + height > pdf.height - 42) {
      pdf.addPage();
      y = 42;
    }
    pdf.fillRect(left, y, split - left, height, [0.94, 0.95, 0.97]);
    pdf.rect(left, y, right - left, height);
    pdf.line(split, y, split, y + height);
    pdf.text(left + 8, y + 16, label, { size: 10, bold: true });
    lines.forEach((line, i) =>
      pdf.text(split + 8, y + 16 + i * 13, line, { size: 10 }),
    );
    y += height;
  }
  return pdf.build();
}
