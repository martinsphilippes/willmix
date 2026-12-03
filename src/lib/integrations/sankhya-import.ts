import "server-only";
import {
  getStore,
  LINE_EXTRA_DEFAULTS,
  ORDER_EXTRA_DEFAULTS,
  PARTY_EXTRA_DEFAULTS,
  PAYMENT_EXTRA_DEFAULTS,
  PRODUCT_EXTRA_DEFAULTS,
  REQUEST_EXTRA_DEFAULTS,
  type Order,
  type Party,
  type Product,
  type ProductLine,
  type User,
} from "@/lib/db";
import { STAGE_KEYS } from "@/lib/db/schema";
import { DEFAULT_PREPARATION_REQUIREMENTS } from "@/lib/workflow/templates";
import { createOrderRequirements } from "@/lib/workflow/engine";
import { audit } from "@/lib/services/audit";
import type { SankhyaRow } from "./sankhya-client";
import {
  convert,
  isInternalGroup,
  refsOf,
  sankhyaDate,
  TOP_STAGES,
  topMilestone,
} from "./sankhya-mapping";
import { legacyGroupOfItem, milestoneRank } from "@/lib/milestones";
import { milestoneOfItem } from "@/lib/milestone-release";
import type { ImportSet } from "./sankhya-sample";
import {
  productSupplierFromView,
  viewSnapshot,
  type ProductSupplierViewRow,
} from "./sankhya-views";
import {
  partnerContacts,
  partnerExtras,
  productExtras,
  titleTypeNames,
  type PartnerExtra,
  type ProductExtra,
} from "./sankhya-relations";
import {
  DEFAULT_SANKHYA_ERP,
  getSankhyaErpSettings,
  type SankhyaErpSettings,
} from "./sankhya-settings";
import { pendingPartySync, pendingProductSync } from "@/lib/sankhya-pending";
import {
  findSankhyaSupplier,
  isSankhyaSupplierType,
  sankhyaSuppliersByCode,
  supplierTypeFromView,
} from "@/lib/sankhya-supplier";

/*
 * Grava no portal o que veio do Sankhya (aba Carga do Sankhya; docs/SANKHYA.md):
 * a amostra (notas com tudo o que elas usam) e a carga completa de cadastros
 * (fornecedores, clientes, produtos, linhas e condições de pagamento).
 *
 * Decisões da Wellmix: pedidos entram como pedidos normais, a TOP define a
 * etapa, a moeda do pedido é a do Sankhya com o câmbio do pedido (USD =
 * VLRNOTA ÷ VLRMOEDA); sem câmbio, R$. REFFORN = SKU (código interno),
 * CODPROD = vínculo, REFERENCIA = EAN.
 *
 * Idempotente: cada cadastro guarda o código do Sankhya (`sankhyaCode`). O que
 * já existe é reaproveitado pelo código; sem código, por CNPJ/nome
 * (parceiro), SKU (produto) ou nome (linha), e ganha o código. Na carga
 * completa (`update`), os campos que vêm do Sankhya são atualizados: o
 * Sankhya é a fonte desses cadastros. Estoque não é gravado (o portal calcula).
 */

export type ImportOutcome =
  | "created"
  | "linked"
  | "existing"
  | "updated"
  | "skipped"
  // Cadastro com envio pendente ao Sankhya: a carga não o sobrescreve
  // (dono, 02/12/2026; src/lib/sankhya-pending.ts).
  | "protected";

export type ImportEntity =
  | "productGroups"
  | "products"
  | "partners"
  | "customers"
  | "companies"
  | "carriers"
  | "stockLocations"
  | "stockBalances"
  | "orders"
  | "financial"
  | "paymentConditions"
  | "productSuppliers"
  | "sellers";

export interface ImportLine {
  entity: ImportEntity;
  code: string;
  outcome: ImportOutcome;
  /** Id no portal (quando há). */
  id: string | null;
  label: string;
  /** Motivo de "skipped". */
  reason?: string;
}

const text = (row: SankhyaRow, column: string) =>
  convert("text", row[column], row) as string | null;
const number = (row: SankhyaRow, column: string) =>
  convert("number", row[column], row) as number | null;
const code = (v: unknown) => (v == null ? "" : String(v).trim());
const norm = (v: unknown) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();
const round = (n: number, places = 4) =>
  Math.round(n * 10 ** places) / 10 ** places;

/** Só as chaves com valor (não apaga o que o portal já tem). */
const filled = <T extends Record<string, unknown>>(data: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(data).filter(([, v]) => v != null && v !== ""),
  ) as Partial<T>;

/** Marca o que veio do Sankhya como sincronizado (não volta para lá). */
const syncedNow = () => new Date(Date.now() + 10_000).toISOString();

/** "AAAA-MM-DD" → ISO ao meio-dia de Brasília (evita virar o dia). */
const isoOf = (value: unknown) => {
  const day = sankhyaDate(value);
  return day ? `${day}T15:00:00.000Z` : null;
};

/* ------------------------------------------------------------------------ */
/* Contexto: cadastros do portal carregados uma vez por lote                 */
/* ------------------------------------------------------------------------ */

export interface ImportContext {
  user: User;
  out: ImportLine[];
  /** Carga completa: atualiza os campos vindos do Sankhya nos que já existem. */
  update: boolean;
  lines: ProductLine[];
  parties: Party[];
  products: Product[];
  /**
   * Com a execução no Sankhya ligada, o `syncSince`: o cadastro com envio
   * pendente ao Sankhya (alterado no portal e ainda não enviado) fica
   * protegido da carga (dono, 02/12/2026). Com a execução desligada nada vai
   * ser enviado, então o Sankhya segue mandando (nulo).
   */
  protectSince: string | null;
}

/** Motivo gravado na linha do cadastro que a carga não sobrescreveu. */
export const PROTECTED_REASON =
  "alteração do portal ainda não enviada ao Sankhya (protegido da carga)";

/**
 * Só os cadastros destes códigos do Sankhya (mais os nascidos no portal, sem
 * código, que a carga pode ligar por CNPJ, nome ou referência). Sem escopo, as
 * tabelas inteiras.
 */
export interface ContextScope {
  parties: string[];
  products: string[];
  lines: string[];
}

export async function importContext(
  user: User,
  update: boolean,
  scope?: ContextScope,
): Promise<ImportContext> {
  const store = getStore();
  const erp = await getSankhyaErpSettings();
  const protectSince =
    erp.ordersEnabled && erp.syncSince ? erp.syncSince : null;
  if (!scope) {
    const [lines, parties, products] = await Promise.all([
      store.list("product_lines"),
      store.list("parties"),
      store.list("products"),
    ]);
    return { user, out: [], update, lines, parties, products, protectSince };
  }
  // Uma nota do histórico usa poucos parceiros e produtos: ler as tabelas
  // inteiras (dezenas de milhares de linhas) a cada nota estourava os 60 s
  // da Vercel.
  const byCodes = async <K extends "product_lines" | "parties" | "products">(
    table: K,
    codes: string[],
  ) => {
    const unique = [...new Set(codes.filter(Boolean))];
    const [coded, portal] = await Promise.all([
      unique.length
        ? store.list(table, {
            filter: { sankhyaCode: unique } as never,
          })
        : Promise.resolve([]),
      store.list(table, { filter: { sankhyaCode: null } as never }),
    ]);
    return [...coded, ...portal];
  };
  const [lines, parties, products] = await Promise.all([
    byCodes("product_lines", scope.lines),
    byCodes("parties", scope.parties),
    byCodes("products", scope.products),
  ]);
  return {
    user,
    out: [],
    update,
    lines: lines as ProductLine[],
    parties: parties as Party[],
    products: products as Product[],
    protectSince,
  };
}

