import "server-only";
import { isTestId } from "@/lib/test-seed/ids";
import {
  getStore,
  type Order,
  type Party,
  type Product,
  type ProductLine,
  type User,
} from "@/lib/db";
import {
  callService,
  datasetSave,
  loadRecords,
  upsertNoteItems,
  type NoteInput,
  executeQuery,
} from "./sankhya-client";
import { sqlTerm } from "./sankhya-dictionary";
import {
  isSankhyaSupplierType,
  sankhyaSupplierTypeToSend,
} from "@/lib/sankhya-supplier";
import { awaitingApproval } from "@/lib/product-approval";
import { fromSankhyaLoad } from "@/lib/sankhya-origin";
import { importOrderOf } from "@/lib/services/import-order";
import { importNoteItem } from "@/lib/inquiry-order-terms";
import {
  pendingKind,
  SYNC_PARTY_TYPES,
  syncedStamp,
  type SyncKind,
} from "@/lib/sankhya-pending";
import {
  getSankhyaErpSettings,
  type SankhyaErpSettings,
} from "./sankhya-settings";

/*
 * Sincronização portal → Sankhya (fase 3; docs/SANKHYA.md, decisões 8 e 14):
 * fornecedor, cliente e produto novos no portal são incluídos no Sankhya;
 * alterações vão para lá; itens do pedido ligado (quantidade, preço, item
 * novo) também. Pedido novo e cancelamento seguem as regras de processo
 * (docs/PROCESSES.md).
 *
 * Pendente = criado a partir de `syncSince` (gravado ao ligar a execução) e
 * sem código do Sankhya, ou alterado depois da última sincronização
 * (`sankhyaSyncedAt`). O que veio da carga já nasce sincronizado e nunca volta
 * duplicado; antes de incluir, procura no Sankhya pelo CNPJ/nome ou pelo SKU
 * (REFFORN) e só vincula quando já existe.
 *
 * Roda: logo depois das telas principais de cadastro gravarem, no job diário
 * (/api/jobs/reminders) e no botão "Sincronizar
 * agora" (Configurações → Processos). Com a execução desligada, não escreve
 * nada. Cada envio fica em process_events (evento sync:*).
 */

export type SyncEntity = "party" | "product" | "order";
// As regras puras do que está pendente ficam em src/lib/sankhya-pending.ts
// (a carga do Sankhya usa as mesmas para proteger o cadastro com envio
// pendente).
export { pendingKind, syncedStamp, type SyncKind };

const later = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? "") > (b ?? "") ? (a ?? "") : (b ?? "");

/**
 * Produto da Consulta ainda sem código do Sankhya: é o do Cadastrar produto
 * (docs/PRODUCT_REGISTRATION.md), em que o SKU nasce na inclusão. Quem o
 * envia é a tela de cadastro, com os campos dela e o "Enviar de novo". A
 * inclusão genérica daqui não o acha depois (procura pelo SKU) e incluiria
 * outro produto no Sankhya a cada rodada (02/12/2026). `inRegistration`: o
 * produto está ligado a um item de consulta (`supplier_requests.productId`).
 * O produto do "Novo produto" segue na inclusão genérica, como antes.
 */
export const sentByRegistration = (
  product: Pick<Product, "sankhyaCode">,
  inRegistration: boolean,
) => !product.sankhyaCode && inRegistration;

/** Produtos ligados a um item de consulta (os do Cadastrar produto). */
async function registrationProductIds(only?: string): Promise<Set<string>> {
  const rows = await getStore()
    .list("supplier_requests", only ? { filter: { productId: only } } : {})
    .catch(() => []);
  return new Set(
    rows.map((r) => r.productId).filter((id): id is string => !!id),
  );
}

const digits = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "");

/** Colunas de endereço do Parceiro guardadas nos códigos (sankhyaRefs). */
const ADDRESS_REFS = [
  "CODCID",
  "CODEND",
  "CODBAI",
  "NUMEND",
  "COMPLEMENTO",
  "CEP",
] as const;

