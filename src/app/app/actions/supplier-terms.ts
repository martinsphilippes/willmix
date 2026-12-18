"use server";

import { z } from "zod";
import { assertRole } from "@/lib/auth/permissions";
import {
  applySupplierTermsToOrder,
  saveSupplierPaymentTerms,
} from "@/lib/services/supplier-terms";
import { parseSupplierTermsForm } from "@/lib/services/party-record-save";
import { flowReturnTo, num, requireUser, run, str, withQuery } from "./helpers";

/*
 * Condição de pagamento ao fornecedor (só o administrador): parcelas no
 * cadastro do fornecedor e "usar a condição atual" num pedido. O servidor
 * confere tudo (soma 100%, marcos conhecidos, dias de 0 a 720).
 */

/** Parcelas do formulário: termPercent/termBase/termDays repetidos, uma por linha. */
export async function saveSupplierTermsAction(form: FormData) {
  const user = await requireUser();
  const id = str(form, "id");
  await run(`/app/parties/${id}#payment-terms`, async () => {
    assertRole(user, ["admin"]);
    // A mesma leitura do Salvar único da ficha (dono, 06/12/2026).
    const { terms, note } = parseSupplierTermsForm(form);
    try {
      await saveSupplierPaymentTerms(user, id, { terms, note });
    } catch (error) {
      // Coluna nova ainda não publicada: o aviso vai para o card da condição.
      if (error instanceof Error && /unknown attribute/i.test(error.message))
        throw new Error("terms_schema_outdated");
      throw error;
    }
    return `/app/parties/${id}?saved=terms#payment-terms`;
  });
}

/** No pedido: troca a condição copiada pela atual do cadastro do fornecedor. */
/** Prazo de início da produção do fornecedor (só o administrador). */
export async function saveSupplierProductionStartAction(form: FormData) {
  const user = await requireUser();
  const id = str(form, "id");
  await run(`/app/parties/${id}#production-start`, async () => {
    assertRole(user, ["admin"]);
    const partyId = z
      .string()
      .regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/)
      .parse(id);
    const raw = str(form, "productionStartDays");
    const days =
      raw === "" ? null : z.coerce.number().int().min(0).max(365).parse(raw);
    const { setSupplierProductionStartDays } =
      await import("@/lib/services/order-signature");
    await setSupplierProductionStartDays(user, partyId, days);
    return `/app/parties/${partyId}?saved=production#production-start`;
  });
}

/** Fatura ativa: dias depois dos documentos conferidos, por fornecedor (só o administrador). */
export async function saveSupplierInvoiceDaysAction(form: FormData) {
  const user = await requireUser();
  const id = str(form, "id");
  await run(`/app/parties/${id}#invoice-days`, async () => {
    assertRole(user, ["admin"]);
    const partyId = z
      .string()
      .regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/)
      .parse(id);
    const raw = str(form, "invoiceDays");
    const days =
      raw === "" ? null : z.coerce.number().int().min(0).max(365).parse(raw);
    const { setSupplierInvoiceDays } =
      await import("@/lib/services/supplier-invoice");
    await setSupplierInvoiceDays(user, partyId, days);
    return `/app/parties/${partyId}?saved=invoice#invoice-days`;
  });
}

export async function applySupplierTermsAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  // Da tela do passo Financeiro (dono, 18/12/2026), volta para ela.
  const flow = flowReturnTo(form);
  // Erro volta para o topo do pedido, onde o aviso aparece.
  await run(flow ?? `/app/orders/${orderId}`, async () => {
    assertRole(user, ["admin"]);
    await applySupplierTermsToOrder(user, orderId);
    return flow
      ? withQuery(flow, "terms", "applied")
      : `/app/orders/${orderId}?terms=applied#supplier-payment`;
  });
}

/**
 * "Marcar como pago" no pagamento pedido ao banco/financeiro: vira pago (com
 * câmbio e comprovante opcionais), sem criar outro pagamento.
 */
export async function markSupplierPaymentPaidAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const paymentId = str(form, "paymentId");
  const flow = flowReturnTo(form);
  await run(flow ?? `/app/orders/${orderId}`, async () => {
    assertRole(user, ["admin"]);
    const fxRate = z.number().positive().nullable().parse(num(form, "fxRate"));
    const proof = form.get("proof");
    const { markSupplierPaymentPaid } =
      await import("@/lib/services/supplier-payment");
    await markSupplierPaymentPaid(user, orderId, paymentId, {
      fxRate,
      proof: proof instanceof File ? proof : null,
    });
    return flow
      ? withQuery(flow, "paid", "marked")
      : `/app/orders/${orderId}?paid=marked#supplier-payment`;
  });
}

/**
 * Informa (ou corrige) o câmbio de um pagamento ao fornecedor já feito: o
 * custo desse pagamento deixa de ser estimado no financeiro. Vindo da tela
 * Financeiro (`back=finance`, botão "Informar câmbio" na linha do pedido),
 * volta para a mesma linha de lá; senão, para os pagamentos do pedido.
 */
export async function setSupplierPaymentFxAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const paymentId = str(form, "paymentId");
  // Só dois destinos fixos (nunca um endereço vindo do formulário).
  const fromFinance = str(form, "back") === "finance";
  const row = encodeURIComponent(orderId);
  const back = fromFinance
    ? `/app/finance?row=${row}#fx-${row}`
    : `/app/orders/${orderId}`;
  await run(back, async () => {
    assertRole(user, ["admin"]);
    // Câmbio vazio, zero ou negativo: mensagem própria (não a genérica).
    const parsed = z.number().positive().safeParse(num(form, "fxRate"));
    if (!parsed.success) throw new Error("invalid_fx");
    const fxRate = parsed.data;
    const { setSupplierPaymentFx } =
      await import("@/lib/services/supplier-payment");
    await setSupplierPaymentFx(user, orderId, paymentId, fxRate);
    return fromFinance
      ? `/app/finance?row=${row}&fx=saved#fx-${row}`
      : `/app/orders/${orderId}?fx=saved#payments`;
  });
}