/* ---- Linhas de produto (grupos) ---- */

export async function upsertGroups(ctx: ImportContext, rows: SankhyaRow[]) {
  const store = getStore();
  const lineByGroup = new Map<string, string>();
  for (const row of rows) {
    const key = code(row.CODGRUPOPROD);
    const name = text(row, "DESCRGRUPOPROD") ?? `Grupo ${key}`;
    const active = convert("sn", row.ATIVO, row) !== false;
    let line = ctx.lines.find((l) => l.sankhyaCode === key);
    let outcome: ImportOutcome = "existing";
    if (line && ctx.update && (line.name !== name || line.active !== active)) {
      line = await store.update("product_lines", line.id, { name, active });
      outcome = "updated";
    }
    if (!line) {
      line = ctx.lines.find((l) => norm(l.name) === norm(name));
      if (line) {
        line = await store.update("product_lines", line.id, {
          sankhyaCode: key,
        });
        outcome = "linked";
      }
    }
    if (!line) {
      line = await store.create("product_lines", {
        ...LINE_EXTRA_DEFAULTS,
        name,
        manualDocumentId: null,
        requirements: DEFAULT_PREPARATION_REQUIREMENTS,
        requiredCertifications: null,
        active,
        sankhyaCode: key,
      });
      ctx.lines.push(line);
      outcome = "created";
    }
    replaceIn(ctx.lines, line);
    lineByGroup.set(key, line.id);
    ctx.out.push({
      entity: "productGroups",
      code: key,
      outcome,
      id: line.id,
      label: line.name,
    });
  }
  return lineByGroup;
}

function replaceIn<T extends { id: string }>(list: T[], row: T) {
  const i = list.findIndex((r) => r.id === row.id);
  if (i >= 0) list[i] = row;
}

/** Produto sem grupo no Sankhya: linha "Importados do Sankhya". */
async function fallbackLine(ctx: ImportContext) {
  const name = "Importados do Sankhya";
  const found = ctx.lines.find((l) => l.name === name);
  if (found) return found.id;
  const created = await getStore().create("product_lines", {
    ...LINE_EXTRA_DEFAULTS,
    name,
    manualDocumentId: null,
    requirements: DEFAULT_PREPARATION_REQUIREMENTS,
    requiredCertifications: null,
    active: true,
  });
  ctx.lines.push(created);
  return created.id;
}

/* ---- Produtos ---- */

/** Campos do produto que vêm do Sankhya. */
function productFields(row: SankhyaRow) {
  const cm = (column: string) =>
    convert("metersToCm", row[column], row) as number | null;
  return {
    name: text(row, "DESCRPROD") ?? `Produto ${code(row.CODPROD)}`,
    sku: text(row, "REFFORN"),
    ean: convert("digits", row.REFERENCIA, row) as string | null,
    ncm: convert("digits", row.NCM, row) as string | null,
    grossWeightKg: number(row, "PESOBRUTO"),
    netWeightKg: number(row, "PESOLIQ"),
    heightCm: cm("ALTURA"),
    widthCm: cm("LARGURA"),
    lengthCm: cm("ESPESSURA"),
    // A VW_AD_PRODUTO_WELL não tem o ESTMIN (20/11/2026): sem a coluna, o
    // estoque mínimo do portal não muda.
    ...("ESTMIN" in row ? { minStock: number(row, "ESTMIN") } : {}),
    brand: text(row, "MARCA"),
    sankhyaRefs: refsOf(row),
    // Grupo interno (material de consumo, hardware, folha...): sempre inativo.
    active:
      convert("sn", row.ATIVO, row) !== false &&
      !isInternalGroup(row.CODGRUPOPROD),
  };
}

/**
 * Campos que vêm de outras tabelas (fornecedor e preço da última compra,
 * caixas) e da descrição complementar: só preenchem o que estiver vazio no
 * portal (a negociação feita no portal vale mais).
 */
function productExtraFields(
  ctx: ImportContext,
  row: SankhyaRow,
  extra: ProductExtra | undefined,
  currency: string,
) {
  // Fornecedor principal do cadastro do produto (TGFPRO.CODPARCFORN; dono,
  // 20/11/2026) antes do fornecedor da última nota de importação. Só preenche
  // o produto sem fornecedor no portal.
  const principal = code(row.CODPARCFORN);
  const supplierCode =
    principal && principal !== "0"
      ? String(Number(principal))
      : (extra?.supplierCode ?? null);
  // Fornecedor, Trading, Supplier ou Factory do código (src/lib/sankhya-supplier.ts).
  const supplier = supplierCode
    ? findSankhyaSupplier(ctx.parties, supplierCode)
    : undefined;
  const fx = extra?.lastFx && extra.lastFx > 0 ? extra.lastFx : null;
  const price =
    extra?.lastPrice != null
      ? fx
        ? round(extra.lastPrice / fx)
        : extra.lastPrice
      : null;
  const notes = text(row, "COMPLDESC");
  return {
    supplierId: supplier?.id ?? null,
    price,
    currency: price == null ? null : fx ? currency : "BRL",
    masterBoxQty: extra?.masterBoxQty ?? null,
    innerBoxQty: extra?.innerBoxQty ?? null,
    cbm: extra?.masterCbm ?? null,
    notes: notes || null,
  };
}

export async function upsertProducts(
  ctx: ImportContext,
  rows: SankhyaRow[],
  lineByGroup: Map<string, string>,
  currency = DEFAULT_SANKHYA_ERP.currency,
  /** Histórico de notas: dados extras (última compra, caixas) só dos novos. */
  {
    extrasOnlyNew = false,
    fromView = false,
  }: {
    extrasOnlyNew?: boolean;
    /**
     * Linhas da VW_AD_PRODUTO_WELL (sankhya-views.ts): a view não tem todas
     * as colunas da TGFPRO, então os códigos dela se somam aos gravados.
     */
    fromView?: boolean;
  } = {},
) {
  const store = getStore();
  const known = new Set(ctx.products.map((p) => p.sankhyaCode));
  const extras = await productExtras(
    extrasOnlyNew ? rows.filter((r) => !known.has(code(r.CODPROD))) : rows,
  );
  const byCode = new Map<
    string,
    { id: string; name: string; lineId: string }
  >();
  for (const row of rows) {
    const key = code(row.CODPROD);
    const fields = productFields(row);
    const extra = productExtraFields(ctx, row, extras.get(key), currency);
    const emptyOnly = (p: Product) =>
      filled(
        Object.fromEntries(
          Object.entries(extra).filter(
            ([k]) =>
              (p[k as keyof Product] == null || p[k as keyof Product] === "") &&
              // O CBM do Sankhya é o da caixa dele: com outra quantidade
              // por caixa no portal, não vale.
              (k !== "cbm" ||
                p.masterBoxQty == null ||
                p.masterBoxQty === extra.masterBoxQty),
          ),
        ),
      );
    const groupLine = lineByGroup.get(code(row.CODGRUPOPROD));
    let product = ctx.products.find((p) => p.sankhyaCode === key);
    let outcome: ImportOutcome = "existing";
    let reason: string | undefined;
    if (
      product &&
      ctx.update &&
      pendingProductSync(product, ctx.protectSince) === "update"
    ) {
      // Editado no portal e ainda não enviado ao Sankhya: fica como está.
      outcome = "protected";
      reason = PROTECTED_REASON;
    } else if (product && ctx.update) {
      product = await store.update("products", product.id, {
        ...fields,
        ...(fromView
          ? {
              sankhyaRefs: {
                ...(product.sankhyaRefs ?? {}),
                ...fields.sankhyaRefs,
              },
            }
          : {}),
        ...emptyOnly(product),
        sankhyaSyncedAt: syncedNow(),
        ...(groupLine ? { lineId: groupLine } : {}),
        // Especificação do portal só é preenchida quando estiver vazia.
        ...(product.specification
          ? {}
          : { specification: text(row, "CARACTERISTICAS") }),
      });
      outcome = "updated";
    }
    if (!product && fields.sku) {
      const sku = fields.sku.toUpperCase();
      product = ctx.products.find(
        (p) => !p.sankhyaCode && (p.sku ?? "").toUpperCase() === sku,
      );
      if (product) {
        // Nascido no portal e ainda não enviado: só ganha o código. Os dados
        // do portal ficam e vão ao Sankhya como alteração (sem o carimbo de
        // sincronizado, o cadastro segue pendente).
        const mine = pendingProductSync(product, ctx.protectSince) === "create";
        product = await store.update(
          "products",
          product.id,
          mine
            ? { sankhyaCode: key }
            : {
                sankhyaCode: key,
                sankhyaSyncedAt: syncedNow(),
                ...(ctx.update ? fields : {}),
                ...emptyOnly(product),
              },
        );
        outcome = "linked";
      }
    }
    if (!product) {
      product = await store.create("products", {
        ...PRODUCT_EXTRA_DEFAULTS,
        ...fields,
        ...extra,
        lineId: groupLine ?? (await fallbackLine(ctx)),
        specification: text(row, "CARACTERISTICAS"),
        source: "import",
        sankhyaCode: key,
        sankhyaSyncedAt: syncedNow(),
      });
      ctx.products.push(product);
      outcome = "created";
    }
    replaceIn(ctx.products, product);
    byCode.set(key, {
      id: product.id,
      name: product.name,
      lineId: product.lineId,
    });
    ctx.out.push({
      entity: "products",
      code: key,
      outcome,
      id: product.id,
      label: `${product.sku ?? ""} ${product.name}`.trim(),
      ...(reason ? { reason } : {}),
    });
  }
  return byCode;
}