/** Puro: campos do Parceiro (TGFPAR) a partir do cadastro do portal. */
export function partnerValues(
  party: Party,
  erp: SankhyaErpSettings,
  kind: SyncKind,
  /** Códigos achados no Sankhya na hora (ex.: CODCID pela cidade). */
  resolved: Record<string, string | number> = {},
  /** Tipo do fornecedor a gravar (AD_TIPOFORN); nulo: não muda. */
  supplierType: string | null = null,
): Record<string, string | number | null> {
  const doc = digits(party.taxId);
  // Endereço: os códigos que vieram do Sankhya (carga) ou achados agora.
  const refs = party.sankhyaRefs ?? {};
  const address = Object.fromEntries(
    ADDRESS_REFS.filter((k) => refs[k] != null || resolved[k] != null).map(
      (k) => [k, resolved[k] ?? refs[k]],
    ),
  );
  return {
    ...(kind === "create" ? (erp.partnerDefaults ?? {}) : {}),
    ...(kind === "create" ? address : {}),
    NOMEPARC: party.name,
    ...(kind === "create" || party.legalName
      ? { RAZAOSOCIAL: party.legalName || party.name }
      : {}),
    TIPPESSOA:
      party.personType === "F" || party.personType === "J"
        ? party.personType
        : doc.length === 11
          ? "F"
          : "J",
    ...(party.stateRegistration
      ? { IDENTINSCESTAD: party.stateRegistration }
      : {}),
    CGC_CPF: doc || null,
    EMAIL: party.email,
    TELEFONE: party.phone,
    ATIVO: party.active ? "S" : "N",
    ...(isSankhyaSupplierType(party.type)
      ? { FORNECEDOR: "S" }
      : party.type === "carrier"
        ? // Transportadora (dono, 07/12/2026): a marca do Sankhya, não cliente.
          { TRANSPORTADORA: "S" }
        : { CLIENTE: "S" }),
    ...(supplierType ? { AD_TIPOFORN: supplierType } : {}),
  };
}

const meters = (cm: number | null | undefined) =>
  cm == null ? null : Math.round((cm / 100) * 10000) / 10000;

/** Puro: campos do Produto (TGFPRO) a partir do cadastro do portal. */
export function productValues(
  product: Product,
  line: ProductLine | null,
  erp: SankhyaErpSettings,
  kind: SyncKind,
): Record<string, string | number | null> {
  const pack = !!(
    product.packHeightCm &&
    product.packWidthCm &&
    product.packLengthCm
  );
  return {
    ...(kind === "create" ? (erp.productDefaults ?? {}) : {}),
    DESCRPROD: product.name,
    REFFORN: product.sku,
    REFERENCIA: product.ean ?? null,
    NCM: digits(product.ncm) || null,
    CODVOL: erp.codVol || "UN",
    CODGRUPOPROD: line?.sankhyaCode ?? null,
    PESOBRUTO: product.grossWeightKg,
    PESOLIQ: product.netWeightKg,
    // ALTURA/LARGURA/ESPESSURA são da embalagem individual (técnico,
    // 28/11/2026; informadas no Die Cut, dono, 15/12/2026); sem elas, as da
    // peça, como antes.
    ALTURA: meters(pack ? product.packHeightCm : product.heightCm),
    LARGURA: meters(pack ? product.packWidthCm : product.widthCm),
    ESPESSURA: meters(pack ? product.packLengthCm : product.lengthCm),
    ...(product.brand ? { MARCA: product.brand } : {}),
    ATIVO: product.active ? "S" : "N",
  };
}

type Logged = {
  status: "done" | "skipped" | "error";
  detail: string;
  code?: string | null;
};

const errorText = (error: unknown) => {
  const e = error as { code?: string; detail?: string; message?: string };
  return `${e.code ?? "error"}: ${e.detail ?? e.message ?? String(error)}`.slice(
    0,
    1500,
  );
};

async function log(
  user: User | null,
  entity: SyncEntity,
  id: string,
  kind: SyncKind,
  result: Logged,
  extra: { orderId?: string | null; nunota?: string | null } = {},
) {
  try {
    await getStore().create("process_events", {
      event: `sync:${entity}:${kind}`,
      requestId: null,
      orderId: extra.orderId ?? null,
      stockAction: "none",
      sankhyaAction: kind,
      top: null,
      status: result.status,
      detail: result.detail,
      nunotaBefore: extra.nunota ?? null,
      nunotaAfter: extra.nunota ?? null,
      createdByUserId: user?.id ?? null,
      entity,
      entityId: id,
    });
  } catch (error) {
    console.error("[sankhya-sync] log", error);
  }
}

async function findPartner(party: Party): Promise<string | null> {
  const doc = digits(party.taxId);
  const where = doc ? "CGC_CPF = ?" : "NOMEPARC = ?";
  const value = doc || party.name;
  const found = await loadRecords({
    entity: "Parceiro",
    fields: "CODPARC",
    where,
    params: [{ type: "S", value }],
  });
  const code = found.rows[0]?.CODPARC;
  return code == null ? null : String(code);
}

