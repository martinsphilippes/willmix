import { ownsParty } from "@/lib/auth/profile-view";
import "server-only";
import {
  PRODUCTION_START_AFTER_PAYMENT_DAYS,
  addDaysIso,
  autoEtdOf,
  autoPreProduction,
  leadTimeDaysOf,
} from "@/lib/pre-production";
import {
  LANE_KEYS,
  baseKeyOf,
  isRetiredInspectionItem,
  itemIdOf,
} from "@/lib/purchase-lanes";
import { isOrderOpen } from "@/lib/order-status";
import { realName } from "@/lib/placeholder-name";
import { can } from "@/lib/auth/function-access";

import { createHash } from "node:crypto";
import {
  getStore,
  type Order,
  type PaymentTermInstallment,
  type Requirement,
  type User,
} from "@/lib/db";
import {
  ForbiddenError,
  isAdmin,
  isOrderCertifier,
  isWellmix,
} from "@/lib/auth/permissions";
import {
  ORDER_CONFIRMED,
  ORDER_SIGN_SEND,
  ORDER_SIGNED_SUPPLIER,
  ORDER_SIGNED_WELLMIX,
} from "@/lib/workflow/templates";
import { canSubmitRequirement, submitRequirement } from "@/lib/workflow/engine";
import { DOWN_PAYMENT_KEY, SAMPLE_ORDER_KEY } from "@/lib/purchase-lanes";
import { audit } from "./audit";
import { contractDocumentReady } from "@/lib/purchase-rounds";
import { WELLMIX_SIGNATURE_NAME } from "@/lib/wellmix-signature";
import { notify, notifyWellmix } from "./notifications";
import { servesFamilies } from "@/lib/party-families";

/*
 * Documento do pedido com duas assinaturas (docs/ORDER_SIGNATURE.md): a
 * Wellmix assina primeiro (etapa "Pedido criado") e o fornecedor em seguida
 * (começo da Preparação). A assinatura é um aceite no portal: nome digitado,
 * quem, quando e a versão exata do documento (impressão digital SHA-256 do
 * conteúdo). Não é certificado digital.
 *
 * O documento mostra preço de compra e fornecedor: só a Wellmix e o
 * fornecedor do pedido abrem. Cliente e demais parceiros nunca.
 */

export class OrderSignatureError extends Error {}

export interface OrderDocumentItem {
  name: string;
  variant: string | null;
  quantity: number;
  unit: string;
  unitPrice: number | null;
  total: number | null;
  /** Pedido de compra: MOQ e prazo negociados com o fornecedor, por produto. */
  moq?: number | null;
  leadTimeDays?: number | null;
  /**
   * Variações de cor (peças de cada cor do produto). Só existe com cores: o
   * conteúdo dos pedidos sem variações (e o hash já assinado) não muda.
   */
  colors?: Array<{ color: string; quantity: number }>;
}

/** O conteúdo que as partes assinam. Mudou qualquer campo, muda a versão. */
export interface OrderDocument {
  orderNumber: number;
  supplierName: string;
  buyerName: string;
  currency: string;
  incoterm: string | null;
  items: OrderDocumentItem[];
  total: number | null;
  /** Pedido mínimo combinado com o fornecedor (peças), quando informado. */
  moq: number | null;
  leadTimeDays: number | null;
  paymentTerms: PaymentTermInstallment[];
  /**
   * Pedido de compra (docs/PURCHASE_ORDER.md): a arte final com o selo de
   * cada produto entra no contrato. Só nesses pedidos (nos outros a chave
   * não existe e a versão assinada não muda).
   */
  finalArts?: Array<{ name: string; documentId: string }>;
  /**
   * Fábrica que executa a produção, quando não é o fornecedor do pedido
   * (decisão do dono, 11/11/2026): o pedido sai em nome do responsável pelo
   * booking (ex.: a trading) e o contrato traz a fábrica do booking. Só
   * nesses pedidos (nos outros a chave não existe e a versão assinada não
   * muda).
   */
  manufacturers?: string[];
}

export interface OrderSignature {
  side: "wellmix" | "supplier";
  /** Nome digitado por quem assinou. */
  name: string;
  userId: string;
  userName: string;
  at: string;
  /** Versão do documento assinada (SHA-256 do conteúdo). */
  hash: string;
  /**
   * Assinatura do fornecedor recebida por fora (papel, e-mail) e registrada
   * por um administrador da Wellmix: `userName` é quem registrou.
   */
  onBehalf?: boolean;
  /**
   * Como assinou: aceite no portal ("accept") ou o PDF baixado, assinado e
   * anexado de volta ("file", com o arquivo em `documentId`).
   */
  method?: "accept" | "file" | "stamp";
  documentId?: string | null;
}

const round = (n: number, digits: number) =>
  Math.round(n * 10 ** digits) / 10 ** digits;

export function orderDocumentHash(doc: OrderDocument): string {
  return createHash("sha256").update(JSON.stringify(doc)).digest("hex");
}

/** O fornecedor do pedido: quem assina o documento do lado de lá. */
export function isOrderSupplier(user: User, order: Pick<Order, "supplierId">) {
  return (
    user.role === "supplier" &&
    !!user.partyId &&
    ownsParty(user, order.supplierId)
  );
}

/**
 * A Wellmix, o fornecedor do pedido e o despachante do pedido (só lê). O
 * documento tem o preço de compra: a certificadora (OCP) não abre (dono,
 * 15/11/2026; docs/LINHA_DE_VISAO.md, seção 7); para o selo ela usa a ficha
 * de compra e os documentos de certificação, sem o preço.
 */
export function canViewOrderDocument(
  user: User,
  order: Pick<Order, "supplierId"> & Partial<Pick<Order, "ocpId" | "brokerId">>,
): boolean {
  if (isWellmix(user)) return true;
  if (isOrderSupplier(user, order)) return true;
  // O despachante do pedido (quem certifica do lado dele); a OCP, não.
  return user.role === "broker" && isOrderCertifier(user, order);
}