/* ---- Parceiros: fornecedores, clientes e empresas ---- */

interface PartyData {
  type: Party["type"];
  name: string;
  taxId: string | null;
  email?: string | null;
  phone?: string | null;
  contactName?: string | null;
  legalName?: string | null;
  stateRegistration?: string | null;
  personType?: string | null;
  city?: string | null;
  country?: string | null;
  address?: string | null;
  sankhyaRefs?: Record<string, string | number> | null;
  active: boolean;
  /** Campos a mais do cadastro (ex.: grupo econômico da view de clientes). */
  more?: Partial<Party>;
  /**
   * Tipo do fornecedor dado pelo Sankhya (`TIPO_FORNECEDOR` da view; dono,
   * 03/12/2026): Fornecedor, Trading ou Factory. Nulo: o tipo do portal fica.
   */
  sankhyaType?: Party["type"] | null;
}

export async function upsertParty(
  ctx: ImportContext,
  entity: "partners" | "customers" | "companies" | "carriers",
  key: string,
  data: PartyData,
) {
  const store = getStore();
  // O mesmo CODPARC pode ser fornecedor e cliente: um cadastro por tipo. O
  // fornecedor trocado no portal para Trading, Supplier ou Factory continua
  // sendo o do código: é atualizado (sem mudar o tipo), não duplicado
  // (src/lib/sankhya-supplier.ts).
  let party =
    data.type === "supplier"
      ? findSankhyaSupplier(ctx.parties, key)
      : ctx.parties.find((p) => p.sankhyaCode === key && p.type === data.type);
  let outcome: ImportOutcome = "existing";
  const fields = {
    name: data.name,
    taxId: data.taxId,
    email: data.email ?? null,
    phone: data.phone ?? null,
    active: data.active,
    // Vindos de outras tabelas: só quando o Sankhya tem (não apaga o portal).
    ...filled({
      contactName: data.contactName,
      legalName: data.legalName,
      stateRegistration: data.stateRegistration,
      personType: data.personType,
      city: data.city,
      country: data.country,
      address: data.address,
      sankhyaRefs:
        data.sankhyaRefs && Object.keys(data.sankhyaRefs).length
          ? data.sankhyaRefs
          : null,
    }),
    // RCA do cliente (docs/CUSTOMER_RCA.md): o vendedor do Sankhya. O
    // Sankhya manda (dono, 15/11/2026): a carga sobrescreve o que foi
    // escolhido no portal. "0" = sem vendedor.
    ...(data.type === "customer" &&
    data.sankhyaRefs &&
    data.sankhyaRefs.CODVEND !== undefined &&
    data.sankhyaRefs.CODVEND !== null
      ? { rcaCode: String(data.sankhyaRefs.CODVEND).trim() || "0" }
      : {}),
    ...(data.more ?? {}),
  };
  if (
    party &&
    ctx.update &&
    pendingPartySync(party, ctx.protectSince) === "update"
  ) {
    // Editado no portal e ainda não enviado ao Sankhya: fica como está.
    ctx.out.push({
      entity,
      code: key,
      outcome: "protected",
      id: party.id,
      label: party.name,
      reason: PROTECTED_REASON,
    });
    return party;
  }
  // O tipo dado pelo Sankhya vale por cima do portal (dono, 03/12/2026).
  const retype =
    party && data.sankhyaType && party.type !== data.sankhyaType
      ? { from: party.type, to: data.sankhyaType }
      : null;
  if (party && ctx.update) {
    party = await store.update("parties", party.id, {
      ...fields,
      ...(retype ? { type: retype.to } : {}),
      sankhyaSyncedAt: syncedNow(),
    });
    outcome = "updated";
  }
  if (!party) {
    party = ctx.parties.find(
      (p) =>
        p.type === data.type &&
        !p.sankhyaCode &&
        ((data.taxId && (p.taxId ?? "").replace(/\D/g, "") === data.taxId) ||
          norm(p.name) === norm(data.name)),
    );
    if (party) {
      // Nascido no portal e ainda não enviado: só ganha o código (os dados
      // do portal vão ao Sankhya como alteração).
      const mine = pendingPartySync(party, ctx.protectSince) === "create";
      party = await store.update(
        "parties",
        party.id,
        mine
          ? { sankhyaCode: key }
          : {
              sankhyaCode: key,
              sankhyaSyncedAt: syncedNow(),
              ...(ctx.update ? fields : {}),
            },
      );
      outcome = "linked";
    }
  }
  if (!party) {
    party = await store.create("parties", {
      ...PARTY_EXTRA_DEFAULTS,
      ...fields,
      type: data.sankhyaType ?? data.type,
      country: fields.country ?? null,
      notes: "Importado do Sankhya",
      sankhyaCode: key,
      sankhyaSyncedAt: syncedNow(),
    });
    ctx.parties.push(party);
    outcome = "created";
  }
  replaceIn(ctx.parties, party);
  ctx.out.push({
    entity,
    code: key,
    outcome,
    id: party.id,
    label: party.name,
    ...(retype && outcome === "updated"
      ? { reason: `tipo pelo Sankhya: ${retype.from} → ${retype.to}` }
      : {}),
  });
  return party;
}

/** Dados do parceiro (TGFPAR) para o portal. */
export function partnerData(
  row: SankhyaRow,
  type: "supplier" | "customer" | "carrier",
  extra?: PartnerExtra,
): PartyData {
  const person = text(row, "TIPPESSOA")?.toUpperCase().slice(0, 1) ?? null;
  return {
    type,
    name: text(row, "NOMEPARC") ?? `Parceiro ${code(row.CODPARC)}`,
    taxId: convert("digits", row.CGC_CPF, row) as string | null,
    email: text(row, "EMAIL") ?? extra?.contactEmail ?? null,
    phone: text(row, "TELEFONE") ?? extra?.contactPhone ?? null,
    contactName: extra?.contactName ?? null,
    legalName: text(row, "RAZAOSOCIAL"),
    stateRegistration: text(row, "IDENTINSCESTAD"),
    personType: person === "F" || person === "J" ? person : null,
    city: extra?.city ?? null,
    country: extra?.country ?? null,
    address: extra?.address ?? null,
    sankhyaRefs: refsOf(row),
    active: convert("sn", row.ATIVO, row) !== false,
  };
}