async function findProduct(product: Product): Promise<string | null> {
  if (!product.sku) return null;
  const found = await loadRecords({
    entity: "Produto",
    fields: "CODPROD",
    where: "REFFORN = ?",
    params: [{ type: "S", value: product.sku }],
  });
  const code = found.rows[0]?.CODPROD;
  return code == null ? null : String(code);
}

/**
 * O valor do `AD_TIPOFORN` como o Sankhya o guarda: a opção do dicionário
 * (TDDOPC da TGFPAR) cujo valor ou nome é a palavra (FABRICA, TRADING ou
 * SUPPLIER, sem caixa nem acento). Sem dicionário ou sem a opção: a própria
 * palavra, que é o que a view mostra.
 */
let tipoFornOptions: Promise<Array<{ value: string; label: string }>> | null =
  null;
export function supplierTypeOptionOf(
  word: string,
  options: ReadonlyArray<{ value: string; label: string }>,
): string {
  const fold = (v: string) =>
    v
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/[^A-Z]/g, "");
  const want = fold(word);
  const hit =
    options.find((o) => fold(o.value) === want) ??
    options.find((o) => fold(o.label) === want) ??
    options.find((o) => fold(o.label).startsWith(want));
  return hit ? hit.value : word;
}
async function supplierTypeOption(word: string | null): Promise<string | null> {
  if (!word) return null;
  tipoFornOptions ??= executeQuery(
    "SELECT O.VALOR, O.OPCAO FROM TDDOPC O JOIN TDDCAM C ON C.NUCAMPO = O.NUCAMPO WHERE C.NOMETAB = 'TGFPAR' AND C.NOMECAMPO = 'AD_TIPOFORN'",
  )
    .then((t) =>
      t.rows.map((r) => ({
        value: String(r.VALOR ?? "").trim(),
        label: String(r.OPCAO ?? "").trim(),
      })),
    )
    .catch((error) => {
      console.error("[sankhya-sync] AD_TIPOFORN", error);
      tipoFornOptions = null;
      return [];
    });
  return supplierTypeOptionOf(word, await tipoFornOptions);
}

/** Fornecedor ou cliente → Parceiro no Sankhya (inclui, vincula ou altera). */
export async function syncParty(
  user: User | null,
  party: Party,
  erp: SankhyaErpSettings,
  kind: SyncKind,
): Promise<Logged> {
  if (isTestId(party.id))
    throw new Error("empresa da carga de teste não vai ao Sankhya");
  const store = getStore();
  let result: Logged;
  try {
    let code = party.sankhyaCode ?? null;
    if (kind === "create") {
      code = await findPartner(party);
      if (!code) {
        const supplierType = await supplierTypeOption(
          sankhyaSupplierTypeToSend(party.type, party.sankhyaSupplier, true),
        );
        // Cadastro nascido no portal: acha o CODCID pela cidade "Nome - UF".
        const resolved = party.sankhyaRefs?.CODCID
          ? {}
          : await cityCode(party.city);
        await datasetSave({
          entity: "Parceiro",
          values: partnerValues(party, erp, "create", resolved, supplierType),
        });
        code = await findPartner(party);
        if (!code) throw new Error("incluído, mas não achei o CODPARC");
        result = {
          status: "done",
          detail: `Sankhya: parceiro ${code} incluído`,
          code,
        };
      } else {
        // Já existe lá: vincula e manda o que o portal tem.
        await datasetSave({
          entity: "Parceiro",
          pk: { CODPARC: code },
          values: partnerValues(
            party,
            erp,
            "update",
            {},
            await supplierTypeOption(
              sankhyaSupplierTypeToSend(
                party.type,
                party.sankhyaSupplier,
                false,
              ),
            ),
          ),
        });
        result = {
          status: "done",
          detail: `Sankhya: vinculado ao parceiro ${code}`,
          code,
        };
      }
    } else {
      await datasetSave({
        entity: "Parceiro",
        pk: { CODPARC: code! },
        values: partnerValues(
          party,
          erp,
          "update",
          {},
          await supplierTypeOption(
            sankhyaSupplierTypeToSend(party.type, party.sankhyaSupplier, false),
          ),
        ),
      });
      result = {
        status: "done",
        detail: `Sankhya: parceiro ${code} alterado`,
        code,
      };
    }
    await store.update("parties", party.id, {
      sankhyaCode: code,
      sankhyaSyncedAt: syncedStamp(),
    });
  } catch (error) {
    result = {
      status: "error",
      detail: `Sankhya: ${party.name}: ${errorText(error)}`,
    };
  }
  await log(user, "party", party.id, kind, result);
  return result;
}

