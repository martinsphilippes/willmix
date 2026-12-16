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
  addDaysIso,
  scheduleTotal,
  type RequestSchedule,
} from "@/lib/workflow/request-schedule";
import { reschedule } from "@/lib/consulta-rounds";
import { sameValue } from "@/lib/same-value";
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

/** Igual pelo conteúdo, sem a ordem das chaves do banco (sameValue). */
const same = sameValue;

/** A programação sem o que não muda o pedido (para comparar). */
const scheduleKey = (s: RequestSchedule | null | undefined) =>
  s?.items.length
    ? s.items.map((i) => `${i.quantity}@${i.expectedAt}`).join(",")
    : "";

/** Só as quantidades de cada entrega (sem as datas). */
const quantityKey = (s: RequestSchedule | null | undefined) =>
  s?.items.length ? s.items.map((i) => i.quantity).join(",") : "";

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
  // Só as datas mudaram (as mesmas quantidades em cada entrega): o
  // fornecedor é avisado, mas a resposta e a aprovação ficam (dono,
  // 10/12/2026: ajustar a data da 1ª programação ou o intervalo não devolve o
  // item para ele).
  const datesOnly =
    scheduleChanged &&
    quantity === request.quantity &&
    quantityKey(schedule) === quantityKey(request.schedule);
  if (scheduleChanged)
    lines.push(
      `programação: ${scheduleText(request.schedule, request.quantity)} → ${scheduleText(schedule, quantity)}`,
    );
  // Variação e arte trocadas no mesmo item (dono, 10/12/2026: a variação
  // pode mudar no mesmo diálogo, sem cancelar o item).
  if (
    patch.variant !== undefined &&
    (patch.variant?.variation ?? null) !== (request.variant?.variation ?? null)
  )
    lines.push(
      `variação ${request.variant?.variation ?? "—"} → ${patch.variant?.variation ?? "—"}`,
    );
  if (
    patch.variant !== undefined &&
    (patch.variant?.artDocumentId ?? null) !==
      (request.variant?.artDocumentId ?? null)
  )
    lines.push(patch.variant?.artDocumentId ? "arte nova" : "arte retirada");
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
  const reopens =
    priceChanged ||
    (scheduleChanged && !datesOnly) ||
    otherChanged;
  const answered = request.status !== "open" && reopens;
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
    answered && request.status === "approved" && request.decidedAt
      ? ` A aprovação de ${request.decidedAt.slice(0, 10).split("-").reverse().join("/")} volta para nova resposta do fornecedor.`
      : answered
        ? " A resposta anterior fica acima; o fornecedor responde de novo."
        : request.status !== "open"
          ? " Só as datas mudaram; a resposta do fornecedor continua valendo."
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

/*
 * Variação e arte no item da Consulta (dono, 10/12/2026;
 * docs/SUPPLIER_REQUESTS.md, "Variação, cancelados e containers na
 * Consulta"): a variação pode mudar no mesmo diálogo (ex.: a fábrica não
 * consegue fazer a cor e a Wellmix troca para ver se a nova é possível), sem
 * cancelar o item. O que mudar volta para o fornecedor responder, como o
 * preço. A escolha da Seleção acompanha, para "Rever a escolha" abrir já com
 * a variação nova.
 */

export interface EditRequestVariantInput {
  /** Texto da variação (vazio = sem variação). */
  variation: string;
  /** Arte nova (imagem). */
  art?: File | null;
  /** Tirar a arte atual. */
  removeArt?: boolean;
}

/** A escolha da Seleção que abriu o item (a gravada, ainda na Consulta). */
async function selectionGroupOf(request: SupplierRequest) {
  const store = getStore();
  const groups = await store
    .list("selection_groups", { filter: { status: "requested" } })
    .catch(() => []);
  return (
    groups.find(
      (g) =>
        g.supplierRequestIds?.includes(request.id) ||
        g.supplierRequestId === request.id,
    ) ?? null
  );
}