/**
 * Carga completa de parceiros (TGFPAR): só os fornecedores (FORNECEDOR = S).
 * Os clientes vêm da VW_AD_CLIENTE_WELL (dono, 18/11/2026;
 * upsertCustomersFromView); `partnerData` continua para a escrita.
 */
export async function upsertPartners(ctx: ImportContext, rows: SankhyaRow[]) {
  const extras = await partnerExtras(rows);
  for (const row of rows) {
    const key = code(row.CODPARC);
    const extra = extras.get(key);
    if (convert("sn", row.FORNECEDOR, row) === true)
      await upsertParty(
        ctx,
        "partners",
        key,
        partnerData(row, "supplier", extra),
      );
    else
      ctx.out.push({
        entity: "partners",
        code: key,
        outcome: "skipped",
        id: null,
        label: text(row, "NOMEPARC") ?? key,
        reason: "não é fornecedor (clientes: VW_AD_CLIENTE_WELL)",
      });
  }
}

/* ---- Clientes pela VW_AD_CLIENTE_WELL (docs/ECONOMIC_GROUPS.md) ---- */

/** Código do Sankhya da view ("0" ou vazio = nenhum). */
const viewCode = (v: unknown): string | null => {
  const c = code(v);
  return c && c !== "0" && /^\d{1,12}$/.test(c) ? String(Number(c)) : null;
};

/** A linha da view como JSON simples (datas em texto). */
export function customerViewSnapshot(
  row: SankhyaRow,
): Record<string, string | number | null> {
  const out: Record<string, string | number | null> = {};
  for (const [k, v] of Object.entries(row)) {
    const key = k.toUpperCase();
    if (v == null) out[key] = null;
    else if (typeof v === "number") out[key] = v;
    else out[key] = String(v).trim().slice(0, 500) || null;
  }
  return out;
}

/**
 * Dados do cliente pela view (dicionário de 18/11/2026). Os códigos que a
 * escrita na TGFPAR usa (vendedor, endereço, região, tabela, perfil, matriz e
 * grupo) vão para `sankhyaRefs` com o nome da coluna da TGFPAR.
 */
export function customerViewData(row: SankhyaRow): PartyData {
  const person = text(row, "TIPO_PESSOA")?.toUpperCase().slice(0, 1) ?? null;
  const city = text(row, "CIDADE");
  const uf = text(row, "UF");
  const street = [text(row, "ENDERECO"), text(row, "NUMERO")]
    .filter(Boolean)
    .join(", ");
  const address =
    [
      street,
      text(row, "COMPLEMENTO"),
      text(row, "BAIRRO"),
      text(row, "CEP") ? `CEP ${text(row, "CEP")}` : null,
    ]
      .filter(Boolean)
      .join(" - ") || null;
  const refs: Record<string, string | number> = {};
  const put = (target: string, column: string) => {
    const v = row[column];
    if (v == null || String(v).trim() === "") return;
    refs[target] = typeof v === "number" ? v : String(v).trim().slice(0, 200);
  };
  put("CODPARC", "COD_CLIENTE");
  put("CODVEND", "COD_VENDEDOR");
  put("CODEND", "COD_ENDERECO");
  put("NUMEND", "NUMERO");
  put("COMPLEMENTO", "COMPLEMENTO");
  put("CODBAI", "COD_BAIRRO");
  put("CODCID", "COD_CIDADE");
  put("CEP", "CEP");
  put("CODREG", "COD_REGIAO");
  put("CODTAB", "COD_TABELA_PRECO");
  put("CODTIPPARC", "COD_PERFIL");
  put("CODPARCMATRIZ", "COD_MATRIZ");
  put("CODPARCGRUECONOMICO", "COD_GRUPO_ECONOMICO");
  put("TIPPESSOA", "TIPO_PESSOA");
  const group = viewCode(row.COD_GRUPO_ECONOMICO);
  return {
    type: "customer",
    name:
      text(row, "NOME_CLIENTE") ??
      text(row, "RAZAO_SOCIAL") ??
      `Cliente ${code(row.COD_CLIENTE)}`,
    taxId: convert("digits", row.DOCUMENTO, row) as string | null,
    email: text(row, "EMAIL"),
    phone: text(row, "TELEFONE"),
    legalName: text(row, "RAZAO_SOCIAL"),
    stateRegistration: text(row, "INSCRICAO_ESTADUAL"),
    personType: person === "F" || person === "J" ? person : null,
    city: city ? (uf ? `${city} - ${uf}` : city) : null,
    country: text(row, "PAIS"),
    address,
    sankhyaRefs: refs,
    active: convert("sn", row.ATIVO, row) !== false,
    more: {
      economicGroupCode: group,
      economicGroupName: group
        ? (text(row, "GRUPO_ECONOMICO")?.slice(0, 160) ?? null)
        : null,
      matrixCode: viewCode(row.COD_MATRIZ),
      sankhyaCustomer: customerViewSnapshot(row),
      sankhyaCustomerAt: new Date().toISOString(),
    },
  };
}

/**
 * Carga de clientes pela VW_AD_CLIENTE_WELL (dono, 18/11/2026): cria ou
 * atualiza o cliente (um cadastro por CODPARC, tipo cliente), com o grupo
 * econômico, a matriz e a linha inteira da view. Os códigos que vieram da
 * TGFPAR ficam (a escrita no Sankhya ainda usa): os da view só se somam.
 */
export async function upsertCustomersFromView(
  ctx: ImportContext,
  rows: SankhyaRow[],
) {
  for (const row of rows) {
    const key = viewCode(row.COD_CLIENTE);
    if (!key) {
      ctx.out.push({
        entity: "customers",
        code: code(row.COD_CLIENTE),
        outcome: "skipped",
        id: null,
        label: text(row, "NOME_CLIENTE") ?? code(row.COD_CLIENTE),
        reason: "sem código do cliente",
      });
      continue;
    }
    const data = customerViewData(row);
    const before = ctx.parties.find(
      (p) => p.sankhyaCode === key && p.type === "customer",
    );
    if (before?.sankhyaRefs)
      data.sankhyaRefs = { ...before.sankhyaRefs, ...data.sankhyaRefs };
    await upsertParty(ctx, "customers", key, data);
  }
}

/* ---- Fornecedores pela VW_AD_FORNECEDOR_WELL (20/11/2026) ---- */

/** "88300000" → "CEP 88300-000". */
const cepLabel = (v: unknown) => {
  const d = String(v ?? "").replace(/\D/g, "");
  return d.length === 8 ? `CEP ${d.slice(0, 5)}-${d.slice(5)}` : d || null;
};

/**
 * Dados do fornecedor pela view (dicionário de 20/11/2026). Endereço, cidade e
 * país vêm prontos; o contato, da TGFCTT. Os códigos que a escrita na TGFPAR
 * usa vão para `sankhyaRefs` com o nome da coluna da TGFPAR.
 */