/**
 * CODCID da cidade do portal ("Itajaí - SC" ou só "Itajaí") no Sankhya
 * (TSICID + TSIUFS). Nada achado (ou consulta recusada) = vazio.
 */
export async function cityCode(
  city: string | null | undefined,
): Promise<Record<string, number>> {
  const [name, uf] = (city ?? "").split(/\s+-\s+/);
  const n = sqlTerm(name ?? "");
  const u = sqlTerm(uf ?? "").slice(0, 2);
  if (!n) return {};
  try {
    const table = await executeQuery(
      `SELECT C.CODCID FROM TSICID C${u ? " JOIN TSIUFS U ON U.CODUF = C.UF" : ""} WHERE UPPER(C.NOMECID) = '${n}'${u ? ` AND U.UF = '${u}'` : ""}`,
    );
    const code = Number(table.rows[0]?.CODCID);
    return Number.isInteger(code) && code > 0 ? { CODCID: code } : {};
  } catch {
    return {};
  }
}

/** Produto → Produto no Sankhya (inclui, vincula pelo REFFORN ou altera). */
export async function syncProduct(
  user: User | null,
  product: Product,
  erp: SankhyaErpSettings,
  kind: SyncKind,
): Promise<Logged> {
  const store = getStore();
  let result: Logged;
  try {
    const line = await store.get("product_lines", product.lineId);
    let code = product.sankhyaCode ?? null;
    if (kind === "create") code = await findProduct(product);
    const values = productValues(
      product,
      line,
      erp,
      code ? "update" : "create",
    );
    if (!code && values.CODGRUPOPROD == null)
      throw new Error(
        `a linha ${line?.name ?? "?"} não tem grupo do Sankhya (CODGRUPOPROD)`,
      );
    if (!code) {
      await datasetSave({ entity: "Produto", values });
      code = await findProduct(product);
      if (!code)
        throw new Error(
          "incluído, mas não achei o CODPROD (o produto tem SKU?)",
        );
      result = {
        status: "done",
        detail: `Sankhya: produto ${code} incluído`,
        code,
      };
    } else {
      if (values.CODGRUPOPROD == null) delete values.CODGRUPOPROD;
      await datasetSave({ entity: "Produto", pk: { CODPROD: code }, values });
      result = {
        status: "done",
        detail:
          kind === "create"
            ? `Sankhya: vinculado ao produto ${code}`
            : `Sankhya: produto ${code} alterado`,
        code,
      };
    }
    await store.update("products", product.id, {
      sankhyaCode: code,
      sankhyaSyncedAt: syncedStamp(),
    });
  } catch (error) {
    result = {
      status: "error",
      detail: `Sankhya: ${product.name}: ${errorText(error)}`,
    };
  }
  await log(user, "product", product.id, kind, result);
  return result;
}

/**
 * A TOP a partir da qual o produto do item não é mais trocado (a do pedido,
 * 1101): daí em diante o portal só altera o item que já está na nota.
 */
export const productFixedFrom = (erp: Pick<SankhyaErpSettings, "topOrder">) =>
  erp.topOrder ?? 1101;

/** A TOP em que a nota está. Nota que o Sankhya não acha: erro, sem escrita. */
async function noteTop(nunota: string): Promise<number> {
  const current = await executeQuery(
    `SELECT CODTIPOPER FROM TGFCAB WHERE NUNOTA = ${Number(nunota)}`,
  );
  const top = Number(current.rows[0]?.CODTIPOPER);
  if (!current.rows.length || !Number.isFinite(top))
    throw new Error("nota não encontrada no Sankhya (TOP desconhecida)");
  return top;
}