export async function editRequestVariant(
  user: User,
  id: string,
  input: EditRequestVariantInput,
): Promise<SupplierRequest> {
  assertWellmix(user);
  assertScreen(user, "quotes");
  assertCan(user, "supplierRequest.decide");
  const store = getStore();
  const request = await store.get("supplier_requests", id);
  if (!request) throw new SupplierRequestError("not_found");
  if (!requestTermsEditable(request))
    throw new SupplierRequestError(
      request.orderId
        ? "supplier_request_terms_ordered"
        : "supplier_request_terms_closed",
    );
  const { cleanVariation, comboKey } = await import("@/lib/selection-packing");
  const variation = cleanVariation(input.variation ?? "") || null;
  const before = request.variant ?? null;
  const units = before?.units ?? 1;
  const key = comboKey(variation, units);
  // Outro item vivo do mesmo produto na consulta já tem esta variação.
  if (variation !== (before?.variation ?? null) && request.batchId) {
    const siblings = await store.list("supplier_requests", {
      filter: { batchId: request.batchId },
    });
    if (
      siblings.some(
        (s) =>
          s.id !== request.id &&
          s.bookingItemId === request.bookingItemId &&
          EDITABLE.has(s.status) &&
          (s.variant?.key ?? "") === key,
      )
    )
      throw new SupplierRequestError("supplier_request_variant_taken");
  }
  let art = before?.artDocumentId ?? null;
  if (input.art && input.art.size) {
    if (!(input.art.type ?? "").startsWith("image/"))
      throw new SupplierRequestError("mime");
    const { uploadDocument } = await import("./documents");
    art = (
      await uploadDocument(user, input.art, {
        type: "photo",
        visibility: "internal",
        supplierRequestId: request.id,
      })
    ).id;
  } else if (input.removeArt) art = null;
  const chosen = request.bookingItemId
    ? await store.get("booking_items", request.bookingItemId).catch(() => null)
    : null;
  const { colorsOf } = await import("@/lib/color-split");
  const bookColors = colorsOf(chosen?.colorAssortment);
  const variant: SupplierRequestVariant = {
    ...(before ?? {
      units: 1,
      pieceCarton: request.item.masterCartonQty ?? null,
      mix: false,
      selectionGroupId: null,
    }),
    key,
    variation,
    artDocumentId: art,
    custom: !!variation && !bookColors.includes(variation),
  };
  // O nome do item leva a variação ("Produto · COR"), como na abertura.
  const oldLabel = before?.variation ?? null;
  const name = request.item.productName ?? null;
  const base =
    name && oldLabel && name.endsWith(` · ${oldLabel}`)
      ? name.slice(0, -` · ${oldLabel}`.length)
      : name;
  const item = {
    ...request.item,
    productName:
      base && (oldLabel || variation)
        ? variation
          ? `${base} · ${variation}`
          : base
        : name,
  };
  const { request: updated, changed } = await applyRequestTerms(
    user,
    request,
    { variant, item },
    "consulta",
  );
  if (changed) await syncGroupVariant(user, request, before, variant);
  return updated;
}

/** A escolha da Seleção acompanha a variação e a arte trocadas na Consulta. */
async function syncGroupVariant(
  user: User,
  request: SupplierRequest,
  before: SupplierRequestVariant | null,
  after: SupplierRequestVariant,
): Promise<void> {
  const group = await selectionGroupOf(request);
  const packing = group?.packing;
  if (!group || !packing || !before) return;
  const lines = packing.lines.map((l) =>
    l.key === before.key
      ? {
          ...l,
          key: after.key,
          variation: after.variation,
          artDocumentId: after.artDocumentId,
        }
      : l,
  );
  let variations = packing.variations;
  if (after.variation && !variations.some((v) => v.label === after.variation)) {
    const old = variations.find((v) => v.label === before.variation);
    variations = [
      ...variations,
      {
        label: after.variation,
        custom: !!after.custom,
        price: old?.price,
        pantone: old?.pantone,
      },
    ];
  }
  // A variação antiga sai quando nenhuma combinação fica com ela.
  if (!lines.some((l) => l.variation === before.variation))
    variations = variations.filter((v) => v.label !== before.variation);
  await getStore()
    .update("selection_groups", group.id, {
      packing: { ...packing, lines, variations },
      updatedByUserId: user.id,
    })
    .catch((error: unknown) =>
      console.error("syncGroupVariant", group.id, error),
    );
}