export async function buildOrderDocument(order: Order): Promise<OrderDocument> {
  const store = getStore();
  const { getSettings } = await import("@/lib/settings");
  const [items, supplier, [sheet], settings] = await Promise.all([
    store.list("order_items", { filter: { orderId: order.id } }),
    store.get("parties", order.supplierId),
    store.list("purchase_sheets", { filter: { orderId: order.id }, limit: 1 }),
    getSettings(),
  ]);
  const currency = order.fobCurrency ?? sheet?.currency ?? "USD";
  const rows: OrderDocumentItem[] = [...items]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((item) => {
      const unitPrice = item.unitPrice ?? sheet?.price ?? null;
      return {
        // Nome de exemplo vale como ausente (a tela mostra "Produto sem
        // nome"); nome real fica igual, e o hash dos assinados não muda.
        name: realName(item.name) ?? "",
        variant: item.variant?.name ?? null,
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: unitPrice === null ? null : round(unitPrice, 4),
        total: unitPrice === null ? null : round(unitPrice * item.quantity, 2),
        ...(item.colors?.length
          ? {
              colors: item.colors.map((c) => ({
                color: c.color,
                quantity: c.quantity,
              })),
            }
          : {}),
      };
    });
  // Pedido de compra: MOQ e prazo negociados de cada produto, o incoterm da
  // planilha do booking e a arte final com o selo.
  let purchase: Pick<OrderDocument, "finalArts" | "manufacturers"> & {
    incoterm?: string | null;
  } = {};
  if (order.flow === "supplier_request") {
    const [requests, requirements] = await Promise.all([
      // Rodada de uma programação de compra: a negociação é a do pedido pai.
      store.list("supplier_requests", {
        filter: { orderId: order.parentOrderId ?? order.id },
      }),
      store.list("requirements", { filter: { orderId: order.id } }),
    ]);
    const sorted = [...items].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    );
    sorted.forEach((item, i) => {
      const r = requests.find((x) => x.productId === item.productId);
      rows[i] = {
        ...rows[i],
        moq: r?.supplierMoq ?? r?.item.moq ?? null,
        leadTimeDays: r?.supplierLeadTimeDays ?? null,
      };
    });
    // Fábrica: o fornecedor do booking de cada item, quando o pedido saiu em
    // nome de outro responsável (trading).
    const lotIds = [...new Set(requests.map((r) => r.bookingLotId))];
    const lots = lotIds.length
      ? await store.list("booking_lots", { filter: { id: lotIds } })
      : [];
    const factoryIds = [
      ...new Set(
        lots
          .map((l) => l.supplierId)
          .filter((id): id is string => !!id && id !== order.supplierId),
      ),
    ];
    const factories = factoryIds.length
      ? await store.list("parties", { filter: { id: factoryIds } })
      : [];
    const manufacturers = factories.map((f) => f.name).sort();
    purchase = {
      ...(manufacturers.length ? { manufacturers } : {}),
      incoterm: requests.find((r) => r.item.incoterm)?.item.incoterm ?? null,
      finalArts: sorted
        .map((item) => {
          // Linha sem certificação (sem arte final com o selo): a arte
          // validada pela Wellmix vai direto para o contrato (mapa, P7?).
          const hasFinal = requirements.some(
            (r) => r.key === `art_final__${item.id}`,
          );
          // Artwork pronto (dono, 17/12/2026): o pedido novo não tem a
          // validação; o artwork enviado já vale.
          const review = requirements.find(
            (r) => r.key === `art_review__${item.id}`,
          );
          const validated = !review || review.status === "done";
          const art = requirements.find((r) =>
            hasFinal
              ? r.key === `art_final__${item.id}` && r.status === "done"
              : validated && r.key === `art__${item.id}` && r.status === "done",
          );
          return art?.documentId
            ? { name: realName(item.name) ?? "", documentId: art.documentId }
            : null;
        })
        .filter((x): x is { name: string; documentId: string } => !!x),
    };
  }
  const total = rows.every((r) => r.total !== null)
    ? round(
        rows.reduce((sum, r) => sum + (r.total ?? 0), 0),
        2,
      )
    : (order.fobTotal ?? null);
  return {
    orderNumber: order.number,
    supplierName: supplier?.name ?? "",
    buyerName: settings.importerName,
    currency,
    incoterm: sheet?.incoterm ?? null,
    items: rows,
    total,
    moq: sheet?.moq ?? null,
    leadTimeDays: null,
    paymentTerms: order.supplierPaymentTerms ?? [],
    ...(purchase.finalArts
      ? {
          incoterm: sheet?.incoterm ?? purchase.incoterm ?? null,
          finalArts: purchase.finalArts,
        }
      : {}),
    ...(purchase.manufacturers
      ? { manufacturers: purchase.manufacturers }
      : {}),
  };
}

function parseSignature(
  requirement: Requirement | null,
): OrderSignature | null {
  if (!requirement || requirement.status !== "done" || !requirement.value)
    return null;
  try {
    const v = JSON.parse(requirement.value) as Partial<OrderSignature>;
    if (
      typeof v.name !== "string" ||
      typeof v.hash !== "string" ||
      typeof v.at !== "string"
    )
      return null;
    return {
      side: v.side === "supplier" ? "supplier" : "wellmix",
      name: v.name,
      userId: String(v.userId ?? ""),
      userName: String(v.userName ?? ""),
      at: v.at,
      hash: v.hash,
      onBehalf: v.onBehalf === true,
      method:
        v.method === "file"
          ? "file"
          : v.method === "stamp"
            ? "stamp"
            : "accept",
      documentId: typeof v.documentId === "string" ? v.documentId : null,
    };
  } catch {
    return null;
  }
}

export interface OrderSignatureView {
  order: Order;
  document: OrderDocument;
  hash: string;
  /** Pedido de antes da assinatura (sem os itens): só mostra o documento. */
  applies: boolean;
  wellmix: OrderSignature | null;
  supplier: OrderSignature | null;
  /** O que quem está vendo pode assinar agora (ou nulo). */
  canSign: "wellmix" | "supplier" | null;
  /**
   * Administrador da Wellmix: pode registrar a assinatura que o fornecedor
   * deu por fora (depois da assinatura da Wellmix).
   */
  canRegisterSupplier: boolean;
  /**
   * Pedido novo: o documento ainda não foi enviado para assinatura (falta a
   * arte, o selo ou o aperto do botão). Enquanto isso ninguém assina.
   */
  awaitingSend: boolean;
  /** O que falta para o envio (vazio = já pode enviar). */
  sendBlockers: SignSendBlocker[];
  /** Este login pode apertar "Enviar para assinatura" agora. */
  canSend: boolean;
  /**
   * A Wellmix já assinou, o fornecedor ainda não, e a etapa dele não abriu
   * (o pedido não foi liberado): ninguém consegue assinar por ele ainda.
   */
  supplierBlocked: boolean;
  /** O fornecedor espera a assinatura da Wellmix. */
  waitingWellmix: boolean;
  /**
   * Em que ponto o documento está: esperando a Wellmix, enviado ao
   * fornecedor, assinado pelos dois (pedido autorizado) ou já no Sankhya.
   */
  status: OrderDocumentStatus;
  /**
   * Administrador: pode devolver a assinatura do fornecedor (arquivo errado)
   * enquanto a Preparação está aberta.
   */
  canReopenSupplier: boolean;
  /** Pedido de compra: falta definir o pedido de amostras (a Wellmix assina depois). */
  samplesPending: boolean;
}