/**
 * Itens do pedido ligado → itens da nota no Sankhya, em qualquer etapa:
 * quantidade e preço que mudaram no portal vão para a nota
 * (CACSP.incluirAlterarItemNota). Item que saiu do pedido não é apagado lá: o
 * registro avisa.
 *
 * Regras do dono (02/12/2026; docs/INQUIRY_ORDER.md, 13.6):
 * - o que acontece no portal é escrito no Sankhya em qualquer etapa que o
 *   exija, também no pedido de importação (1101) e nas entregas dele;
 * - o que não faz sentido do pedido (1101) em diante é **trocar o produto**
 *   do item: daí em diante o portal só altera o item que já está na nota.
 *   Produto do portal que a nota não tem não é incluído, e o registro diz
 *   qual. Antes do pedido (cotação e pre-order) o item novo entra, como
 *   sempre.
 *
 * O pedido de importação leva o preço na moeda de origem
 * (`AD_VLRUNITMOEORIG`) e os valores zerados, como na inclusão
 * (`importNoteItem`); os outros, o preço em `VLRUNIT`.
 */
export async function syncOrderItems(
  user: User | null,
  order: Order,
  erp: SankhyaErpSettings,
): Promise<Logged> {
  const store = getStore();
  const nunota = order.sankhyaCode!;
  let result: Logged;
  try {
    const isImport = !!(await importOrderOf(order));
    const top = await noteTop(nunota);
    const fixed = isImport || top >= productFixedFrom(erp);
    const priceField = isImport ? "AD_VLRUNITMOEORIG" : "VLRUNIT";
    const [items, remote] = await Promise.all([
      store.list("order_items", { filter: { orderId: order.id } }),
      loadRecords({
        entity: "ItemNota",
        fields: `SEQUENCIA, CODPROD, QTDNEG, ${priceField}`,
        where: "NUNOTA = ?",
        params: [{ type: "I", value: nunota }],
      }),
    ]);
    const used = new Set<number>();
    const changes: NoteInput["items"] = [];
    const missing: string[] = [];
    const swapped: string[] = [];
    for (const item of items) {
      const product = item.productId
        ? await store.get("products", item.productId)
        : null;
      if (!product?.sankhyaCode) {
        missing.push(item.name);
        continue;
      }
      const index = remote.rows.findIndex(
        (r, i) => !used.has(i) && String(r.CODPROD) === product.sankhyaCode,
      );
      if (index < 0) {
        // Produto que a nota não tem: do pedido em diante não se troca nem
        // se acrescenta produto.
        if (fixed) {
          swapped.push(item.name);
          continue;
        }
        changes.push({
          CODPROD: product.sankhyaCode,
          QTDNEG: item.quantity,
          VLRUNIT: item.unitPrice ?? 0,
          CODVOL: erp.codVol || "UN",
          CODEMP: erp.codEmp,
        });
        continue;
      }
      used.add(index);
      const r = remote.rows[index];
      const remotePrice = Number(r[priceField]);
      const sameQty = Number(r.QTDNEG) === item.quantity;
      const samePrice =
        item.unitPrice == null || remotePrice === item.unitPrice;
      if (sameQty && samePrice) continue;
      changes.push(
        isImport
          ? importNoteItem(
              {
                code: product.sankhyaCode,
                quantity: item.quantity,
                price: item.unitPrice ?? remotePrice,
              },
              String(r.SEQUENCIA),
            )
          : {
              SEQUENCIA: String(r.SEQUENCIA),
              CODPROD: product.sankhyaCode,
              QTDNEG: item.quantity,
              VLRUNIT: item.unitPrice ?? remotePrice,
              CODVOL: erp.codVol || "UN",
              CODEMP: erp.codEmp,
            },
      );
    }
    const extra = remote.rows.filter((_, i) => !used.has(i)).length;
    // No pedido de importação o Sankhya calcula os valores (preço não
    // informado), como na inclusão.
    if (changes.length) await upsertNoteItems(nunota, changes, !isImport);
    await store.update("orders", order.id, { sankhyaSyncedAt: syncedStamp() });
    result = {
      status:
        missing.length || swapped.length
          ? "error"
          : changes.length
            ? "done"
            : "skipped",
      detail: [
        changes.length
          ? `Sankhya: nota ${nunota} (TOP ${top}), ${changes.length} item(ns) incluído(s)/alterado(s)`
          : `Sankhya: nota ${nunota} (TOP ${top}) já igual ao portal`,
        missing.length && `sem código do Sankhya: ${missing.join(", ")}`,
        swapped.length &&
          `produto que a nota não tem (do pedido em diante o produto do item não é trocado nem incluído): ${swapped.join(", ")}`,
        extra &&
          `${extra} item(ns) só no Sankhya (remova lá se saiu do pedido)`,
      ]
        .filter(Boolean)
        .join(" · "),
    };
  } catch (error) {
    result = {
      status: "error",
      detail: `Sankhya: nota ${nunota}: ${errorText(error)}`,
    };
  }
  await log(user, "order", order.id, "update", result, {
    orderId: order.id,
    nunota,
  });
  return result;
}