/*
 * Containers e programações da Consulta (dono, 10/12/2026): no modal da
 * Consulta, a Wellmix ajusta a quantidade de cada produto em cada
 * programação para encher os containers. Cada item mudado volta para o
 * fornecedor responder (como o preço) e a escolha da Seleção acompanha.
 */

export interface ConsultaQuantityInput {
  id: string;
  /** Quantidade (na unidade do item) de cada programação, na ordem; a única. */
  rounds: number[];
}

export async function editConsultaQuantities(
  user: User,
  anchorId: string,
  input: ConsultaQuantityInput[],
): Promise<{ changed: number }> {
  assertWellmix(user);
  assertScreen(user, "quotes");
  assertCan(user, "supplierRequest.decide");
  const store = getStore();
  const anchor = await store.get("supplier_requests", anchorId);
  if (!anchor) throw new SupplierRequestError("not_found");
  let changed = 0;
  for (const line of input.slice(0, 200)) {
    const request = await store.get("supplier_requests", line.id);
    if (!request) throw new SupplierRequestError("not_found");
    // Só os itens desta consulta.
    if (
      request.id !== anchor.id &&
      (!anchor.batchId || request.batchId !== anchor.batchId)
    )
      throw new SupplierRequestError("forbidden");
    if (!requestTermsEditable(request)) continue;
    // Item com mais de uma cor por programação: a divisão é da Seleção.
    if ((request.colorPlan?.included?.length ?? 0) > 1) continue;
    const rounds = line.rounds.map((q) => Math.round(q));
    if (rounds.some((q) => !Number.isFinite(q) || q < 0 || q > 1e9))
      throw new SupplierRequestError("supplier_request_qty_required");
    const items = request.schedule?.items ?? [];
    let patch: RequestTermsPatch;
    if (items.length) {
      if (rounds.length !== items.length)
        throw new SupplierRequestError("invalid_input");
      const kept = items
        .map((it, i) => ({ ...it, quantity: rounds[i] }))
        .filter((it) => it.quantity > 0)
        .map((it, i) => ({ ...it, index: i + 1 }));
      if (!kept.length)
        throw new SupplierRequestError("supplier_request_qty_required");
      patch = {
        schedule: { ...request.schedule!, items: kept },
        quantity: kept.reduce((n, it) => n + it.quantity, 0),
      };
    } else {
      if (rounds.length !== 1 || rounds[0] <= 0)
        throw new SupplierRequestError("supplier_request_qty_required");
      patch = { quantity: rounds[0] };
    }
    // A cor única do item acompanha (a divisão por cor é a própria quantidade).
    const plan = request.colorPlan;
    if (plan?.rows.length === 1) {
      const rows = patch.schedule?.items.map((i) => i.quantity) ?? [
        patch.quantity!,
      ];
      patch.colorPlan = {
        ...plan,
        rows: [{ ...plan.rows[0], quantity: patch.quantity!, rounds: rows }],
      };
    }
    const result = await applyRequestTerms(user, request, patch, "consulta");
    if (!result.changed) continue;
    changed++;
    await syncGroupQuantity(user, result.request).catch((error: unknown) =>
      console.error("syncGroupQuantity", request.id, error),
    );
  }
  return { changed };
}

/*
 * Data da 1ª programação e intervalo de toda a consulta (dono, 10/12/2026;
 * docs/SUPPLIER_REQUESTS.md, "Gestão da consulta e ajuste dos containers"):
 * para os containers baterem, as programações de todos os produtos da
 * consulta passam a sair no mesmo dia e com o mesmo intervalo. As
 * quantidades não mudam; cada item mudado volta para o fornecedor responder
 * (como a quantidade) e a escolha da Seleção acompanha. O item de entrega
 * única não tem data e fica como está.
 */
export interface ConsultaScheduleChange {
  firstDate?: string | null;
  intervalDays?: number | null;
}