export function supplierViewData(
  row: SankhyaRow,
  contact?: {
    name: string | null;
    email: string | null;
    phone: string | null;
  } | null,
): PartyData {
  const person = text(row, "TIPO_PESSOA")?.toUpperCase().slice(0, 1) ?? null;
  const city = text(row, "CIDADE");
  const uf = text(row, "UF");
  const street = [text(row, "ENDERECO"), text(row, "NUMERO")]
    .filter(Boolean)
    .join(", ");
  const address =
    [street, text(row, "COMPLEMENTO"), text(row, "BAIRRO"), cepLabel(row.CEP)]
      .filter(Boolean)
      .join(" - ")
      .slice(0, 255) || null;
  const refs: Record<string, string | number> = {};
  const put = (target: string, column: string) => {
    const v = row[column];
    if (v == null || String(v).trim() === "") return;
    refs[target] = typeof v === "number" ? v : String(v).trim().slice(0, 200);
  };
  put("CODPARC", "COD_FORNECEDOR");
  put("NUMEND", "NUMERO");
  put("COMPLEMENTO", "COMPLEMENTO");
  put("CODCID", "COD_CIDADE");
  put("CEP", "CEP");
  put("CODTIPPARC", "COD_PERFIL");
  put("CODPARCMATRIZ", "COD_MATRIZ");
  put("CODPARCGRUECONOMICO", "COD_GRUPO_ECONOMICO");
  put("TIPPESSOA", "TIPO_PESSOA");
  return {
    type: "supplier",
    name:
      text(row, "NOME_FORNECEDOR") ??
      text(row, "RAZAO_SOCIAL") ??
      `Parceiro ${code(row.COD_FORNECEDOR)}`,
    taxId: convert("digits", row.DOCUMENTO, row) as string | null,
    email: text(row, "EMAIL") ?? contact?.email ?? null,
    phone: text(row, "TELEFONE") ?? contact?.phone ?? null,
    contactName: contact?.name ?? null,
    legalName: text(row, "RAZAO_SOCIAL"),
    stateRegistration: text(row, "INSCRICAO_ESTADUAL"),
    personType: person === "F" || person === "J" ? person : null,
    city: city ? (uf ? `${city} - ${uf}` : city) : null,
    country: text(row, "PAIS"),
    address,
    sankhyaRefs: refs,
    active: convert("sn", row.ATIVO, row) !== false,
    sankhyaType: supplierTypeFromView(row),
    more: {
      sankhyaSupplier: viewSnapshot(row),
      sankhyaSupplierAt: new Date().toISOString(),
    },
  };
}

/**
 * Carga de fornecedores pela VW_AD_FORNECEDOR_WELL (20/11/2026): um cadastro
 * por CODPARC, tipo fornecedor, como a TGFPAR fazia. Os códigos que vieram da
 * TGFPAR (rua, bairro...) ficam: os da view só se somam.
 */
export async function upsertSuppliersFromView(
  ctx: ImportContext,
  rows: SankhyaRow[],
) {
  const contacts = await partnerContacts(rows.map((r) => r.COD_FORNECEDOR));
  for (const row of rows) {
    const key = viewCode(row.COD_FORNECEDOR);
    if (!key) {
      ctx.out.push({
        entity: "partners",
        code: code(row.COD_FORNECEDOR),
        outcome: "skipped",
        id: null,
        label: text(row, "NOME_FORNECEDOR") ?? code(row.COD_FORNECEDOR),
        reason: "sem código do fornecedor",
      });
      continue;
    }
    const data = supplierViewData(row, contacts.get(key));
    const before = findSankhyaSupplier(ctx.parties, key);
    if (before?.sankhyaRefs)
      data.sankhyaRefs = { ...before.sankhyaRefs, ...data.sankhyaRefs };
    await upsertParty(ctx, "partners", key, data);
  }
}

/* ---- Produto × fornecedor (VW_AD_PRODUTO_FORNECEDOR_WELL; 20/11/2026) ---- */

/**
 * Grava os vínculos produto × fornecedor do Sankhya em `product_suppliers`
 * (a mesma tabela dos vínculos do portal; um por par, com os portos em
 * `sankhyaPorts`). Não troca o fornecedor principal do produto nem o preço
 * da cotação: o último preço do Sankhya só entra no vínculo sem preço. Par
 * que saiu da view fica marcado (`sankhyaListed` falso), não é apagado.
 * As linhas de um mesmo produto vêm juntas (a carga não corta um produto).
 */
export async function upsertProductSuppliers(
  ctx: ImportContext,
  rows: SankhyaRow[],
) {
  const store = getStore();
  const parsed = rows
    .map(productSupplierFromView)
    .filter((r): r is ProductSupplierViewRow => r != null);
  const byProduct = new Map<string, ProductSupplierViewRow[]>();
  for (const r of parsed)
    byProduct.set(r.productCode, [...(byProduct.get(r.productCode) ?? []), r]);
  const productByCode = new Map(
    ctx.products
      .filter((p) => p.sankhyaCode)
      .map((p) => [String(Number(p.sankhyaCode)), p]),
  );
  const supplierByCode = sankhyaSuppliersByCode(ctx.parties, (c) =>
    String(Number(c)),
  );
  const productIds = [...byProduct.keys()]
    .map((c) => productByCode.get(c)?.id)
    .filter((id): id is string => !!id);
  const existing = productIds.length
    ? await store.list("product_suppliers", {
        filter: { productId: productIds },
      })
    : [];
  const now = new Date().toISOString();
  for (const [productCode, list] of byProduct) {
    const product = productByCode.get(productCode);
    if (!product) {
      ctx.out.push({
        entity: "productSuppliers",
        code: productCode,
        outcome: "skipped",
        id: null,
        label: `Produto ${productCode}`,
        reason: "produto não está no portal (rode a carga de produtos)",
      });
      continue;
    }
    const bySupplier = new Map<string, ProductSupplierViewRow[]>();
    for (const r of list)
      bySupplier.set(r.supplierCode, [
        ...(bySupplier.get(r.supplierCode) ?? []),
        r,
      ]);
    const seen = new Set<string>();
    for (const [supplierCode, ports] of bySupplier) {
      const supplier = supplierByCode.get(supplierCode);
      const label = `${product.sku ?? productCode} × ${supplier?.name ?? supplierCode}`;
      if (!supplier) {
        ctx.out.push({
          entity: "productSuppliers",
          code: `${productCode}:${supplierCode}`,
          outcome: "skipped",
          id: null,
          label,
          reason:
            "fornecedor não está no portal (rode a carga de fornecedores)",
        });
        continue;
      }
      seen.add(supplier.id);
      // O porto preferencial e o mais recente primeiro.
      const sorted = [...ports].sort(
        (a, b) =>
          Number(b.preferential) - Number(a.preferential) ||
          (b.lastPurchaseAt ?? "").localeCompare(a.lastPurchaseAt ?? ""),
      );
      const sankhyaPorts = sorted.map((p) => ({
        portCode: p.portCode,
        port: p.port,
        countryCode: p.countryCode,
        country: p.country,
        preferential: p.preferential,
        origin: p.origin,
        processes360d: p.processes360d,
        lastPurchaseAt: p.lastPurchaseAt,
        lastPrice: p.lastPrice,
        currencyCode: p.currencyCode,
        currency: p.currency,
        validated: p.validated,
        updatedAt: p.updatedAt,
      }));
      const last = [...ports]
        .filter((p) => p.lastPurchaseAt)
        .sort((a, b) =>
          (b.lastPurchaseAt ?? "").localeCompare(a.lastPurchaseAt ?? ""),
        )[0];
      const sankhya = {
        sankhyaPorts,
        sankhyaPreferential: ports.some((p) => p.preferential),
        sankhyaValidated: ports.some((p) => p.validated),
        sankhyaLastPurchaseAt: last?.lastPurchaseAt ?? null,
        sankhyaListed: true,
        sankhyaSyncedAt: now,
      };
      // Moeda do portal tem 3 letras (USD); o nome do Sankhya só se couber.
      const currency =
        last?.currency && /^[A-Z]{3}$/.test(last.currency.toUpperCase())
          ? last.currency.toUpperCase()
          : null;
      const link = existing.find(
        (l) => l.productId === product.id && l.supplierId === supplier.id,
      );
      let outcome: ImportOutcome;
      let id: string;
      if (link) {
        const priced = link.price == null && last?.lastPrice != null;
        const updated = await store.update("product_suppliers", link.id, {
          ...sankhya,
          ...(priced ? { price: last.lastPrice, currency } : {}),
        });
        replaceIn(existing, updated);
        outcome = "updated";
        id = link.id;
      } else {
        const created = await store.create("product_suppliers", {
          productId: product.id,
          supplierId: supplier.id,
          supplierSku: null,
          price: last?.lastPrice ?? null,
          currency: last?.lastPrice != null ? currency : null,
          moq: null,
          leadTimeDays: null,
          source: "sankhya",
          createdByUserId: ctx.user.id,
          ...sankhya,
        });
        existing.push(created);
        outcome = "created";
        id = created.id;
      }
      ctx.out.push({
        entity: "productSuppliers",
        code: `${productCode}:${supplierCode}`,
        outcome,
        id,
        label,
      });
    }
    // Par que estava na view e saiu: fica, marcado.
    for (const l of existing)
      if (
        l.productId === product.id &&
        l.sankhyaListed === true &&
        !seen.has(l.supplierId)
      )
        replaceIn(
          existing,
          await store.update("product_suppliers", l.id, {
            sankhyaListed: false,
            sankhyaSyncedAt: now,
          }),
        );
  }
}

