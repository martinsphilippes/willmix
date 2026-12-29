import "server-only";
import {
  getStore,
  LINE_EXTRA_DEFAULTS,
  PARTY_EXTRA_DEFAULTS,
  PRODUCT_EXTRA_DEFAULTS,
  type Party,
  type Product,
  type ProductLine,
  type User,
  type PaymentCondition,
} from "@/lib/db";
import { DEFAULT_PREPARATION_REQUIREMENTS } from "@/lib/workflow/templates";
import { audit } from "@/lib/services/audit";
import type { SankhyaRow } from "./sankhya-client";
import { convert, isInternalGroup, refsOf } from "./sankhya-mapping";
import {
  boxEanFields,
  productSupplierFromView,
  viewSnapshot,
  type ProductSupplierViewRow,
} from "./sankhya-views";
import {
  partnerContacts,
  partnerExtras,
  productExtras,
  type PartnerExtra,
  type ProductExtra,
} from "./sankhya-relations";
import { DEFAULT_SANKHYA_ERP, getSankhyaErpSettings } from "./sankhya-settings";
import { pendingPartySync, pendingProductSync } from "@/lib/sankhya-pending";
import {
  findSankhyaPartner,
  findSankhyaSupplier,
  isSankhyaSupplierType,
  sankhyaSuppliersByCode,
  supplierTypeFromView,
  carrierFlag,
  sankhyaPartnerType,
} from "@/lib/sankhya-supplier";

/*
 * Grava no portal o que veio do Sankhya (aba Carga do Sankhya; docs/SANKHYA.md):
 * a carga completa de cadastros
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
  /**
   * Contexto só com os cadastros do lote (carga completa, 07/12/2026): quem
   * precisa de um parceiro fora do escopo o busca por `ensureParties`.
   */
  scoped?: boolean;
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
  /** "all": a tabela inteira (poucas linhas; o grupo também casa pelo nome). */
  lines: string[] | "all";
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
    scope.lines === "all"
      ? store.list("product_lines")
      : byCodes("product_lines", scope.lines),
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
    scoped: true,
  };
}

/**
 * Contexto com escopo: traz os parceiros destes códigos que ainda não estão
 * nele (o fornecedor da última nota de importação só se conhece no meio da
 * gravação dos produtos). Sem escopo, já tem todos.
 */