export const ORDER_DOCUMENT_STATUSES = [
  "awaiting_send",
  "awaiting_wellmix",
  "sent_to_supplier",
  "signed",
  "in_erp",
] as const;
export type OrderDocumentStatus = (typeof ORDER_DOCUMENT_STATUSES)[number];

async function signatureRequirements(orderId: string) {
  const all = await getStore().list("requirements", { filter: { orderId } });
  return {
    wellmix: all.find((r) => r.key === ORDER_SIGNED_WELLMIX) ?? null,
    supplier: all.find((r) => r.key === ORDER_SIGNED_SUPPLIER) ?? null,
    // "Enviar para assinatura" (pedidos novos): antes dele ninguém assina.
    send: all.find((r) => r.key === ORDER_SIGN_SEND) ?? null,
    // Pedido de compra: o sinal (ou a conta corrente) libera a produção.
    downPayment: all.find((r) => r.key === DOWN_PAYMENT_KEY) ?? null,
    // Pedido de amostras (docs/SAMPLE_ORDER.md): a Wellmix assina depois dele.
    samples: all.find((r) => r.key === SAMPLE_ORDER_KEY) ?? null,
  };
}

/** O que falta para o documento poder ir para assinatura. */
export type SignSendBlocker = "art" | "seal";

/**
 * "Enviar para assinatura" só libera com a arte da embalagem enviada e o
 * selo da certificadora já aplicado nela (a arte com o selo enviada e não
 * recusada). Devolve o que falta, na ordem em que se faz.
 */
export async function signSendBlockers(
  orderId: string,
): Promise<SignSendBlocker[]> {
  const store = getStore();
  const missing: SignSendBlocker[] = [];
  // A arte por produto (dono, 05/12/2026, um processo só): a de todos os
  // produtos enviada (a validação da Wellmix o marco Arte já espera). Pedido
  // ainda com a arte do pedido inteiro (sem produtos): ela enviada.
  const reqs = await store.list("requirements", { filter: { orderId } });
  const lanes = reqs.filter(
    (r) => itemIdOf(r.key) && baseKeyOf(r.key) === LANE_KEYS.art,
  );
  const whole = reqs.find(
    (r) => r.key === "art" && !isRetiredInspectionItem(r),
  );
  const artDone = lanes.length
    ? lanes.every((r) => r.status === "done")
    : whole?.status === "done";
  if (!artDone) missing.push("art");
  // Falha ao ler os passos do selo (tabela ainda não publicada): conta como
  // selo não aplicado, sem derrubar a tela do pedido.
  const steps = await store
    .list("import_steps", { filter: { orderId } })
    .catch(() => []);
  const sealArt = steps.find((s) => s.key === "cert_seal_art");
  if (
    !sealArt ||
    (sealArt.status !== "submitted" && sealArt.status !== "validated")
  )
    missing.push("seal");
  return missing;
}

/**
 * Quem fez a arte (ou a Wellmix) manda o documento do pedido para as duas
 * assinaturas. Papel, etapa aberta e o que falta (arte, selo) são conferidos
 * pela regra das etapas.
 */
export async function sendOrderForSignature(
  user: User,
  orderId: string,
): Promise<void> {
  const { send } = await signatureRequirements(orderId);
  if (!send) throw new OrderSignatureError("signature_not_applicable");
  if (send.status === "done")
    throw new OrderSignatureError("sign_send_already_done");
  await submitRequirement(user, send.id, { value: "confirmed" });
}

/**
 * A assinatura do fornecedor ainda pode ser devolvida (fase 5d, pelos
 * marcos): o Contrato liberado e nada feito da Inspeção em diante, como
 * antes enquanto a etapa do contrato estava aberta.
 */
async function supplierSignatureReopenable(
  supplier: Requirement,
): Promise<boolean> {
  const { orderRelease } = await import("./order-milestones");
  const { requirementReleased } = await import("@/lib/milestone-release");
  const { milestoneRank } = await import("@/lib/milestones");
  const order = await getStore().get("orders", supplier.orderId);
  const found = order ? await orderRelease(order.id) : null;
  if (!order || !found) return false;
  if (!requirementReleased(order, supplier, found.release)) return false;
  return found.views.every(
    (v) => milestoneRank(v.key) < milestoneRank("inspection") || v.done === 0,
  );
}

export async function getOrderSignatureView(
  user: User,
  orderId: string,
): Promise<OrderSignatureView | null> {
  const store = getStore();
  const order = await store.get("orders", orderId);
  if (!order || !canViewOrderDocument(user, order)) return null;
  const document = await buildOrderDocument(order);
  const reqs = await signatureRequirements(order.id);
  const wellmix = parseSignature(reqs.wellmix);
  const supplier = parseSignature(reqs.supplier);
  const open = isOrderOpen(order.status);
  // Fase 5d: liberado pelo marco (Contrato), não pela etapa em andamento.
  const itemReleased = async (req: Requirement | null) => {
    if (!req || req.status === "done") return false;
    const { requirementIsReleased } = await import("./order-milestones");
    return requirementIsReleased(req);
  };
  let canSign: OrderSignatureView["canSign"] = null;
  // Pedido de compra: o pedido de amostras vem antes da assinatura da Wellmix.
  const samplesPending =
    !!reqs.samples && reqs.samples.status !== "done" && !wellmix;
  let canRegisterSupplier = false;
  let supplierBlocked = false;
  // Pedido novo: antes do "Enviar para assinatura" ninguém assina.
  const awaitingSend = !!reqs.send && reqs.send.status !== "done" && !wellmix;
  let sendBlockers: SignSendBlocker[] = [];
  let canSend = false;
  if (open && awaitingSend && reqs.send) {
    sendBlockers = await signSendBlockers(order.id);
    canSend =
      sendBlockers.length === 0 &&
      (await itemReleased(reqs.send)) &&
      canSubmitRequirement(user, order, reqs.send);
  }
  if (open) {
    const supplierOpen = !!wellmix && (await itemReleased(reqs.supplier));
    supplierBlocked =
      !!wellmix && !!reqs.supplier && !supplier && !supplierOpen;
    if (isWellmix(user)) {
      if (
        !awaitingSend &&
        !samplesPending &&
        can(user, "contract.sign") &&
        (await itemReleased(reqs.wellmix))
      )
        canSign = "wellmix";
      canRegisterSupplier = supplierOpen && isAdmin(user);
    } else if (supplierOpen && isOrderSupplier(user, order)) {
      canSign = "supplier";
    }
  }
  const reopenable = reqs.supplier
    ? await supplierSignatureReopenable(reqs.supplier)
    : false;
  return {
    status: awaitingSend
      ? "awaiting_send"
      : !wellmix
        ? "awaiting_wellmix"
        : !supplier
          ? "sent_to_supplier"
          : order.erpNumber
            ? "in_erp"
            : "signed",
    canReopenSupplier: open && isAdmin(user) && !!supplier && reopenable,
    order,
    document,
    hash: orderDocumentHash(document),
    applies: !!reqs.wellmix || !!reqs.supplier,
    wellmix,
    supplier,
    canSign,
    canRegisterSupplier,
    supplierBlocked,
    awaitingSend,
    sendBlockers,
    canSend,
    waitingWellmix: isOrderSupplier(user, order) && !!reqs.wellmix && !wellmix,
    samplesPending,
  };
}