/* ---- Condições de pagamento (TGFTPV) ---- */

export async function upsertPaymentConditions(
  ctx: ImportContext,
  rows: SankhyaRow[],
) {
  const store = getStore();
  const existing = await store.list("payment_conditions");
  for (const row of rows) {
    const value = Number(row.CODTIPVENDA);
    if (!Number.isInteger(value)) continue;
    const name =
      text(row, "DESCRTIPVENDA") ?? `Condição ${String(value).trim()}`;
    const active =
      row.ATIVO == null ? true : convert("sn", row.ATIVO, row) !== false;
    let found = existing.find((c) => c.code === value);
    let outcome: ImportOutcome = "existing";
    if (
      found &&
      ctx.update &&
      (found.name !== name || found.active !== active)
    ) {
      found = await store.update("payment_conditions", found.id, {
        name,
        active,
        updatedByUserId: ctx.user.id,
      });
      outcome = "updated";
    }
    if (!found) {
      found = await store.create("payment_conditions", {
        code: value,
        name,
        active,
        notes: null,
        source: "sankhya",
        updatedByUserId: ctx.user.id,
      });
      existing.push(found);
      outcome = "created";
    }
    ctx.out.push({
      entity: "paymentConditions",
      code: String(value),
      outcome,
      id: found.id,
      label: found.name,
    });
  }
}

/* ------------------------------------------------------------------------ */
/* Amostra: notas com tudo o que elas usam                                  */
/* ------------------------------------------------------------------------ */