/* ---- Pendências e execução ---- */

export interface SyncPending {
  parties: Array<{ row: Party; kind: SyncKind }>;
  products: Array<{ row: Product; kind: SyncKind }>;
  orders: Order[];
}

export async function listPendingSync(
  erp?: SankhyaErpSettings,
): Promise<SyncPending> {
  const settings = erp ?? (await getSankhyaErpSettings());
  const since = settings.syncSince ?? null;
  const empty: SyncPending = { parties: [], products: [], orders: [] };
  if (!since) return empty;
  const store = getStore();
  const [parties, products, orders, items] = await Promise.all([
    store.list("parties"),
    store.list("products"),
    store.list("orders"),
    store.list("order_items"),
  ]);
  const inRegistration = await registrationProductIds();
  const itemChange = new Map<string, string>();
  for (const i of items)
    itemChange.set(i.orderId, later(itemChange.get(i.orderId), i.updatedAt));
  return {
    parties: parties
      .filter(
        (p) =>
          SYNC_PARTY_TYPES.has(p.type) &&
          !isTestId(p.id) &&
          !p.sankhyaCode?.startsWith("EMP-"),
      )
      .map((row) => ({ row, kind: pendingKind(row, since) }))
      .filter((p): p is { row: Party; kind: SyncKind } => p.kind !== null),
    // Produto novo aguardando a aprovação (ou recusado): fica no portal até
    // ser aprovado (docs/NEW_PRODUCT.md); aprovado, entra como os outros.
    products: products
      .filter(
        (row) =>
          !row.portalOnly &&
          !awaitingApproval(row) &&
          !sentByRegistration(row, inRegistration.has(row.id)),
      )
      .map((row) => ({ row, kind: pendingKind(row, since) }))
      .filter((p): p is { row: Product; kind: SyncKind } => p.kind !== null),
    // Só os pedidos que nasceram no portal. O pedido que veio da carga do
    // Sankhya (id `snk-…`) é espelho do ERP: o portal nunca reescreve os
    // itens dele (02/12/2026: o job tentava todo dia em três pedidos do
    // histórico, e com a carga diária passariam a ser todos).
    // O pedido de importação (o da tela de criação do pedido e as entregas
    // dele) entra como os outros: o que muda no portal vai ao Sankhya em
    // qualquer etapa (dono, 02/12/2026).
    orders: orders.filter(
      (o) =>
        !o.portalOnly &&
        !o.splitOfOrderId &&
        !fromSankhyaLoad(o) &&
        !!o.sankhyaCode &&
        /^\d+$/.test(o.sankhyaCode) &&
        o.status !== "CANCELLED" &&
        (itemChange.get(o.id) ?? "") > later(since, o.sankhyaSyncedAt),
    ),
  };
}

export interface SyncRun {
  enabled: boolean;
  done: number;
  errors: number;
  remaining: number;
}

/** Envia as pendências até acabar o tempo (fornecedores/clientes, produtos, pedidos). */
export async function runSankhyaSync(
  user: User | null,
  budgetMs = 40_000,
): Promise<SyncRun> {
  const erp = await getSankhyaErpSettings();
  if (!erp.ordersEnabled || !erp.syncSince)
    return { enabled: false, done: 0, errors: 0, remaining: 0 };
  const started = Date.now();
  const pending = await listPendingSync(erp);
  const jobs: Array<() => Promise<Logged>> = [
    ...pending.parties.map((p) => () => syncParty(user, p.row, erp, p.kind)),
    ...pending.products.map((p) => () => syncProduct(user, p.row, erp, p.kind)),
    ...pending.orders.map((o) => () => syncOrderItems(user, o, erp)),
  ];
  let done = 0;
  let errors = 0;
  let index = 0;
  for (; index < jobs.length && Date.now() - started < budgetMs; index++) {
    const result = await jobs[index]();
    if (result.status === "error") errors++;
    else done++;
  }
  return { enabled: true, done, errors, remaining: jobs.length - index };
}