export async function ensureParties(ctx: ImportContext, codes: string[]) {
  if (!ctx.scoped) return;
  const have = new Set(ctx.parties.map((p) => p.sankhyaCode));
  const missing = [...new Set(codes.filter((c) => c && !have.has(c)))];
  if (!missing.length) return;
  const found = await getStore().list("parties", {
    filter: { sankhyaCode: missing } as never,
  });
  const ids = new Set(ctx.parties.map((p) => p.id));
  for (const p of found as Party[]) if (!ids.has(p.id)) ctx.parties.push(p);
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
    // DUN-14 das caixas (técnico, 15/12/2026): o Sankhya gera; só com o
    // código preenchido (vazio não apaga o que o portal já tem).
    ...boxEanFields(row),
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
function supplierCodeOf(row: SankhyaRow, extra: ProductExtra | undefined) {
  const principal = code(row.CODPARCFORN);
  return principal && principal !== "0"
    ? String(Number(principal))
    : (extra?.supplierCode ?? null);
}

function productExtraFields(
  ctx: ImportContext,
  row: SankhyaRow,
  extra: ProductExtra | undefined,
  currency: string,
) {
  // Fornecedor principal do cadastro do produto (TGFPRO.CODPARCFORN; dono,
  // 20/11/2026) antes do fornecedor da última nota de importação. Só preenche
  // o produto sem fornecedor no portal.
  const supplierCode = supplierCodeOf(row, extra);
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
  await ensureParties(
    ctx,
    [
      ...rows.map((r) => supplierCodeOf(r, undefined)),
      ...[...extras.values()].map((e) => e?.supplierCode ?? ""),
    ].filter((c): c is string => !!c),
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
  /**
   * Cadastro do código a usar antes do fornecedor: o de outro tipo que já é
   * o desta linha (a Transportadora do código; dono, 07/12/2026).
   */
  matchType?: Party["type"] | null;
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
    (data.matchType
      ? ctx.parties.find(
          (p) => p.sankhyaCode === key && p.type === data.matchType,
        )
      : undefined) ??
    (data.type === "supplier"
      ? findSankhyaPartner(ctx.parties, key)
      : ctx.parties.find((p) => p.sankhyaCode === key && p.type === data.type));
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
        // Supplier/Trading e Factory nascidos no portal também são o
        // fornecedor do Sankhya (vão com o AD_TIPOFORN; 03/12/2026).
        (p.type === data.type ||
          (data.type === "supplier" && isSankhyaSupplierType(p.type))) &&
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
      await upsertParty(ctx, "partners", key, {
        ...partnerData(row, "supplier", extra),
        // Transportadora pela TGFPAR (dono, 07/12/2026).
        ...carrierMatch(ctx, key, row),
      });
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
 * O cadastro e o tipo de uma linha de fornecedor do Sankhya (Transportadora;
 * dono, 07/12/2026): com a marca de transportadora, a Transportadora do
 * código, quando já existe, é o cadastro desta linha (não vira outra
 * Transportadora no Fornecedor de mesmo código).
 */
function carrierMatch(ctx: ImportContext, key: string, row: SankhyaRow) {
  const carrier =
    carrierFlag(row) === true
      ? ctx.parties.find((p) => p.sankhyaCode === key && p.type === "carrier")
      : undefined;
  const before = carrier ?? findSankhyaPartner(ctx.parties, key);
  return {
    before,
    matchType: carrier ? ("carrier" as const) : null,
    sankhyaType: sankhyaPartnerType(row, before?.type),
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
    const match = carrierMatch(ctx, key, row);
    data.matchType = match.matchType;
    data.sankhyaType = match.sankhyaType;
    const before = match.before;
    if (before?.sankhyaRefs)
      data.sankhyaRefs = { ...before.sankhyaRefs, ...data.sankhyaRefs };
    await upsertParty(ctx, "partners", key, data);
  }
}

/* ---- Produto × fornecedor (VW_AD_PRODUTO_FORNECEDOR_WELL; 20/11/2026) ---- */

/** Valor estável para comparar (chaves em ordem; ausente = nulo). */
function stable(v: unknown): string {
  if (v === undefined || v === null) return "null";
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (typeof v === "object")
    return `{${Object.keys(v as Record<string, unknown>)
      .sort()
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .map(
        (k) =>
          `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`,
      )
      .join(",")}}`;
  return JSON.stringify(v);
}

/**
 * A ligação já tem o que o Sankhya manda (portos, preferencial, validado,
 * última compra e "na view"); a data da sincronização não conta.
 */
export function sameSankhyaLink(linkRow: object, sankhyaRow: object): boolean {
  const link = linkRow as Record<string, unknown>;
  const sankhya = sankhyaRow as Record<string, unknown>;
  return Object.keys(sankhya)
    .filter((k) => k !== "sankhyaSyncedAt")
    .every((k) =>
      k === "sankhyaLastPurchaseAt"
        ? sameInstant(link[k], sankhya[k])
        : stable(link[k]) === stable(sankhya[k]),
    );
}

/** Mesma data, escrita de jeitos diferentes (o banco devolve com fuso). */
function sameInstant(a: unknown, b: unknown): boolean {
  if (a == null || b == null) return a == null && b == null;
  const x = Date.parse(String(a));
  const y = Date.parse(String(b));
  return Number.isNaN(x) || Number.isNaN(y) ? a === b : x === y;
}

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
        if (!priced && sameSankhyaLink(link, sankhya)) {
          // Nada mudou no Sankhya: não regrava (dono, 03/12/2026). A carga
          // regravava as ~140 mil ligações toda noite, levava mais de 2 h e
          // ficava mais exposta ao corte de conexão.
          outcome = "existing";
        } else {
          const updated = await store.update("product_suppliers", link.id, {
            ...sankhya,
            ...(priced ? { price: last.lastPrice, currency } : {}),
          });
          replaceIn(existing, updated);
          outcome = "updated";
        }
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

/**
 * A situação depois da carga: a escolha feita no portal (toggle "Ativa";
 * dono, 22/12/2026) vence a do Sankhya enquanto as duas forem diferentes;
 * quando o Sankhya concorda, a condição volta a seguir o Sankhya.
 */
function conditionActive(
  c: Pick<PaymentCondition, "activeOverride">,
  sankhya: boolean,
): { active: boolean; activeOverride: boolean | null } {
  const chosen = c.activeOverride ?? null;
  return chosen === null || chosen === sankhya
    ? { active: sankhya, activeOverride: null }
    : { active: chosen, activeOverride: chosen };
}

/** A carga muda a situação (ou a escolha) desta condição? */
const activeChanges = (
  c: PaymentCondition,
  next: ReturnType<typeof conditionActive>,
) =>
  c.active !== next.active ||
  (c.activeOverride ?? null) !== next.activeOverride;

export async function upsertPaymentConditions(
  ctx: ImportContext,
  rows: SankhyaRow[],
) {
  const store = getStore();
  const existing = await store.list("payment_conditions");
  // Uma linha por código (a consulta antiga agrupa; a nova já traz só a
  // versão mais nova, mas um empate de DHALTER repete o código).
  const byCode = new Map<number, SankhyaRow>();
  for (const row of rows) byCode.set(Number(row.CODTIPVENDA), row);
  for (const row of byCode.values()) {
    const value = Number(row.CODTIPVENDA);
    if (!Number.isInteger(value)) continue;
    const name =
      text(row, "DESCRTIPVENDA") ?? `Condição ${String(value).trim()}`;
    const active =
      row.ATIVO == null ? true : convert("sn", row.ATIVO, row) !== false;
    let found = existing.find((c) => c.code === value);
    let outcome: ImportOutcome = "existing";
    const next = found && conditionActive(found, active);
    if (
      found &&
      next &&
      ctx.update &&
      (found.name !== name || activeChanges(found, next))
    ) {
      found = await store.update("payment_conditions", found.id, {
        name,
        ...next,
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

/**
 * Nome da condição na linha da view de importação: a coluna de descrição que
 * vier (o dicionário da view ainda não chegou), senão "Condição N".
 */
export function importConditionName(row: SankhyaRow, code: number): string {
  for (const key of [
    "DESCRICAO",
    "DESCR_TIPO_NEGOCIACAO",
    "DESCRTIPVENDA",
    "TIPO_NEGOCIACAO",
    "NOME_TIPO_NEGOCIACAO",
    "CONDICAO",
    "NOME",
  ]) {
    const v = text(row, key);
    if (v) return v;
  }
  const other = Object.keys(row).find(
    (k) => /DESCR|NOME/.test(k.toUpperCase()) && text(row, k),
  );
  return (other && text(row, other)) || `Condição ${code}`;
}

/**
 * Condições pela VW_AD_CONDPAGTO_IMPORT_WELL (técnico do Sankhya e dono,
 * 03/12/2026): as da view ficam ativas, com o nome dela; as do Sankhya que
 * não estão na view ficam inativas (não são apagadas, e a parte do portal,
 * parcelas, alçada e juros, fica guardada). A condição criada no portal não
 * muda. View vazia: nada muda (não desliga tudo por uma leitura ruim).
 */
export async function upsertImportConditions(
  ctx: ImportContext,
  rows: SankhyaRow[],
) {
  const store = getStore();
  const existing = await store.list("payment_conditions");
  const byCode = new Map<number, SankhyaRow>();
  for (const row of rows) {
    const value = Number(row.COD_TIPO_NEGOCIACAO ?? row.CODTIPVENDA);
    if (Number.isInteger(value)) byCode.set(value, row);
  }
  if (!byCode.size) return;
  for (const [value, row] of byCode) {
    const name = importConditionName(row, value);
    let found = existing.find((c) => c.code === value);
    let outcome: ImportOutcome = "existing";
    const next = found && conditionActive(found, true);
    if (found && next && (found.name !== name || activeChanges(found, next))) {
      found = await store.update("payment_conditions", found.id, {
        name,
        ...next,
        updatedByUserId: ctx.user.id,
      });
      outcome = "updated";
    }
    if (!found) {
      found = await store.create("payment_conditions", {
        code: value,
        name,
        active: true,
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
  for (const c of existing) {
    if (c.source === "portal" || byCode.has(c.code)) continue;
    const next = conditionActive(c, false);
    if (activeChanges(c, next)) {
      await store.update("payment_conditions", c.id, {
        ...next,
        updatedByUserId: ctx.user.id,
      });
      ctx.out.push({
        entity: "paymentConditions",
        code: String(c.code),
        outcome: "updated",
        id: c.id,
        label: c.name,
        reason: "fora da lista de importação do Sankhya",
      });
    }
  }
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