export async function importSankhyaSet(
  user: User,
  set: ImportSet,
  erp: SankhyaErpSettings = DEFAULT_SANKHYA_ERP,
  /** Rótulo da auditoria; null = quem chamou audita (carga completa). */
  auditLabel: string | null = "sample",
): Promise<ImportLine[]> {
  const store = getStore();
  const ctx = await importContext(user, false, {
    parties: [
      ...[...set.partners, ...(set.carriers ?? [])].map((r) => code(r.CODPARC)),
      // Empresas (TSIEMP) são gravadas com o código "EMP-<CODEMP>".
      ...[...(set.companies ?? []), ...set.orders].map(
        (c) => `EMP-${code(c.CODEMP)}`,
      ),
    ],
    products: set.products.map((r) => code(r.CODPROD)),
    lines: set.groups.map((r) => code(r.CODGRUPOPROD)),
  });

  // Parceiros antes dos produtos: o fornecedor da última compra do produto
  // é ligado pelo código do parceiro.
  // Dados extras (cidade, endereço, contatos) só dos parceiros que ainda não
  // estão no portal: nos que já estão, esta carga não atualiza nada (cada
  // consulta a mais ao Sankhya atrasava a nota).
  const knownParty = new Set(
    ctx.parties.map(
      (p) =>
        `${isSankhyaSupplierType(p.type) ? "supplier" : p.type}:${p.sankhyaCode}`,
    ),
  );
  const extras = await partnerExtras([
    ...set.partners.filter(
      (r) => !knownParty.has(`supplier:${code(r.CODPARC)}`),
    ),
    ...(set.carriers ?? []).filter(
      (r) => !knownParty.has(`carrier:${code(r.CODPARC)}`),
    ),
  ]);
  const supplierByCode = new Map<string, Party>();
  for (const row of set.partners) {
    const key = code(row.CODPARC);
    supplierByCode.set(
      key,
      await upsertParty(
        ctx,
        "partners",
        key,
        partnerData(row, "supplier", extras.get(key)),
      ),
    );
  }
  const carrierByCode = new Map<string, Party>();
  for (const row of set.carriers ?? []) {
    const key = code(row.CODPARC);
    carrierByCode.set(
      key,
      await upsertParty(
        ctx,
        "carriers",
        key,
        partnerData(row, "carrier", extras.get(key)),
      ),
    );
  }

  const lineByGroup = await upsertGroups(ctx, set.groups);
  const productByCode = await upsertProducts(
    ctx,
    set.products,
    lineByGroup,
    erp.currency,
    { extrasOnlyNew: !ctx.update },
  );
  const conditionByCode = new Map(
    (await store.list("payment_conditions")).map((c) => [String(c.code), c]),
  );
  const titleNames = await titleTypeNames(set.financial);
  const customerByEmp = new Map<string, Party>();
  const companyName = (emp: string) =>
    text(
      set.companies.find((c) => code(c.CODEMP) === emp) ?? {},
      "NOMEFANTASIA",
    ) ?? `Empresa ${emp}`;
  for (const emp of [
    ...new Set(set.orders.map((o) => code(o.CODEMP)).filter(Boolean)),
  ]) {
    customerByEmp.set(
      emp,
      await upsertParty(ctx, "companies", `EMP-${emp}`, {
        type: "customer",
        name: companyName(emp),
        taxId: null,
        active: true,
      }),
    );
  }

  /* ---- Pedidos (com solicitação, itens e etapas pela TOP) ---- */
  const out = ctx.out;
  const orderByNunota = new Map<string, Order>();
  for (const row of set.orders) {
    const nunota = code(row.NUNOTA);
    const top = Number(row.CODTIPOPER);
    const [existing] = [
      ...(await store.list("orders", {
        filter: { sankhyaCode: nunota },
        limit: 1,
      })),
      ...(await store.list("orders", {
        filter: { erpNumber: nunota },
        limit: 1,
      })),
    ];
    if (existing) {
      orderByNunota.set(nunota, existing);
      out.push({
        entity: "orders",
        code: nunota,
        outcome: "existing",
        id: existing.id,
        label: `#${existing.number}`,
      });
      continue;
    }
    const target = TOP_STAGES[top];
    const supplier = supplierByCode.get(code(row.CODPARC));
    const customer = customerByEmp.get(code(row.CODEMP));
    const items = set.items.filter((i) => code(i.NUNOTA) === nunota);
    const skip = (reason: string) =>
      out.push({
        entity: "orders",
        code: nunota,
        outcome: "skipped",
        id: null,
        label: `NUNOTA ${nunota}`,
        reason,
      });
    if (!target) {
      skip(`TOP ${top} fora da tabela de etapas`);
      continue;
    }
    if (!supplier) {
      skip(`parceiro ${code(row.CODPARC)} não encontrado`);
      continue;
    }
    if (!customer) {
      skip(`empresa ${code(row.CODEMP)} não encontrada`);
      continue;
    }
    if (!items.length) {
      skip("nota sem itens");
      continue;
    }

    // Moeda: com câmbio no pedido, valores na moeda do pedido (USD); sem, R$.
    const rate = number(row, "VLRMOEDA");
    const fx = rate && rate > 0 ? rate : null;
    const currency = fx ? erp.currency : "BRL";
    const inCurrency = (v: number | null) =>
      v == null ? null : fx ? round(v / fx) : v;

    const first = items[0];
    const firstProduct = productByCode.get(code(first.CODPROD)) ?? null;
    const createdAt = isoOf(row.DTNEG) ?? new Date().toISOString();
    const erpNumber =
      erp.erpNumberField === "NUMNOTA" && code(row.NUMNOTA)
        ? code(row.NUMNOTA)
        : nunota;
    const expected = sankhyaDate(row.DTPREVENT);
    const note = [
      `Importado do Sankhya: NUNOTA ${nunota}, TOP ${top} ${target.label}`,
      fx && `câmbio ${String(fx).replace(".", ",")}`,
      expected && `previsão de entrega ${expected}`,
    ]
      .filter(Boolean)
      .join(", ");
    const request = await store.create("requests", {
      ...REQUEST_EXTRA_DEFAULTS,
      customerId: customer.id,
      createdByUserId: user.id,
      productId: firstProduct?.id ?? null,
      productName:
        text(first, "DESCRPROD") ??
        firstProduct?.name ??
        `Produto ${code(first.CODPROD)}`,
      description: note,
      specification: null,
      quantity: number(first, "QTDNEG") ?? 0,
      unit: text(first, "CODVOL") ?? "UN",
      deadline: null,
      status: "ORDERED",
      orderId: null,
      sellPrice: null,
      sellCurrency: null,
      downPaymentAmount: null,
      notes: note,
      origin: "manual",
    });
    const order = await store.create("orders", {
      ...ORDER_EXTRA_DEFAULTS,
      number: await store.nextNumber("order_number"),
      requestId: request.id,
      customerId: customer.id,
      supplierId: supplier.id,
      lineId: firstProduct?.lineId ?? null,
      status: "ORDER_CREATED",
      currentStageId: null,
      fobTotal: inCurrency(number(row, "VLRNOTA")),
      fobCurrency: currency,
      sellPrice: null,
      sellCurrency: null,
      erpSyncStatus: "synced",
      erpNumber,
      sankhyaCode: nunota,
      sankhyaSyncedAt: syncedNow(),
      // Agência de arte da linha (dono, 13/11/2026).
      agencyId: await (
        await import("@/lib/services/line-agency")
      ).lineAgencyOf(firstProduct?.lineId),
      brokerId: null,
      shippingLineId: null,
      carrierId: carrierByCode.get(code(row.CODPARCTRANSP))?.id ?? null,
      closedAt: null,
      notes: [note, text(row, "OBSERVACAO")].filter(Boolean).join("\n"),
      incoterm: convert("incoterm", row.CIF_FOB, row) as string | null,
      paymentConditionId:
        conditionByCode.get(code(row.CODTIPVENDA))?.id ?? null,
      fxRate: fx,
      sankhyaRefs: refsOf(row),
    });
    await store.update("requests", request.id, { orderId: order.id });
    // Itens em paralelo, 8 por vez (um por um custava uma ida ao banco cada).
    const createItem = async (item: SankhyaRow) => {
      const product = productByCode.get(code(item.CODPROD)) ?? null;
      await store.create("order_items", {
        orderId: order.id,
        productId: product?.id ?? null,
        name:
          text(item, "DESCRPROD") ??
          product?.name ??
          `Produto ${code(item.CODPROD)}`,
        quantity: number(item, "QTDNEG") ?? 0,
        unit: text(item, "CODVOL") ?? "UN",
        unitPrice: inCurrency(number(item, "VLRUNIT")),
        sankhyaCode: code(item.SEQUENCIA) || null,
        sankhyaRefs: refsOf(item),
      });
    };
    for (let i = 0; i < items.length; i += 8)
      await Promise.all(items.slice(i, i + 8).map(createItem));
    await createOrderRequirements(order, undefined, { shadow: true });
    await advanceMilestones(order.id, top, createdAt);
    const saved = (await store.get("orders", order.id)) ?? order;
    orderByNunota.set(nunota, saved);
    out.push({
      entity: "orders",
      code: nunota,
      outcome: "created",
      id: order.id,
      label: `#${order.number} · ${target.label}`,
    });
  }

  /* ---- Financeiro (títulos das notas, em R$) ---- */
  for (const row of set.financial) {
    const key = code(row.NUFIN);
    const [existing] = await store.list("payments", {
      filter: { sankhyaCode: key },
      limit: 1,
    });
    if (existing) {
      out.push({
        entity: "financial",
        code: key,
        outcome: "existing",
        id: existing.id,
        label: `NUFIN ${key}`,
      });
      continue;
    }
    const order = orderByNunota.get(code(row.NUNOTA));
    const direction = convert("recDesp", row.RECDESP, row) as
      "customer_in" | "supplier_out" | null;
    const amount = number(row, "VLRDESDOB");
    if (!order || !direction || amount == null) {
      out.push({
        entity: "financial",
        code: key,
        outcome: "skipped",
        id: null,
        label: `NUFIN ${key}`,
        reason: !order
          ? "pedido da nota não importado"
          : !direction
            ? "RECDESP sem direção"
            : "sem valor",
      });
      continue;
    }
    const status = convert("paidAt", row.DHBAIXA, row) as
      "pending" | "confirmed" | "received";
    const payment = await store.create("payments", {
      ...PAYMENT_EXTRA_DEFAULTS,
      orderId: order.id,
      requestId: null,
      direction,
      amount,
      currency: "BRL",
      fxRate: order.fxRate ?? null,
      method: titleNames.get(code(row.CODTIPTIT)) ?? "Sankhya",
      status,
      proofDocumentId: null,
      registeredByUserId: user.id,
      confirmedByUserId: status === "pending" ? null : user.id,
      confirmedAt: status === "pending" ? null : isoOf(row.DHBAIXA),
      note: [
        `Sankhya NUFIN ${key}`,
        sankhyaDate(row.DTVENC) && `vencimento ${sankhyaDate(row.DTVENC)}`,
        text(row, "HISTORICO"),
      ]
        .filter(Boolean)
        .join(" · "),
      sankhyaCode: key,
      sankhyaRefs: refsOf(row),
    });
    out.push({
      entity: "financial",
      code: key,
      outcome: "created",
      id: payment.id,
      label: `NUFIN ${key} · R$ ${amount}`,
    });
  }

  if (auditLabel) await auditImport(user, auditLabel, out);
  return out;
}

/* ---- Locais de estoque (TGFLOC) ---- */

export async function upsertStockLocations(
  ctx: ImportContext,
  rows: SankhyaRow[],
) {
  const store = getStore();
  const existing = await store.list("stock_locations");
  for (const row of rows) {
    const key = code(row.CODLOCAL);
    const codeNum = Number(key);
    if (!Number.isInteger(codeNum)) continue;
    const name =
      text(row, "DESCRLOCAL") ?? text(row, "DESCRICAO") ?? `Local ${key}`;
    const active = convert("sn", row.ATIVO, row) !== false;
    const found = existing.find((l) => l.code === codeNum);
    if (found) {
      await store.update("stock_locations", found.id, {
        name,
        active,
        sankhyaCode: key,
      });
      ctx.out.push({
        entity: "stockLocations",
        code: key,
        outcome: "updated",
        id: found.id,
        label: `${key} ${name}`,
      });
    } else {
      const created = await store.create("stock_locations", {
        code: codeNum,
        name,
        active,
        notes: null,
        sankhyaCode: key,
      });
      existing.push(created);
      ctx.out.push({
        entity: "stockLocations",
        code: key,
        outcome: "created",
        id: created.id,
        label: `${key} ${name}`,
      });
    }
  }
}