/**
 * DUN-14 das caixas pelo Sankhya (técnico do Sankhya, 15/12/2026): com a
 * Referência (o EAN da unidade) preenchida lá, calcula o EAN de cada caixa
 * que o produto já tem e que ainda está sem ele (STP_CALCULA_EAN14, uma
 * chamada por volume) e guarda no produto o que a consulta de produto traz
 * (EAN_CX → DUN-14 master; EAN_IN, ou EAN_C1, → inner). Sem a Referência,
 * não calcula (o código sairia em branco). Só com a execução no Sankhya
 * ligada; nunca lança.
 */
export async function refreshBoxEans(
  user: User | null,
  productId: string,
): Promise<Logged | null> {
  const { BOX_EAN_SERVICE, boxEanPending, boxEanStpBody } =
    await import("./sankhya-box-ean");
  const { PRODUCT_VIEW, boxEanFields } = await import("./sankhya-views");
  let result: Logged;
  try {
    const erp = await getSankhyaErpSettings();
    if (!erp.ordersEnabled) return null;
    const product = await getStore().get("products", productId);
    if (product?.portalOnly) return null;
    const code = product?.sankhyaCode ?? "";
    if (!product || !/^\d+$/.test(code)) return null;
    const n = Number(code);
    const [reference, volumes] = await Promise.all([
      executeQuery(`SELECT REFERENCIA FROM TGFPRO WHERE CODPROD = ${n}`),
      executeQuery(
        `SELECT CODVOL FROM TGFVOA WHERE CODPROD = ${n} AND CODVOL IN ('CX', 'IN', 'C1')`,
      ),
    ]);
    const units = volumes.rows.map((r) => String(r.CODVOL ?? ""));
    const readEans = async () =>
      (
        await executeQuery(
          `SELECT EAN_CX, EAN_IN, EAN_C1 FROM ${PRODUCT_VIEW} WHERE COD_PRODUTO = ${n}`,
        )
      ).rows[0] ?? {};
    let eans = await readEans();
    const pending = boxEanPending(units, eans);
    const hasReference = !!String(reference.rows[0]?.REFERENCIA ?? "").trim();
    const calculated: string[] = [];
    if (pending.length && hasReference) {
      for (const unit of pending) {
        await callService(BOX_EAN_SERVICE, boxEanStpBody(code, unit));
        calculated.push(unit);
      }
      eans = await readEans();
    }
    const patch = boxEanFields(eans);
    const changed = Object.entries(patch).filter(
      ([k, v]) => product[k as keyof Product] !== v,
    );
    if (changed.length)
      await getStore().update(
        "products",
        productId,
        Object.fromEntries(changed),
      );
    const parts = [
      calculated.length ? `calculado: ${calculated.join(", ")}` : null,
      pending.length && !hasReference
        ? `não calculado (${pending.join(", ")}): sem a Referência (EAN da unidade)`
        : null,
      changed.length
        ? `DUN-14 no portal: ${changed.map(([k, v]) => `${k === "dun14Master" ? "master" : "inner"} ${v}`).join(", ")}`
        : null,
    ].filter(Boolean);
    if (!parts.length) return null;
    result = {
      status: calculated.length || changed.length ? "done" : "skipped",
      detail: `Sankhya: produto ${code}, EAN das caixas: ${parts.join("; ")}`,
      code,
    };
  } catch (error) {
    result = {
      status: "error",
      detail: `Sankhya: EAN das caixas: ${errorText(error)}`,
    };
  }
  await log(user, "product", productId, "update", result);
  return result;
}

/**
 * Peças por caixa do produto → volumes alternativos do Sankhya (TGFVOA; CX =
 * master, IN = inner), quando o relatório de inspeção validado muda o
 * cadastro (dono, 29/11/2026; docs/INSPECTION_SHEET.md, 5.5). Só a
 * quantidade da caixa que o produto já tem lá; caixa que ainda não existe no
 * Sankhya precisa das três medidas (regra do técnico, 28/11/2026): a master
 * nasce com as medidas da caixa do cadastro, e sem elas fica de fora, com o
 * motivo no registro. Nunca lança.
 */
