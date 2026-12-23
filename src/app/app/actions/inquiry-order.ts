"use server";

import { z } from "zod";
import { parseNumberInput } from "@/lib/number-input";
import {
  IMPORT_TYPES,
  type InquiryOrderTerms,
} from "@/lib/inquiry-order-terms";
import { requireUser, run, str } from "./helpers";

/*
 * Pedido da consulta (docs/INQUIRY_ORDER.md): a tela de criação do pedido
 * grava o rascunho na consulta ou cria o pedido de compra e o inclui no
 * Sankhya. O serviço confere papel, tela, a situação de cada item, os dados
 * do pedido e a moeda de novo.
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Peças digitadas: inteiro positivo; vazio = a quantidade da consulta. */
function pieces(form: FormData, key: string): number | null {
  const raw = str(form, key);
  if (!raw) return null;
  const n = parseNumberInput(raw, { int: true });
  if (n === null || !Number.isInteger(n) || n <= 0 || n > 1e9)
    throw new Error("purchase_order_qty_invalid");
  return n;
}

const short = (form: FormData, key: string, max = 20) =>
  str(form, key).slice(0, max);

/** Os dados do pedido de importação, como foram digitados. */
function termsOf(form: FormData): InquiryOrderTerms {
  const count = Math.min(
    120,
    Math.max(1, Number(str(form, "t_deliveries")) || 1),
  );
  const date = (key: string) => {
    const v = str(form, key);
    return DATE.test(v) ? v : "";
  };
  return {
    buyerCode: short(form, "t_buyerCode"),
    paymentCode: short(form, "t_paymentCode"),
    currency: short(form, "t_currency", 3).toUpperCase(),
    fxRate: short(form, "t_fxRate"),
    originCurrency: short(form, "t_originCurrency", 3).toUpperCase(),
    originRate: short(form, "t_originRate"),
    brokerCode: short(form, "t_brokerCode"),
    portCode: short(form, "t_portCode"),
    incoterm: short(form, "t_incoterm", 3).toUpperCase(),
    replenishment: str(form, "t_replenishment") === "yes",
    importType: (IMPORT_TYPES as readonly string[]).includes(
      str(form, "t_importType"),
    )
      ? (str(form, "t_importType") as InquiryOrderTerms["importType"])
      : "N",
    commissionPct: short(form, "t_commissionPct", 12),
    commissionValue: short(form, "t_commissionValue", 16),
    note: short(form, "t_note", 400),
    deliveries: Array.from({ length: count }, (_, i) => ({
      etd: date(`d_etd_${i + 1}`),
      eta: date(`d_eta_${i + 1}`),
      wellmixAt: date(`d_wellmix_${i + 1}`),
    })),
  };
}

function pickedIds(form: FormData) {
  return z
    .array(ID)
    .max(60)
    .parse(
      form
        .getAll("requestIds")
        .filter((v): v is string => typeof v === "string"),
    );
}

/** "Salvar rascunho": o que está na tela fica na consulta, sem conferir. */
export async function saveInquiryOrderDraftAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "id"));
  const back = `/app/supplier-requests/${id}/order`;
  await run(back, async () => {
    const ids = pickedIds(form);
    const all = z
      .array(ID)
      .max(200)
      .parse(
        form
          .getAll("lineIds")
          .filter((v): v is string => typeof v === "string"),
      );
    const quantities: Record<string, string> = {};
    const rounds: Record<string, string[]> = {};
    for (const requestId of all) {
      const qty = short(form, `qty_${requestId}`);
      if (qty) quantities[requestId] = qty;
      const count = Math.min(
        120,
        Number(str(form, `rounds_${requestId}`)) || 0,
      );
      if (count > 0)
        rounds[requestId] = Array.from({ length: count }, (_, i) =>
          short(form, `round_${requestId}_${i + 1}`),
        );
    }
    const { saveInquiryOrderDraft } =
      await import("@/lib/services/inquiry-order");
    await saveInquiryOrderDraft(user, id, {
      terms: termsOf(form),
      picked: ids,
      quantities,
      rounds,
    });
    return `${back}?draft=saved`;
  });
}

export async function confirmInquiryOrderAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "id"));
  const back = `/app/supplier-requests/${id}/order`;
  await run(back, async () => {
    const ids = pickedIds(form);
    if (!ids.length) throw new Error("purchase_order_choose_items");
    const lines = ids.map((requestId) => {
      const count = Number(str(form, `rounds_${requestId}`)) || 0;
      const rounds =
        count > 0 && count <= 120
          ? Array.from({ length: count }, (_, i) =>
              pieces(form, `round_${requestId}_${i + 1}`),
            )
          : null;
      return { requestId, quantity: pieces(form, `qty_${requestId}`), rounds };
    });
    const { confirmInquiryOrder } =
      await import("@/lib/services/inquiry-order");
    const { order, sankhya } = await confirmInquiryOrder(
      user,
      id,
      lines,
      termsOf(form),
      // A chave "Pedido de amostras" (dono, 17/12/2026); a tela a manda
      // sempre, marcada ou não.
      {
        samples: form.get("samples") === "on",
        // Reposição com container incompleto: o aviso confirmado na tela.
        shortConfirmed: form.get("shortConfirmed") === "on",
      },
    );
    return `${back}?created=${order.id}&sankhya=${sankhya.status}`;
  });
}

/** "Enviar ao Sankhya de novo": completa o que ainda não foi (pai e entregas). */
export async function resendInquiryOrderAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "id"));
  const back = `/app/supplier-requests/${id}/order`;
  await run(back, async () => {
    const orderId = ID.parse(str(form, "orderId"));
    const { inquiryOrderView, sendOrderToSankhya } =
      await import("@/lib/services/inquiry-order");
    // Só um pedido desta consulta (a que o usuário vê).
    const view = await inquiryOrderView(user, id);
    if (!view?.orders.some((o) => o.order.id === orderId))
      throw new Error("not_found");
    const sankhya = await sendOrderToSankhya(
      user,
      orderId,
      `consulta nº ${view.anchor.number}`,
    );
    return `${back}?sent=${orderId}&sankhya=${sankhya.status}`;
  });
}