export interface SignOrderInput {
  /** Nome completo digitado. */
  name: string;
  /** "Li e concordo" marcado. */
  agree: boolean;
  /** Versão do documento que a pessoa viu na tela. */
  hash: string;
  /**
   * Administrador da Wellmix registrando a assinatura que o fornecedor deu
   * por fora: `name` é o nome de quem assinou pelo fornecedor.
   */
  onBehalfOfSupplier?: boolean;
  /**
   * O documento em PDF baixado, assinado e anexado de volta (PDF ou foto).
   * Com ele, a assinatura é "por arquivo"; sem ele, é o aceite no portal.
   */
  signedFile?: File | null;
  /**
   * O mesmo arquivo assinado quando é grande demais para a requisição (foto
   * do celular, PDF escaneado): o navegador já o subiu direto ao
   * armazenamento e aqui vem só o id dele.
   */
  signedFileKey?: string | null;
}

const SIGNED_FILE_MIME = /^(application\/pdf|image\/(jpeg|png|webp))$/i;

/**
 * A assinatura da Wellmix libera o pedido ao fornecedor. O item "Pedido
 * conferido e liberado ao fornecedor" (mesma etapa da assinatura dela) é
 * concluído em nome de quem assinou: sem isso a etapa do fornecedor não abria
 * e ele recebia o aviso para assinar sem ter onde assinar. Vale também para
 * os pedidos que já estavam assim (chamado ao abrir o documento). Nunca
 * derruba quem chamou: se não der, o documento explica o que falta.
 */
export async function releaseOrderBySignature(
  orderId: string,
): Promise<boolean> {
  try {
    const store = getStore();
    const reqs = await signatureRequirements(orderId);
    const signature = parseSignature(reqs.wellmix);
    if (!signature || !reqs.wellmix) return false;
    const [confirm] = await store.list("requirements", {
      filter: { orderId, key: ORDER_CONFIRMED },
      limit: 1,
    });
    if (!confirm || confirm.status === "done") return false;
    const signer = signature.userId
      ? await store.get("users", signature.userId)
      : null;
    if (!signer || !isWellmix(signer)) return false;
    await submitRequirement(signer, confirm.id, {
      value: "confirmed",
      note: "Liberado pela assinatura da Wellmix no documento do pedido",
    });
    return true;
  } catch (error) {
    console.error("[order-signature] liberar ao fornecedor", orderId, error);
    return false;
  }
}

/**
 * Assina o documento do pedido. A Wellmix assina o item dela; o fornecedor do
 * pedido assina o dele, e só depois da Wellmix. A versão vista na tela tem de
 * ser a atual (se o pedido mudou enquanto a pessoa lia, ela relê).
 */