/* ---- Saldos de estoque por local (TGFEST) ---- */

/**
 * Deixa o saldo do portal igual ao do Sankhya em cada produto e local: grava
 * a diferença como movimentação "Saldo do Sankhya". Rodar de novo só grava o
 * que mudou. Produto sem vínculo é pulado; local sem cadastro é criado.
 */
export async function applyStockBalances(
  ctx: ImportContext,
  rows: SankhyaRow[],
) {
  const store = getStore();
  const locations = await store.list("stock_locations");
  const productIds = new Map(
    ctx.products.filter((p) => p.sankhyaCode).map((p) => [p.sankhyaCode!, p]),
  );
  const ids = [
    ...new Set(
      rows
        .map((r) => productIds.get(code(r.CODPROD))?.id)
        .filter(Boolean) as string[],
    ),
  ];
  const movements = ids.length
    ? await store.list("stock_movements", { filter: { productId: ids } })
    : [];
  for (const row of rows) {
    const prod = code(row.CODPROD);
    const loc = code(row.CODLOCAL);
    const product = productIds.get(prod);
    const label = `CODPROD ${prod} · local ${loc}`;
    if (!product) {
      ctx.out.push({
        entity: "stockBalances",
        code: `${prod}/${loc}`,
        outcome: "skipped",
        id: null,
        label,
        reason: "produto não carregado",
      });
      continue;
    }
    let location = locations.find((l) => String(l.code) === loc);
    if (!location && Number.isInteger(Number(loc))) {
      location = await store.create("stock_locations", {
        code: Number(loc),
        name: `Local ${loc}`,
        active: true,
        notes: "Criado pela carga de saldos",
        sankhyaCode: loc,
      });
      locations.push(location);
    }
    const target = number(row, "ESTOQUE") ?? 0;
    const current = movements
      .filter(
        (m) =>
          m.productId === product.id &&
          (m.locationId ?? null) === (location?.id ?? null),
      )
      .reduce((sum, m) => sum + m.quantity, 0);
    const delta = round(target - current, 6);
    if (Math.abs(delta) < 1e-6) {
      ctx.out.push({
        entity: "stockBalances",
        code: `${prod}/${loc}`,
        outcome: "existing",
        id: product.id,
        label: `${product.name} · ${loc}: ${target}`,
      });
      continue;
    }
    const movement = await store.create("stock_movements", {
      productId: product.id,
      kind: "sankhya_balance",
      quantity: delta,
      unit: "UN",
      orderId: null,
      countId: null,
      countItemId: null,
      note: `Saldo do Sankhya: local ${loc} = ${target}`,
      createdByUserId: ctx.user.id,
      processEventId: null,
      locationId: location?.id ?? null,
    });
    movements.push(movement);
    ctx.out.push({
      entity: "stockBalances",
      code: `${prod}/${loc}`,
      outcome: current ? "updated" : "created",
      id: product.id,
      label: `${product.name} · ${loc}: ${target}`,
    });
  }
}

export async function auditImport(
  user: User,
  scope: string,
  out: ImportLine[],
  /** Sem `lines`, só o resumo (rodada diária dos cadastros). */
  { lines = true }: { lines?: boolean } = {},
) {
  const count = (o: ImportOutcome) => out.filter((l) => l.outcome === o).length;
  await audit(
    user,
    "sankhya.import",
    "sankhya",
    scope,
    `Carga do Sankhya (${scope}): ${count("created")} criados, ${count("updated")} atualizados, ${count("linked")} vinculados, ${count("existing")} já existiam, ${count("skipped")} ignorados${count("protected") ? `, ${count("protected")} protegidos (envio ao Sankhya pendente)` : ""}`,
    null,
    lines
      ? {
          lines: out.slice(0, 500).map(({ entity, code: c, outcome, id }) => ({
            entity,
            code: c,
            outcome,
            id,
          })),
        }
      : null,
  );
}

/*
 * Histórico em espera até o go-live (decisão do dono, 13/11/2026): as etapas
 * e pendências dos pedidos da carga do histórico nascem com `held` e ficam
 * fora das listas gerais (store.ts, `hidesHeld`). O botão Configurações →
 * Go-live tira a marca e desliga esta (src/lib/services/go-live.ts).
 */

/**
 * Pedido histórico pelos marcos (fase 5d, docs/SANKHYA.md): TOP → marco
 * (`topMilestone`). Os itens dos marcos antes do marco da TOP ficam feitos
 * (e os que nasciam nas situações antigas antes da situação da TOP, como
 * antes); FINALIZADO encerra tudo. Fase 5g: sem etapas; os marcos são
 * sincronizados em sombra, com a espera do pedido e sem avisos nem eventos,
 * e gravam `orders.status` derivado do marco atual.
 */
async function advanceMilestones(orderId: string, top: number, at: string) {
  const target = TOP_STAGES[top];
  if (!target) return;
  const milestone = topMilestone(top);
  const store = getStore();
  const [order, requirements] = await Promise.all([
    store.get("orders", orderId),
    store.list("requirements", { filter: { orderId } }),
  ]);
  if (!order) return;
  const closed = !!target.closed;
  const targetRank = milestone ? milestoneRank(milestone) : 0;
  const targetIndex = STAGE_KEYS.indexOf(target.stage);
  const { historyHoldActive } = await import("@/lib/services/go-live");
  const holding = await historyHoldActive();
  const hold = holding ? { held: true } : {};
  // Feito pela carga: o pedido encerrado, o item de um marco antes do da
  // TOP ou da situação antiga antes da dela.
  const before = (req: (typeof requirements)[number]) => {
    if (closed) return true;
    const key = milestoneOfItem(req);
    if (key && milestoneRank(key) < targetRank) return true;
    const group = legacyGroupOfItem(req, order);
    return !!group && STAGE_KEYS.indexOf(group) < targetIndex;
  };
  // As gravações vão em paralelo (uma por vez, a nota levava ~15 s só aqui).
  const writes: Array<() => Promise<unknown>> = [];
  for (const req of requirements)
    if (req.status === "pending" && before(req))
      writes.push(() =>
        store.update("requirements", req.id, {
          status: "done",
          note: "Marco concluído no Sankhya (carga do histórico)",
          submittedAt: at,
          ...hold,
        }),
      );
    else if (holding)
      writes.push(() => store.update("requirements", req.id, hold));
  for (let i = 0; i < writes.length; i += 8)
    await Promise.all(writes.slice(i, i + 8).map((w) => w()));
  // A situação da TOP (fase 5g: os marcos sincronizados a seguir só a
  // levam para a frente, `legacyStatusOf`).
  await store.update("orders", orderId, {
    status: closed ? "CLOSED" : target.stage,
    currentStageId: null,
    closedAt: closed ? at : null,
    ...hold,
  });
  // Fase 5b (docs/MILESTONES.md): os marcos do pedido em sombra, na hora (a
  // carga pode ter milhares de pedidos numa requisição), com a marca de
  // espera do pedido e nunca avisando. Falha não para a carga: a migração
  // refaz.
  try {
    const { syncMilestones } = await import("@/lib/services/order-milestones");
    await syncMilestones(orderId, { shadow: true });
  } catch (error) {
    console.error("[milestones] carga do Sankhya", orderId, error);
  }
}
