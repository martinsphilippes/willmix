import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  isNavGroup,
  navFooterFor,
  navFor,
  SIDEBAR_HIDDEN,
  type NavLink,
} from "@/lib/nav";
import { PLATAFORMA_HTML } from "@/lib/project-management/plataforma-html";

/*
 * Passos do Mapa no menu lateral (dono, 14/12/2026; docs/PROJECT_MANAGEMENT.md,
 * "Mapa no portal"): cada passo do Mapa do processo (a aba Mapa da Plataforma
 * Wellmix v2, os dados em `<script id="wm-data">` do HTML) e o item do menu
 * lateral da Wellmix em que ele é feito. A tela Gestão do projeto → Mapa →
 * "Passos no menu" mostra a tabela; o teste confere que todo passo do Mapa
 * está aqui e que todo endereço é um item do menu do administrador.
 * As notas são do mapa e ficam em português, como o próprio mapa.
 */

export interface MapStep {
  id: string;
  name: string;
  desc: string;
  /** Situação na varredura do dono (done, partial, todo). */
  status: string;
}

export interface MapStage {
  key: string;
  name: string;
  /** Etapa paralela no mapa (Venda e Financeiro). */
  parallel: boolean;
  steps: MapStep[];
}

type RawStep = {
  id?: unknown;
  nome?: unknown;
  desc?: unknown;
  status?: unknown;
};
type RawStage = {
  key?: unknown;
  nome?: unknown;
  paralela?: unknown;
  passos?: RawStep[];
};

const str = (v: unknown) => (typeof v === "string" ? v : "");

let cached: MapStage[] | null = null;

/** As etapas e os passos do Mapa, na ordem do mapa (lidos do HTML da plataforma). */
export function mapStages(html: string = PLATAFORMA_HTML): MapStage[] {
  if (html === PLATAFORMA_HTML && cached) return cached;
  const m = html.match(
    /<script id="wm-data" type="application\/json">([\s\S]*?)<\/script>/,
  );
  const data = m ? (JSON.parse(m[1]) as { etapas?: RawStage[] }) : {};
  const stages = (data.etapas ?? []).map((e): MapStage => ({
    key: str(e.key),
    name: str(e.nome),
    parallel: e.paralela === true,
    steps: (e.passos ?? []).map((p) => ({
      id: str(p.id),
      name: str(p.nome),
      desc: str(p.desc),
      status: str(p.status),
    })),
  }));
  if (html === PLATAFORMA_HTML) cached = stages;
  return stages;
}

export interface MapMenuLink {
  /** Endereços dos itens do menu lateral (do primeiro, o principal). */
  hrefs: string[];
  /** Onde, dentro da tela, ou por que o passo não tem item próprio. */
  note?: string;
}

const BOOK = "/app/booking";
const SELECTION = "/app/booking/selection";
const CONSULTA = "/app/supplier-requests";
const REGISTRATION = "/app/product-registration";
const flow = (block: string, key: string) => `/app/flow/${block}/${key}`;