export async function signOrderDocument(
  user: User,
  orderId: string,
  input: SignOrderInput,
): Promise<OrderSignature> {
  const store = getStore();
  const order = await store.get("orders", orderId);
  if (!order) throw new OrderSignatureError("order_not_found");
  // Assina a Wellmix ou o fornecedor do pedido; a certificadora só lê.
  if (!isWellmix(user) && !isOrderSupplier(user, order))
    throw new ForbiddenError();
  const name = input.name.trim().replace(/\s+/g, " ");
  if (name.length < 3 || name.length > 120)
    throw new OrderSignatureError("signature_name_required");
  if (!input.agree) throw new OrderSignatureError("signature_agree_required");
  const onBehalf = input.onBehalfOfSupplier === true;
  if (onBehalf && !isAdmin(user)) throw new ForbiddenError();
  const side: OrderSignature["side"] =
    isWellmix(user) && !onBehalf ? "wellmix" : "supplier";
  // Assinatura da Wellmix: só quem tem a permissão "Assinar o contrato".
  if (side === "wellmix" && !can(user, "contract.sign"))
    throw new ForbiddenError();
  const reqs = await signatureRequirements(order.id);
  const requirement = side === "wellmix" ? reqs.wellmix : reqs.supplier;
  if (!requirement) throw new OrderSignatureError("signature_not_applicable");
  if (requirement.status === "done")
    throw new OrderSignatureError("signature_already_done");
  if (side === "supplier" && !parseSignature(reqs.wellmix))
    throw new OrderSignatureError("signature_wellmix_first");
  // Pedido novo: primeiro a arte e o selo, depois "Enviar para assinatura".
  if (reqs.send && reqs.send.status !== "done")
    throw new OrderSignatureError("signature_not_sent");
  if (side === "wellmix" && reqs.samples && reqs.samples.status !== "done")
    throw new OrderSignatureError("signature_samples_pending");
  const document = await buildOrderDocument(order);
  const hash = orderDocumentHash(document);
  if (input.hash !== hash)
    throw new OrderSignatureError("signature_document_changed");
  // Arquivo assinado (PDF baixado, assinado e anexado): fica guardado no
  // pedido como interno. Só a Wellmix e quem o enviou abrem: tem o preço.
  let documentId: string | null = null;
  const file = input.signedFile ?? null;
  if (file) {
    if (!SIGNED_FILE_MIME.test(file.type))
      throw new OrderSignatureError("signature_file_invalid");
    const { uploadDocument } = await import("./documents");
    const doc = await uploadDocument(user, file, {
      orderId: order.id,
      type: "other",
      visibility: "internal",
    });
    documentId = doc.id;
  } else if (input.signedFileKey) {
    // Arquivo grande, já no armazenamento: confere o tipo antes de registrar
    // (o que não é PDF nem foto é apagado) e guarda como o anexo comum.
    const stored = await store.statFile(input.signedFileKey);
    if (!stored) throw new OrderSignatureError("signature_file_missing");
    const { registerUploadedDocument, fileKeyTaken } =
      await import("./documents");
    // Arquivo que já é de um documento registrado: recusa sem apagar nada.
    if (await fileKeyTaken(input.signedFileKey))
      throw new OrderSignatureError("signature_file_missing");
    if (!SIGNED_FILE_MIME.test(stored.mime ?? "")) {
      await store.removeFile(input.signedFileKey).catch(() => undefined);
      throw new OrderSignatureError("signature_file_invalid");
    }
    const doc = await registerUploadedDocument(user, input.signedFileKey, {
      orderId: order.id,
      type: "other",
      visibility: "internal",
    });
    documentId = doc.id;
  }
  // Pedido de compra: as duas partes sobem o contrato assinado e carimbado.
  if (order.flow === "supplier_request" && !documentId)
    throw new OrderSignatureError("signature_file_required");
  const signature: OrderSignature = {
    side,
    name,
    userId: user.id,
    userName: user.name,
    at: new Date().toISOString(),
    hash,
    method: documentId ? "file" : "accept",
    ...(documentId ? { documentId } : {}),
    ...(onBehalf ? { onBehalf: true } : {}),
  };
  // Conclui o item pela regra das etapas (papel, etapa aberta, avanço).
  // O arquivo assinado fica ligado ao item (aparece no pedido como anexo dele).
  await submitRequirement(user, requirement.id, {
    value: JSON.stringify(signature),
    signature: true,
    ...(documentId ? { documentId } : {}),
  });
  await audit(
    user,
    "order.signed",
    "order",
    order.id,
    `Documento do pedido #${order.number} assinado ${
      side === "wellmix" ? "pela Wellmix" : "pelo fornecedor"
    } por ${name}${
      onBehalf ? ` (recebida por fora, registrada por ${user.name})` : ""
    } (versão ${hash.slice(0, 12)})`,
    null,
    { side, name, hash, onBehalf, method: signature.method, documentId },
  );
  if (side === "wellmix") {
    // Assinar é conferir e liberar: o fornecedor já pode assinar em seguida.
    await releaseOrderBySignature(order.id);
    await notify(
      { role: "supplier", partyId: order.supplierId },
      {
        kind: "action",
        actor: "recipient",
        link: `/app/orders/${order.id}/purchase-order`,
        text: (t) => ({
          subject: t("notif.orderSign.subject", { n: String(order.number) }),
          body: t("notif.orderSign.body"),
        }),
      },
    );
  } else {
    // Contrato assinado: o início da produção entra sozinho (e o prazo conta).
    // No pedido de compra ele espera o sinal (ou a conta corrente), que o
    // sistema confere agora; o financeiro é avisado do que falta.
    if (reqs.downPayment) {
      const { refreshPurchaseGates } = await import("./purchase-gates");
      await refreshPurchaseGates(order.id, user);
      const fresh = await store.get("requirements", reqs.downPayment.id);
      if (fresh && fresh.status !== "done") {
        const { notifyDownPaymentDue } = await import("./purchase-order");
        await notifyDownPaymentDue(order);
      }
    }
    await applyProductionStart(user, order.id);
    // Contrato antes da Embalagem (dono, 17/12/2026): a entrega assinada
    // libera a Embalagem do pai da programação (Master control).
    if (order.parentOrderId && !order.sampleOrder) {
      const { syncMilestones } = await import("./order-milestones");
      await syncMilestones(order.parentOrderId, { user }).catch((error) =>
        console.error("[order-signature] marcos do pai", order.id, error),
      );
    }
    // Assinado pelos dois: o pedido está autorizado e segue para o Sankhya.
    const erp = await sendOrderToErp(user, order.id);
    const { emitProcessEvent } = await import("./process-engine");
    await emitProcessEvent(user, "order:signed", { orderId: order.id });
    await notifyWellmix({
      kind: erp.synced ? "done" : "action",
      subject: `Pedido #${order.number}: documento assinado pelo fornecedor`,
      body: `${name} assinou o documento do pedido${
        documentId ? " (arquivo assinado anexado)" : ""
      }. As duas assinaturas estão registradas. ${
        erp.synced
          ? `Pedido gerado no Sankhya: ${erp.erpNumber}.`
          : erp.importOrder
            ? 'O envio deste pedido ao Sankhya ainda não foi concluído: use "Enviar ao Sankhya de novo" na tela do pedido da consulta. Não inclua o pedido à mão no Sankhya.'
            : "Pedido autorizado: gere-o no Sankhya e informe o número no pedido."
      }`,
      link: erp.importOrderLink ?? `/app/orders/${order.id}/purchase-order`,
    });
  }
  return signature;
}