export async function syncProductCartons(
  user: User | null,
  productId: string,
  quantities: { CX?: number | null; IN?: number | null },
): Promise<Logged | null> {
  const wanted = (["IN", "CX"] as const).filter(
    (u) => (quantities[u] ?? 0) > 0,
  );
  if (!wanted.length) return null;
  let result: Logged;
  try {
    const erp = await getSankhyaErpSettings();
    if (!erp.ordersEnabled || !erp.syncSince) return null;
    const product = await getStore().get("products", productId);
    if (product?.portalOnly) return null;
    const code = product?.sankhyaCode ?? "";
    // Produto ainda sem código no Sankhya: as caixas vão quando ele existir lá.
    if (!product || !/^\d+$/.test(code)) return null;
    const rows = await executeQuery(
      `SELECT CODVOL FROM TGFVOA WHERE CODPROD = ${Number(code)}`,
    );
    const existing = new Set(
      rows.rows.map((r) => String(r.CODVOL ?? "").toUpperCase()),
    );
    const done: string[] = [];
    const skipped: string[] = [];
    // As medidas de cada caixa vêm do relatório de inspeção (a master desde
    // 11/12/2026 e a inner desde 15/12/2026, dono: só a inspeção as tem).
    const dimsOf = (unit: "IN" | "CX") =>
      unit === "CX"
        ? [
            meters(product.boxHeightCm),
            meters(product.boxWidthCm),
            meters(product.boxLengthCm),
          ]
        : [
            meters(product.innerBoxHeightCm),
            meters(product.innerBoxWidthCm),
            meters(product.innerBoxLengthCm),
          ];
    for (const unit of wanted) {
      const QUANTIDADE = String(quantities[unit]);
      const dims = dimsOf(unit);
      if (existing.has(unit)) {
        const sized = dims.every((d) => !!d);
        await datasetSave({
          entity: "VolumeAlternativo",
          pk: { CODPROD: code, CODVOL: unit },
          values: sized
            ? {
                QUANTIDADE,
                AD_ALTURA: dims[0]!,
                AD_LARGURA: dims[1]!,
                AD_ESPESSURA: dims[2]!,
              }
            : { QUANTIDADE },
        });
        done.push(`${unit} = ${QUANTIDADE}${sized ? " (com as medidas)" : ""}`);
        continue;
      }
      if (dims.some((d) => !d)) {
        skipped.push(`${unit} (sem as medidas da caixa)`);
        continue;
      }
      await datasetSave({
        entity: "VolumeAlternativo",
        values: {
          CODPROD: code,
          CODVOL: unit,
          DIVIDEMULTIPLICA: "M",
          QUANTIDADE,
          AD_ALTURA: dims[0],
          AD_LARGURA: dims[1],
          AD_ESPESSURA: dims[2],
          ATIVO: "S",
          // Vol Guarani: só a master entra nos preços dos canais de venda.
          AD_VOLGUARANI: unit === "CX" ? "S" : "N",
        },
      });
      done.push(`${unit} = ${QUANTIDADE} (nova)`);
    }
    result = {
      status: done.length ? "done" : "skipped",
      detail: `Sankhya: produto ${code}, caixas: ${[
        ...done,
        ...skipped.map((s) => `não enviada ${s}`),
      ].join("; ")}`,
      code,
    };
  } catch (error) {
    result = {
      status: "error",
      detail: `Sankhya: caixas do produto: ${errorText(error)}`,
    };
  }
  await log(user, "product", productId, "update", result);
  // Com a caixa no Sankhya, o EAN dela (técnico, 15/12/2026).
  if (result.status === "done") await refreshBoxEans(user, productId);
  return result;
}

/** Logo depois de uma tela gravar: sincroniza aquele registro. Nunca lança. */
export async function syncSoon(
  user: User | null,
  entity: "party" | "product",
  id: string,
) {
  try {
    const erp = await getSankhyaErpSettings();
    if (!erp.ordersEnabled || !erp.syncSince) return;
    const store = getStore();
    if (entity === "party") {
      const row = await store.get("parties", id);
      // Empresa da carga de teste (docs/CARGA_TESTE.md): só no portal.
      if (!row || isTestId(row.id) || !SYNC_PARTY_TYPES.has(row.type)) return;
      const kind = pendingKind(row, erp.syncSince);
      if (kind) await syncParty(user, row, erp, kind);
    } else {
      const row = await store.get("products", id);
      // A cópia de teste só do portal nunca vai (docs/PRODUCT_REGISTRATION.md).
      if (!row || awaitingApproval(row) || row.portalOnly) return;
      const linked = await registrationProductIds(row.id);
      if (sentByRegistration(row, linked.has(row.id))) return;
      const kind = pendingKind(row, erp.syncSince);
      if (kind) await syncProduct(user, row, erp, kind);
    }
  } catch (error) {
    console.error("[sankhya-sync] syncSoon", entity, id, error);
  }
}
