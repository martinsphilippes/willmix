import "server-only";

import { assertWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import { assertCan, canSeePurchasePrice } from "@/lib/auth/function-access";
import {
  getStore,
  type ColorPlan,
  type SupplierRequest,
  type SupplierRequestEvent,
  type SupplierRequestItem,
  type SupplierRequestVariant,
  type User,
} from "@/lib/db";
import {
  scheduleTotal,
  type RequestSchedule,
} from "@/lib/workflow/request-schedule";
import { audit } from "./audit";
import { SupplierRequestError } from "./supplier-requests";

/*
 * Programação e preço do item da Consulta depois de estruturada (dono,
 * 08/12/2026; docs/SUPPLIER_REQUESTS.md, "Mudar programação e preço na
 * Consulta"):
 * - a Wellmix muda o preço do produto na tela do item (`?view=item`); a
 *   programação, a quantidade e o preço por cor, refazendo a Seleção (a
 *   programação na Consulta saiu no mesmo dia: descasava a cor da
 *   programação do item);
 * - vale até o produto entrar no pedido de compra da consulta (`orderId`);
 * - com a resposta do fornecedor já dada (respondido ou aprovado), o item
 *   volta para ele responder: a resposta anterior fica no Histórico, a
 *   situação volta a "Aguardando fornecedor" e ele recebe o aviso.
 */

/** Situações em que o item ainda muda (o cancelado e o recusado, não). */
const EDITABLE = new Set(["open", "answered", "approved"]);

/** O que muda no item. Ausente = fica como está. */
export interface RequestTermsPatch {
  /** Preço por unidade da cotação (peça ou embalagem), na moeda do item. */
  price?: number | null;
  quantity?: number;
  schedule?: RequestSchedule | null;
  colorPlan?: ColorPlan | null;
  /** Refazer a Seleção: a cópia do item, a combinação e as alternativas. */
  item?: SupplierRequestItem;
  variant?: SupplierRequestVariant | null;
  alternativeItemIds?: string[] | null;
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** A programação sem o que não muda o pedido (para comparar). */
const scheduleKey = (s: RequestSchedule | null | undefined) =>
  s?.items.length
    ? s.items.map((i) => `${i.quantity}@${i.expectedAt}`).join(",")
    : "";

/** Texto curto, sem tradução (o Histórico traduz na tela). */
function scheduleText(s: RequestSchedule | null | undefined, qty: number) {
  return s?.items.length
    ? `${s.items.length} entrega(s): ${s.items.map((i) => `${i.quantity.toLocaleString("pt-BR")} em ${i.expectedAt.split("-").reverse().join("/")}`).join("; ")}`
    : `entrega única de ${qty.toLocaleString("pt-BR")}`;
}

/** O item pode mudar? (Wellmix, antes do pedido, sem estar cancelado.) */
export function requestTermsEditable(
  r: Pick<SupplierRequest, "status" | "orderId">,
): boolean {
  return !r.orderId && EDITABLE.has(r.status);
}

/**
 * Grava a mudança no item e, com a resposta do fornecedor já dada, devolve a
 * vez a ele. Sem nada diferente, não grava. Devolve o item como ficou e se
 * mudou.
 */
export async function applyRequestTerms(
  user: User,
  request: SupplierRequest,
  patch: RequestTermsPatch,
  why: "consulta" | "selection",
): Promise<{ request: SupplierRequest; changed: boolean }> {
  if (request.orderId)
    throw new SupplierRequestError("supplier_request_terms_ordered");
  if (!EDITABLE.has(request.status))
    throw new SupplierRequestError("supplier_request_terms_closed");
  const item =
    patch.price !== undefined
      ? { ...(patch.item ?? request.item), price: patch.price }
      : (patch.item ?? request.item);
  const schedule =
    patch.schedule !== undefined
      ? patch.schedule?.items.length
        ? patch.schedule
        : null
      : (request.schedule ?? null);
  const quantity =
    patch.quantity !== undefined
      ? Math.round(patch.quantity)
      : schedule
        ? Math.round(scheduleTotal(schedule))
        : request.quantity;
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1e9)
    throw new SupplierRequestError("supplier_request_qty_required");

  const lines: string[] = [];
  const priceChanged = !same(item.price, request.item.price);
  if (priceChanged)
    lines.push(
      `preço ${item.currency ?? ""} ${request.item.price?.toLocaleString("pt-BR") ?? "—"} → ${item.currency ?? ""} ${item.price?.toLocaleString("pt-BR") ?? "—"}`.replace(
        /\s+/g,
        " ",
      ),
    );
  const scheduleChanged =
    quantity !== request.quantity ||
    scheduleKey(schedule) !== scheduleKey(request.schedule);
  if (scheduleChanged)
    lines.push(
      `programação: ${scheduleText(request.schedule, request.quantity)} → ${scheduleText(schedule, quantity)}`,
    );
  const otherChanged =
    (patch.item !== undefined &&
      !same(
        { ...patch.item, price: null },
        { ...request.item, price: null },
      )) ||
    (patch.variant !== undefined && !same(patch.variant, request.variant)) ||
    (patch.colorPlan !== undefined &&
      !same(patch.colorPlan, request.colorPlan));
  if (otherChanged && !lines.length) lines.push("embalagem ou variação");
  const altChanged =
    patch.alternativeItemIds !== undefined &&
    !same(patch.alternativeItemIds, request.alternativeItemIds);
  if (!lines.length && !altChanged) return { request, changed: false };

  const store = getStore();
  const now = new Date().toISOString();
  // Só as alternativas (a Wellmix vê; o fornecedor não): nada volta a ele.
  if (!lines.length) {
    const updated = await store.update("supplier_requests", request.id, {
      alternativeItemIds: patch.alternativeItemIds?.length
        ? patch.alternativeItemIds
        : null,
    });
    return { request: updated, changed: false };
  }
  const answered = request.status !== "open";
  const history = [...(request.negotiation ?? [])];
  // A resposta antiga, de antes do histórico, entra nele antes de sair dos
  // campos (nada se perde).
  if (
    answered &&
    request.supplierCanDo &&
    !history.some((e) => e.kind === "answer")
  )
    history.push({
      id: crypto.randomUUID(),
      at: request.respondedAt ?? now,
      kind: "answer",
      side: "supplier",
      byUserId: request.respondedByUserId ?? request.createdByUserId,
      canDo: request.supplierCanDo,
      price: request.supplierPrice ?? null,
      currency: request.supplierCurrency ?? null,
      moq: request.supplierMoq ?? null,
      leadTimeDays: request.supplierLeadTimeDays ?? null,
      incoterm: request.supplierIncoterm ?? null,
      text: request.supplierNote ?? null,
      onBehalf: false,
    });
  const text = `${why === "selection" ? "Revisão da Seleção" : "Mudança na Consulta"}: ${lines.join("; ")}.${
    request.status === "approved" && request.decidedAt
      ? ` A aprovação de ${request.decidedAt.slice(0, 10).split("-").reverse().join("/")} volta para nova resposta do fornecedor.`
      : answered
        ? " A resposta anterior fica acima; o fornecedor responde de novo."
        : ""
  }`;
  const event: SupplierRequestEvent = {
    id: crypto.randomUUID(),
    at: now,
    kind: "terms",
    side: "wellmix",
    byUserId: user.id,
    price: item.price ?? null,
    currency: item.currency ?? null,
    text,
  };
  const updated = await store.update("supplier_requests", request.id, {
    item,
    quantity,
    schedule,
    ...(patch.colorPlan !== undefined ? { colorPlan: patch.colorPlan } : {}),
    ...(patch.variant !== undefined ? { variant: patch.variant } : {}),
    ...(patch.alternativeItemIds !== undefined
      ? {
          alternativeItemIds: patch.alternativeItemIds?.length
            ? patch.alternativeItemIds
            : null,
        }
      : {}),
    negotiation: [...history, event].slice(-500),
    // Volta para o fornecedor responder (dono, 08/12/2026).
    ...(answered
      ? {
          status: "open" as const,
          supplierCanDo: null,
          supplierPrice: null,
          supplierCurrency: null,
          supplierMoq: null,
          supplierLeadTimeDays: null,
          supplierIncoterm: null,
          supplierNote: null,
          respondedAt: null,
          respondedByUserId: null,
          decidedAt: null,
          decidedByUserId: null,
          decisionNote: null,
          slaNotifiedAt: null,
        }
      : {}),
  });
  await audit(
    user,
    "supplier_request.terms",
    "supplier_request",
    request.id,
    `Solicitação ao fornecedor nº ${request.number}: ${text}${answered ? ` (${request.status} → open: volta para o fornecedor responder)` : ""}`,
    {
      status: request.status,
      price: request.item.price ?? null,
      quantity: request.quantity,
      schedule: request.schedule ?? null,
    },
    {
      status: updated.status,
      price: item.price ?? null,
      quantity,
      schedule,
    },
  );
  const { notify } = await import("./notifications");
  await notify(
    { role: "supplier", partyId: request.supplierId },
    {
      link: `/app/supplier-requests/${request.id}?view=item`,
      kind: "action",
      text: (t) => ({
        subject: t("consultaTerms.notify.subject", { n: request.number }),
        body: t(
          answered
            ? "consultaTerms.notify.bodyAgain"
            : "consultaTerms.notify.body",
          {
            n: request.number,
            code:
              request.item.factoryItemCode ?? request.item.description ?? "",
          },
        ),
      }),
    },
  ).catch((error) => console.error("notify(supplier_request.terms)", error));
  return { request: updated, changed: true };
}

/** O que a tela do item manda: só o preço (dono, 08/12/2026). */
export interface EditRequestTermsInput {
  price: number;
}

/**
 * "Mudar preço" na tela do item da Consulta (Wellmix com a decisão da cotação
 * e "Ver preço de compra"). Só o preço: a programação e a quantidade de cada
 * cor vêm da Seleção, e mudar a de uma cor só ali descasaria o item da
 * programação dele (dono, 08/12/2026); para mudar a programação, "Rever a
 * escolha" na Seleção.
 */
export async function editRequestTerms(
  user: User,
  id: string,
  input: EditRequestTermsInput,
): Promise<SupplierRequest> {
  assertWellmix(user);
  assertScreen(user, "quotes");
  assertCan(user, "supplierRequest.decide");
  if (!canSeePurchasePrice(user)) throw new SupplierRequestError("forbidden");
  if (!Number.isFinite(input.price) || input.price <= 0 || input.price > 1e9)
    throw new SupplierRequestError("supplier_request_price_required");
  const store = getStore();
  const request = await store.get("supplier_requests", id);
  if (!request) throw new SupplierRequestError("not_found");
  const price = Math.round(input.price * 1e6) / 1e6;
  return (await applyRequestTerms(user, request, { price }, "consulta"))
    .request;
}