/** Passo do Mapa → itens do menu lateral da Wellmix. */
export const MAP_MENU: Record<string, MapMenuLink> = {
  // Book (no menu: Backlog).
  B11: { hrefs: [BOOK], note: "Book criado pelo GP." },
  B5: {
    hrefs: [SELECTION],
    note: "Na Seleção de itens: a alternativa é outro item dos books. O convite de book concorrente saiu em 21/12/2026 (D6a).",
  },
  B2: { hrefs: [BOOK], note: "Book lançado pelo parceiro ou pela Wellmix." },
  B1: { hrefs: [BOOK], note: "Importar book e Importar vários books." },
  B12: {
    hrefs: [BOOK],
    note: "Na tabela do book; o NCM também pela Mesa do NCM do despachante.",
  },
  B3: {
    hrefs: [BOOK],
    note: "A previsão de preço do item fica no book (cotação V2 do Sankhya).",
  },
  B4: { hrefs: [SELECTION] },
  B6: {
    hrefs: [SELECTION],
    note: "Arte por SKU e programação de entregas na Seleção.",
  },
  B7: { hrefs: [CONSULTA] },
  B8: { hrefs: [CONSULTA], note: "Amostragem dentro do item da Pre-order." },
  B9: { hrefs: [CONSULTA], note: "Decisão do item na Pre-order." },
  B10: { hrefs: ["/app/replenishment"] },
  "B7?": { hrefs: [CONSULTA], note: "Resposta do fornecedor na Pre-order." },
  B14: {
    hrefs: ["/app/requests", "/app/sales-ts"],
    note: "Trade Sales até o cliente confirmar; depois, Vendas TS.",
  },
  "B10?": { hrefs: ["/app/purchase-strategy"] },
  B13: { hrefs: [CONSULTA], note: "Pre-order de compra, na mesma tela." },
  // Pedido.
  P1: { hrefs: [REGISTRATION, "/app/products"] },
  P8: { hrefs: [flow("order", "certification")] },
  P9: { hrefs: ["/app/products"], note: "NCM na ficha do produto (Fiscal)." },
  P16: { hrefs: ["/app/products"], note: "NCM na ficha do produto (Fiscal)." },
  P14: { hrefs: [REGISTRATION] },
  P2: {
    hrefs: [flow("order", "orders"), CONSULTA],
    note: "O pedido nasce pelo Criar pedido da Pre-order.",
  },
  P3: {
    hrefs: [flow("order", "orders")],
    note: "Master control e um pedido por entrega.",
  },
  P6: { hrefs: [flow("order", "certification")] },
  P4: { hrefs: [flow("order", "art-material")] },
  P15: { hrefs: [flow("order", "certification")] },
  P5: { hrefs: [flow("order", "art")] },
  "P5?": { hrefs: [flow("order", "art")] },
  "P7?": { hrefs: [flow("order", "art")], note: "Verificação automática." },
  P7: { hrefs: [flow("order", "art")] },
  P10: { hrefs: [flow("order", "contract")] },
  P17: { hrefs: [flow("order", "contract")] },
  P11: { hrefs: [flow("order", "contract")] },
  "P12?": { hrefs: ["/app/finance"] },
  P12: { hrefs: ["/app/finance", "/app/payables"] },
  // Produção.
  R1: {
    hrefs: [
      flow("production", "pre-production"),
      flow("production", "production"),
    ],
  },
  R3: { hrefs: [flow("production", "inspection")] },
  "R4?": { hrefs: [flow("production", "inspection")] },
  R10: { hrefs: [flow("production", "inspection")] },
  R11: { hrefs: [flow("production", "inspection")] },
  R8: {
    hrefs: ["/app/production/booking-requests", flow("production", "booking")],
  },
  R12: { hrefs: [flow("production", "sample")] },
  R13: { hrefs: [flow("production", "sample")] },
  R14: { hrefs: [flow("production", "sample")] },
  R15: { hrefs: [flow("production", "sample")] },
  R5: { hrefs: [flow("production", "sample")] },
  R16: { hrefs: [flow("production", "sample")] },
  "R17?": { hrefs: [flow("production", "logistics")] },
  R17: { hrefs: [flow("production", "logistics")] },
  R18: { hrefs: [flow("production", "logistics")] },
  R19: { hrefs: [flow("production", "logistics")] },
  R20: { hrefs: [flow("production", "loading")] },
  R7: { hrefs: [flow("production", "loading")] },
  R21: { hrefs: [flow("production", "cargo-docs")] },
  R22: { hrefs: [flow("production", "cargo-docs")] },
  "R22?": { hrefs: [flow("production", "cargo-docs")] },
  R23: { hrefs: [flow("production", "cargo-docs")] },
  "R23?": { hrefs: [flow("production", "cargo-docs")] },
  R24: { hrefs: [flow("production", "cargo-docs"), "/app/finance"] },
  R25: { hrefs: [flow("production", "loading")] },
  R26: { hrefs: [flow("production", "shipment")] },
  R27: { hrefs: [flow("production", "shipment")] },
  // Entrega.
  E5: { hrefs: [flow("delivery", "lpco")] },
  "E5?": { hrefs: [flow("delivery", "lpco")] },
  E6: { hrefs: [flow("delivery", "cargo-presence")] },
  E7: { hrefs: [flow("delivery", "cargo-presence")] },
  "E7?": { hrefs: [flow("delivery", "channel")] },
  E11: { hrefs: [flow("delivery", "channel")] },
  "E12?": { hrefs: [flow("delivery", "logistics")] },
  E13: { hrefs: [flow("delivery", "logistics")] },
  E14: { hrefs: [flow("delivery", "logistics")] },
  E15: { hrefs: [flow("delivery", "logistics")] },
  E16: { hrefs: [flow("delivery", "invoice")] },
  "E17?": { hrefs: [flow("delivery", "delivery")] },
  E9: { hrefs: [flow("delivery", "delivery")] },
  E18: { hrefs: [flow("delivery", "delivery")] },
  E10: {
    hrefs: ["/app/replenishment", flow("sales", "sale")],
    note: "O Pós-venda (/app/after-sales) está fora do menu.",
  },
  E19: { hrefs: [flow("delivery", "storage")] },
  E20: { hrefs: [flow("delivery", "return")] },
  "E19?": { hrefs: [flow("delivery", "storage")] },
  E21: { hrefs: [flow("delivery", "storage")] },
  E22: { hrefs: [flow("delivery", "storage")] },
  E23: { hrefs: [flow("sales", "samples")] },
  E24: { hrefs: [flow("delivery", "storage")] },
  E25: { hrefs: [flow("delivery", "storage")] },
  E26: { hrefs: [flow("delivery", "storage")] },
  E27: { hrefs: [flow("delivery", "storage")] },
  // Venda (paralela).
  V1: { hrefs: ["/app/inventory"], note: "Aviso a Vendas e o estoque." },
  V2: { hrefs: [flow("sales", "offers")] },
  V3: { hrefs: [flow("sales", "offers")] },
  V4: { hrefs: ["/app/inventory"], note: "Reservas no estoque." },
  V5: { hrefs: ["/app/explore"] },
  V6: {
    hrefs: ["/app/requests"],
    note: "O carrinho da vitrine vira encomenda.",
  },
  V7: { hrefs: [flow("sales", "sale")] },
  V8: { hrefs: [flow("sales", "sale")] },
  // Financeiro (paralela).
  F1: {
    hrefs: ["/app/payment-conditions"],
    note: "Escolhida na Nova solicitação.",
  },
  "F2?": { hrefs: ["/app/finance"] },
  F2: { hrefs: ["/app/finance"] },
  F3: { hrefs: ["/app/finance", "/app/payables"] },
  F4: { hrefs: ["/app/payables"] },
  F5: {
    hrefs: [flow("delivery", "cargo-presence"), "/app/dashboards/cashflow"],
    note: "Numerário na Presença de carga.",
  },
  F6: { hrefs: ["/app/finance"] },
  F7: { hrefs: ["/app/commissions"] },
  F8: { hrefs: [], note: "Ainda sem tela (conciliação bancária e Pix)." },
  F9: { hrefs: ["/app/dashboards/cashflow", "/app/dashboards/owner"] },
};

export interface MenuItem {
  href: string;
  /** "Grupo › Item" como o menu do administrador mostra. */
  path: string;
}

/**
 * Os itens do menu lateral da Wellmix, na ordem do menu, como o
 * administrador vê (todas as telas): o grupo, o subgrupo e o item.
 */
export function adminMenuItems(t: (key: DictionaryKey) => string): MenuItem[] {
  const user = { role: "admin" as const, functions: [] };
  const out: MenuItem[] = [];
  const add = (prefix: string[], link: NavLink) => {
    const path = [...prefix, t(link.key)];
    if (link.children?.length)
      for (const child of link.children) add(path, child);
    else if (!SIDEBAR_HIDDEN.includes(link.href))
      out.push({ href: link.href, path: path.join(" › ") });
  };
  for (const entry of navFor(user))
    if (isNavGroup(entry))
      for (const link of entry.items) add([t(entry.key)], link);
    else add([], entry);
  for (const link of navFooterFor(user)) add([], link);
  return out;
}