export async function editConsultaSchedule(
  user: User,
  anchorId: string,
  change: ConsultaScheduleChange,
): Promise<{ changed: number; single: number }> {
  assertWellmix(user);
  assertScreen(user, "quotes");
  assertCan(user, "supplierRequest.decide");
  if (!change.firstDate && (change.intervalDays ?? null) === null)
    throw new SupplierRequestError("invalid_input");
  const store = getStore();
  const anchor = await store.get("supplier_requests", anchorId);
  if (!anchor) throw new SupplierRequestError("not_found");
  const rows = anchor.batchId
    ? await store.list("supplier_requests", {
        filter: { batchId: anchor.batchId },
      })
    : [anchor];
  let changed = 0;
  let single = 0;
  for (const request of rows.slice(0, 200)) {
    if (!requestTermsEditable(request)) continue;
    const schedule = reschedule(request.schedule, change);
    if (!schedule) {
      single++;
      continue;
    }
    const result = await applyRequestTerms(
      user,
      request,
      { schedule },
      "consulta",
    );
    if (!result.changed) continue;
    changed++;
    await syncGroupSchedule(user, result.request).catch((error: unknown) =>
      console.error("syncGroupSchedule", request.id, error),
    );
  }
  return { changed, single };
}

/** A escolha da Seleção acompanha as datas mudadas na Consulta. */
async function syncGroupSchedule(
  user: User,
  request: SupplierRequest,
): Promise<void> {
  const group = await selectionGroupOf(request);
  const next = request.schedule;
  if (!group?.schedule?.items.length || !next?.items.length) return;
  await getStore().update("selection_groups", group.id, {
    schedule: {
      ...group.schedule,
      firstDate: next.firstDate,
      intervalDays: next.intervalDays,
      items: group.schedule.items.map((it, i) => ({
        ...it,
        expectedAt: addDaysIso(next.firstDate, next.intervalDays * i),
      })),
    },
    updatedByUserId: user.id,
  });
}

/** A escolha da Seleção acompanha a quantidade mudada na Consulta. */
async function syncGroupQuantity(
  user: User,
  request: SupplierRequest,
): Promise<void> {
  const group = await selectionGroupOf(request);
  if (!group) return;
  const dates = group.schedule?.items.map((i) => i.expectedAt) ?? [];
  const byDate = new Map(
    (request.schedule?.items ?? []).map((i) => [i.expectedAt, i.quantity]),
  );
  const packing = group.packing;
  const variant = request.variant;
  if (packing && variant) {
    const units = Math.max(1, variant.units);
    const lines = packing.lines.map((l) =>
      l.key === variant.key
        ? {
            ...l,
            quantity: request.quantity * units,
            rounds: dates.length
              ? dates.map((d) => (byDate.get(d) ?? 0) * units)
              : [request.quantity * units],
          }
        : l,
    );
    const total = lines.reduce((n, l) => n + l.quantity, 0);
    await getStore().update("selection_groups", group.id, {
      packing: { ...packing, lines, custom: true },
      quantity: total,
      ...(group.schedule
        ? {
            schedule: {
              ...group.schedule,
              items: group.schedule.items.map((it, i) => ({
                ...it,
                quantity: lines.reduce((n, l) => n + (l.rounds[i] ?? 0), 0),
              })),
            },
          }
        : {}),
      updatedByUserId: user.id,
    });
    return;
  }
  // Escolha de um item só (sem variações): a quantidade e a programação dele.
  if ((group.supplierRequestIds?.length ?? 0) > 1) return;
  await getStore().update("selection_groups", group.id, {
    quantity: request.quantity,
    ...(request.colorPlan && group.colorPlan?.rows.length === 1
      ? { colorPlan: request.colorPlan }
      : {}),
    ...(group.schedule && request.schedule
      ? {
          schedule: {
            ...group.schedule,
            items: group.schedule.items.map((it) => ({
              ...it,
              quantity: byDate.get(it.expectedAt) ?? 0,
            })),
          },
        }
      : {}),
    updatedByUserId: user.id,
  });
}