/** Dia civil em Brasília (AAAA-MM-DD) de um instante. */
function dayInBrazil(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

export interface ProductionStart {
  /** O pedido tem documento para assinar: a data é automática. */
  auto: boolean;
  /** Dias depois do contrato assinado (Configurações). */
  days: number;
  /** A data (ISO, meia-noite UTC); nula enquanto o fornecedor não assina. */
  at: string | null;
}

/**
 * Início da produção do pedido (decisão do dono, 10/11/2026): ninguém digita.
 * É o dia em que o contrato fica assinado (a assinatura do fornecedor, a
 * segunda) mais o prazo do fornecedor (cadastro dele; sem valor, o padrão
 * das Configurações, `productionStartDays`). Pedido
 * antigo, sem documento para assinar, continua com a data informada à mão.
 */
export async function productionStartFor(
  orderId: string,
): Promise<ProductionStart> {
  const { getSettings } = await import("@/lib/settings");
  const [reqs, settings, order] = await Promise.all([
    signatureRequirements(orderId),
    getSettings(),
    getStore().get("orders", orderId),
  ]);
  // O prazo do fornecedor do pedido; sem ele, o padrão das Configurações.
  const own = order
    ? settings.productionStartDaysBySupplier?.[order.supplierId]
    : undefined;
  const days = typeof own === "number" ? own : settings.productionStartDays;
  // Pedido de compra (dono, 18/12/2026; docs/PRODUCTION.md, "Pré-produção
  // automática"): o início é o dia do pagamento do sinal + 1, sempre.
  if (order && autoPreProduction(order) && reqs.downPayment) {
    const paid =
      reqs.downPayment.status === "done"
        ? (reqs.downPayment.submittedAt ?? reqs.downPayment.updatedAt ?? null)
        : null;
    return {
      auto: true,
      days: PRODUCTION_START_AFTER_PAYMENT_DAYS,
      at: paid
        ? addDaysIso(
            `${dayInBrazil(paid)}T00:00:00.000Z`,
            PRODUCTION_START_AFTER_PAYMENT_DAYS,
          )
        : null,
    };
  }
  const signed = parseSignature(reqs.supplier);
  if (!signed) return { auto: !!reqs.supplier, days, at: null };
  // Pedido de compra com o item do sinal: a produção começa quando ele fecha
  // (sinal pago ou conta corrente), não na assinatura (mapa, P12 → R1).
  const released = reqs.downPayment
    ? reqs.downPayment.status === "done"
      ? (reqs.downPayment.submittedAt ?? reqs.downPayment.updatedAt)
      : null
    : signed.at;
  if (!released) return { auto: true, days, at: null };
  const base = released > signed.at ? released : signed.at;
  const start = new Date(`${dayInBrazil(base)}T00:00:00.000Z`);
  start.setUTCDate(start.getUTCDate() + days);
  return { auto: true, days, at: start.toISOString() };
}

/**
 * Prazo de início da produção de um fornecedor (dias depois do contrato
 * assinado). Só o administrador grava; vazio volta ao padrão das
 * Configurações. Vale para as próximas assinaturas.
 */
export async function setSupplierProductionStartDays(
  user: User,
  supplierId: string,
  days: number | null,
) {
  if (!isAdmin(user)) throw new ForbiddenError();
  const supplier = await getStore().get("parties", supplierId);
  // Os quatro tipos que podem ser o fornecedor do pedido (docs/PARTNER_FAMILIES.md).
  if (!supplier || !servesFamilies(supplier.type))
    throw new OrderSignatureError("order_not_found");
  if (days !== null && (!Number.isInteger(days) || days < 0 || days > 365))
    throw new OrderSignatureError("production_days_invalid");
  const { getSettings, setSetting } = await import("@/lib/settings");
  const map = {
    ...((await getSettings()).productionStartDaysBySupplier ?? {}),
  };
  if (days === null) delete map[supplierId];
  else map[supplierId] = days;
  await setSetting("productionStartDaysBySupplier", map);
  await audit(
    user,
    "supplier.production_start_days",
    "party",
    supplierId,
    days === null
      ? `Início da produção de ${supplier.name}: volta ao padrão das Configurações`
      : `Início da produção de ${supplier.name}: ${days} dia(s) depois do contrato assinado`,
  );
}

/**
 * O ETD e a fábrica automáticos do pedido de compra (dono, 18/12/2026): o
 * ETD é o início + o prazo de produção da Embalagem; a fábrica é a Factory
 * do book quando o pedido está em nome do Supplier, senão o próprio
 * fornecedor.
 */
async function autoPlanOf(order: Order, startAt: string) {
  const { supplierFactory, bookingFactory } = await import("./production");
  const requirements = await getStore().list("requirements", {
    filter: { orderId: order.id },
  });
  const leadDays = leadTimeDaysOf(requirements);
  const factory = await bookingFactory(order).catch(() => null);
  const own = factory ? null : await supplierFactory(order);
  return {
    leadDays,
    etd: autoEtdOf(startAt, leadDays),
    mode: (factory ? "trade" : "factory") as "trade" | "factory",
    factoryName: factory?.name ?? own?.name ?? null,
    factoryAddress: factory?.address ?? own?.address ?? null,
  };
}

/**
 * Pré-produção automática de pedidos que ainda não a têm (o sinal pago antes
 * desta regra, ou gravado fora da tela): grava o início, o ETD e a fábrica.
 * Não refaz o que já está gravado.
 */
export async function ensureAutoPlans(orderIds: readonly string[]) {
  if (!orderIds.length) return 0;
  const store = getStore();
  const ids = [...new Set(orderIds)];
  const [orders, tracks] = await Promise.all([
    store.list("orders", { filter: { id: ids } }),
    store
      .list("production_tracks", { filter: { orderId: ids } })
      .catch(() => []),
  ]);
  let applied = 0;
  for (const order of orders) {
    if (!autoPreProduction(order) || order.held) continue;
    if (!isOrderOpen(order.status)) continue;
    const track = tracks.find((x) => x.orderId === order.id);
    if (track?.productionStartAt && track.etd) continue;
    const { at } = await productionStartFor(order.id);
    if (!at) continue;
    // Com o início gravado e sem prazo de produção declarado, não há o que
    // acrescentar (o ETD fica em branco até o prazo existir).
    if (track?.productionStartAt === at) {
      const lead = leadTimeDaysOf(
        await store.list("requirements", { filter: { orderId: order.id } }),
      );
      if (lead === null) continue;
    }
    await applyProductionStart(null, order.id);
    applied += 1;
  }
  if (applied) {
    const { syncMilestones } = await import("./order-milestones");
    for (const id of ids) await syncMilestones(id).catch(() => null);
  }
  return applied;
}

/**
 * Todo pedido de compra com o sinal pago e ainda sem a Pré-produção
 * automática gravada (tela do passo; o sinal pago antes desta regra).
 */
export async function ensurePendingAutoPlans(): Promise<number> {
  const paid = await getStore()
    .list("requirements", {
      filter: { key: DOWN_PAYMENT_KEY, status: "done" },
    })
    .catch(() => []);
  return ensureAutoPlans(paid.map((r) => r.orderId));
}

/**
 * Contrato assinado: grava o início da produção na ficha de compra e no
 * acompanhamento da produção (de onde contam os follows de 5, 15 e 25 dias).
 * Nunca derruba a assinatura: falha aqui fica no log e a ficha continua
 * mostrando a data calculada.
 */
export async function applyProductionStart(user: User | null, orderId: string) {
  try {
    const store = getStore();
    const { at } = await productionStartFor(orderId);
    if (!at) return;
    const [sheet] = await store.list("purchase_sheets", {
      filter: { orderId },
      limit: 1,
    });
    if (sheet && sheet.productionStartAt !== at)
      await store.update("purchase_sheets", sheet.id, {
        productionStartAt: at,
      });
    const [track] = await store.list("production_tracks", {
      filter: { orderId },
      limit: 1,
    });
    // Pedido de compra (dono, 18/12/2026): o ETD e a fábrica também entram
    // sozinhos, uma vez (o ETD já informado não é trocado aqui).
    const order = await store.get("orders", orderId);
    const plan =
      order && autoPreProduction(order) && !track?.etd
        ? await autoPlanOf(order, at)
        : null;
    const etdPatch = plan?.etd
      ? {
          etd: plan.etd,
          etdOriginal: track?.etdOriginal ?? plan.etd,
          etdHistory: [
            ...(track?.etdHistory ?? []),
            {
              from: null,
              to: plan.etd,
              at: new Date().toISOString(),
              byUserId: user?.id ?? "",
              reason: `Automático: início da produção + ${plan.leadDays} dia(s) do prazo de produção`,
            },
          ],
        }
      : {};
    const factoryPatch =
      plan && !track?.factoryName?.trim()
        ? {
            mode: track?.mode ?? plan.mode,
            factoryName: plan.factoryName,
            factoryAddress: track?.factoryAddress ?? plan.factoryAddress,
          }
        : {};
    if (track) {
      if (
        track.productionStartAt !== at ||
        Object.keys(etdPatch).length ||
        Object.keys(factoryPatch).length
      )
        await store.update("production_tracks", track.id, {
          productionStartAt: at,
          ...etdPatch,
          ...factoryPatch,
          updatedByUserId: user?.id ?? null,
        });
    } else {
      await store.create("production_tracks", {
        orderId,
        mode: null,
        factoryName: null,
        factoryAddress: null,
        productionStartAt: at,
        etd: null,
        etdOriginal: null,
        etdHistory: [],
        followups: [],
        inspectionScheduledAt: null,
        inspectionNote: null,
        ...etdPatch,
        ...factoryPatch,
        updatedByUserId: user?.id ?? null,
      });
    }
    await audit(
      user,
      "order.production_start",
      "order",
      orderId,
      `Início da produção definido pelo contrato assinado (e o sinal, no pedido de compra): ${at.slice(0, 10)}`,
    );
  } catch (error) {
    console.error("[order-signature] início da produção", error);
  }
}

/**
 * Depois das duas assinaturas, o pedido vai ao Sankhya (docs/SANKHYA.md).
 * Sem integração ligada, fica "pendente": a Wellmix gera no ERP e informa o
 * número no pedido. Nunca derruba a assinatura: falha aqui fica no log.
 */
export async function sendOrderToErp(
  user: User,
  orderId: string,
): Promise<{
  synced: boolean;
  erpNumber: string | null;
  /** Pedido de importação ainda sem o documento no Sankhya. */
  importOrder?: boolean;
  /** A tela do pedido da consulta, onde fica o "Enviar ao Sankhya de novo". */
  importOrderLink?: string | null;
}> {
  const store = getStore();
  try {
    const order = await store.get("orders", orderId);
    if (!order) return { synced: false, erpNumber: null };
    if (order.erpNumber) return { synced: true, erpNumber: order.erpNumber };
    // Pedido que nasceu pela tela de criação do pedido (ou a entrega dele):
    // o documento do Sankhya é o pedido de importação, enviado pela tela. O
    // adaptador genérico incluiria uma 1101 sem os dados do pedido, e o
    // "Enviar ao Sankhya de novo" incluiria outra (docs/INQUIRY_ORDER.md,
    // seção 13). Aqui nada é enviado: quem assina não espera o Sankhya.
    const { importOrderOf } = await import("./import-order");
    const importParent = await importOrderOf(order);
    // A cópia de teste só do portal nunca vai ao Sankhya (dono, 15/12/2026).
    // A parte de uma inspeção parcial também não (dono, 21/12/2026).
    if (order.portalOnly || order.splitOfOrderId)
      return { synced: false, erpNumber: null };
    if (importParent) {
      const [inquiry] = await store
        .list("supplier_requests", {
          filter: { orderId: importParent.id },
          limit: 1,
        })
        .catch(() => []);
      return {
        synced: false,
        erpNumber: null,
        importOrder: true,
        importOrderLink: inquiry
          ? `/app/supplier-requests/${inquiry.id}/order`
          : null,
      };
    }
    const items = await store.list("order_items", { filter: { orderId } });
    const { getSankhyaAdapter } = await import("@/lib/integrations/sankhya");
    const sync = await getSankhyaAdapter().createOrder(order, items);
    if (sync.status !== "synced") return { synced: false, erpNumber: null };
    await store.update("orders", orderId, {
      erpSyncStatus: "synced",
      erpNumber: sync.erpNumber,
    });
    await audit(
      user,
      "order.erp_sync",
      "order",
      orderId,
      `Pedido #${order.number} gerado no Sankhya depois da assinatura: ${sync.erpNumber}`,
      null,
      { erpNumber: sync.erpNumber },
    );
    return { synced: true, erpNumber: sync.erpNumber };
  } catch (error) {
    console.error("[order-signature] erp", orderId, error);
    return { synced: false, erpNumber: null };
  }
}

/**
 * O administrador devolve a assinatura do fornecedor (arquivo errado,
 * ilegível, de outro pedido): o item volta a pendente, com o motivo, e o
 * fornecedor é avisado para assinar de novo. Só com a Preparação aberta.
 */
export async function reopenSupplierSignature(
  user: User,
  orderId: string,
  reason: string,
): Promise<void> {
  if (!isAdmin(user)) throw new ForbiddenError();
  const store = getStore();
  const order = await store.get("orders", orderId);
  if (!order) throw new OrderSignatureError("order_not_found");
  const text = reason.trim();
  if (text.length < 3 || text.length > 500)
    throw new OrderSignatureError("signature_reason_required");
  const { supplier } = await signatureRequirements(order.id);
  const before = parseSignature(supplier);
  if (!supplier || !before)
    throw new OrderSignatureError("signature_not_applicable");
  if (!(await supplierSignatureReopenable(supplier)))
    throw new OrderSignatureError("stage_not_active");
  await store.update("requirements", supplier.id, {
    status: "pending",
    value: null,
    note: text,
    submittedByUserId: null,
    submittedAt: null,
  });
  await audit(
    user,
    "order.signature_reopened",
    "order",
    order.id,
    `Assinatura do fornecedor devolvida no pedido #${order.number}: ${text}`,
    before,
    null,
  );
  await notify(
    { role: "supplier", partyId: order.supplierId },
    {
      kind: "action",
      actor: "recipient",
      link: `/app/orders/${order.id}/purchase-order`,
      text: (t) => ({
        subject: t("notif.orderSignReopened.subject", {
          n: String(order.number),
        }),
        body: t("notif.orderSignReopened.body", { reason: text }),
      }),
    },
  );
}

/* ------------------------------------------------------------------------ */
/* PDF do documento                                                           */
/* ------------------------------------------------------------------------ */

/**
 * O documento do pedido em PDF, para o fornecedor baixar, assinar e anexar de
 * volta: a folha do pedido no formato do modelo da Wellmix (deitada, com o
 * cabeçalho, os itens em duas faixas, os totais e os procedimentos), com a
 * versão (impressão digital) no rodapé. `printedBy`: quem gerou o arquivo.
 */
export async function renderOrderDocumentPdf(
  view: Pick<
    OrderSignatureView,
    "order" | "document" | "hash" | "wellmix" | "supplier"
  >,
  options: {
    printedBy?: string | null;
    printedAt?: string;
    /** Endereço do portal (origem), para o link das artes do pedido. */
    origin?: string | null;
  } = {},
): Promise<Uint8Array> {
  const [{ buildOrderSheet }, { renderOrderSheetPdf, loadOrderSheetPhotos }] =
    await Promise.all([import("./order-sheet"), import("./order-sheet-pdf")]);
  const sheet = await buildOrderSheet(view.order, view.document, view.wellmix);
  const photos = await loadOrderSheetPhotos(sheet);
  return renderOrderSheetPdf({
    photos,
    // O "Link Artwork" de cada item abre as imagens do produto num link
    // público (dono, 17/12/2026); o zip das artes do pedido pedia login.
    artworkUrlFor: await galleryLinkFor(view.order.id, options.origin),
    sheet,
    hash: view.hash,
    wellmix: view.wellmix,
    supplier: view.supplier,
    printedBy: options.printedBy ?? null,
    printedAt: options.printedAt ?? new Date().toISOString(),
  });
}

/**
 * A mesma folha do pedido em Excel (docs/ORDER_SIGNATURE.md, seção 2f), só
 * para a Wellmix: os mesmos dados do PDF, com os números como número.
 */
export async function renderOrderDocumentXlsx(
  view: Pick<
    OrderSignatureView,
    "order" | "document" | "hash" | "wellmix" | "supplier"
  >,
  options: {
    printedBy?: string | null;
    printedAt?: string;
    origin?: string | null;
  } = {},
): Promise<Uint8Array> {
  const [
    { buildOrderSheet },
    { loadOrderSheetPhotos },
    { renderOrderSheetXlsx },
  ] = await Promise.all([
    import("./order-sheet"),
    import("./order-sheet-pdf"),
    import("./order-sheet-xlsx"),
  ]);
  const sheet = await buildOrderSheet(view.order, view.document, view.wellmix);
  const photos = await loadOrderSheetPhotos(sheet);
  return renderOrderSheetXlsx({
    photos,
    // O "Link Artwork" de cada item abre as imagens do produto num link
    // público (dono, 17/12/2026); o zip das artes do pedido pedia login.
    artworkUrlFor: await galleryLinkFor(view.order.id, options.origin),
    sheet,
    hash: view.hash,
    printedBy: options.printedBy ?? null,
    printedAt: options.printedAt ?? new Date().toISOString(),
    wellmix: view.wellmix,
  });
}

/** O link público das imagens de cada produto do pedido (sem origem, nenhum). */
async function galleryLinkFor(orderId: string, origin?: string | null) {
  if (!origin) return () => null;
  const { galleryPath } = await import("./product-gallery");
  return (item: { productId?: string | null }) =>
    item.productId ? `${origin}${galleryPath(orderId, item.productId)}` : null;
}

/**
 * Contrato já assinado pela Wellmix (dono, 18/12/2026: "o contrato em pdf e
 * excel já nascer com essa atividade feita do lado da Wellmix e aberta como
 * pendência para o Supplier assinar do lado dele"; docs/ORDER_SIGNATURE.md,
 * "Contrato já assinado pela Wellmix"): o pedido de compra que vai para a
 * produção (não o Master control) nasce com a assinatura da Wellmix, a imagem
 * no PDF e no Excel (`method: "stamp"`); a vez passa ao fornecedor, que é
 * avisado. Espera o pedido de amostras definido, onde o pedido o tem. Nunca
 * derruba quem chama.
 */
export async function autoSignWellmix(orderId: string): Promise<boolean> {
  try {
    const store = getStore();
    const order = await store.get("orders", orderId);
    if (
      !order ||
      order.flow !== "supplier_request" ||
      !isOrderOpen(order.status) ||
      !contractDocumentReady(order)
    )
      return false;
    const reqs = await signatureRequirements(order.id);
    if (!reqs.wellmix || reqs.wellmix.status === "done") return false;
    if (reqs.send && reqs.send.status !== "done") return false;
    if (reqs.samples && reqs.samples.status !== "done") return false;
    const at = new Date().toISOString();
    const hash = orderDocumentHash(await buildOrderDocument(order));
    const signature: OrderSignature = {
      side: "wellmix",
      name: WELLMIX_SIGNATURE_NAME,
      userId: "",
      userName: WELLMIX_SIGNATURE_NAME,
      at,
      hash,
      method: "stamp",
    };
    await store.update("requirements", reqs.wellmix.id, {
      status: "done",
      value: JSON.stringify(signature),
      submittedByUserId: null,
      submittedAt: at,
    });
    await audit(
      null,
      "order.signed",
      "order",
      order.id,
      `Documento do pedido #${order.number} assinado pela Wellmix (assinatura padrão) (versão ${hash.slice(0, 12)})`,
      null,
      { side: "wellmix", method: "stamp", hash },
    );
    await notify(
      { role: "supplier", partyId: order.supplierId },
      {
        kind: "action",
        actor: "recipient",
        link: `/app/orders/${order.id}/purchase-order`,
        text: (t) => ({
          subject: t("notif.orderSign.subject", { n: String(order.number) }),
          body: t("notif.orderSign.body"),
        }),
      },
    ).catch(() => undefined);
    const { syncMilestones } = await import("./order-milestones");
    await syncMilestones(order.id, { shadow: !!order.held }).catch(() => null);
    return true;
  } catch (error) {
    console.error("[order-signature] assinatura da Wellmix", orderId, error);
    return false;
  }
}
