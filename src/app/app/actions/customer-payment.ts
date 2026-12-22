"use server";

import { z } from "zod";
import { ForbiddenError } from "@/lib/auth/permissions";
import {
  PAYMENT_PLAN_EVENTS,
  type PaymentPlanInstallment,
} from "@/lib/customer-payment";
import {
  CONDITION_TOGGLES,
  canManagePaymentConditions,
  chargeCustomer,
  chooseOrderPaymentPlan,
  decideOrderPaymentPlan,
  saveManualCharge,
  savePaymentConditionTerms,
  syncSankhyaCharges,
  togglePaymentCondition,
} from "@/lib/services/customer-payment";
import { uploadDocument } from "@/lib/services/documents";
import { PAYMENT_CONDITIONS_PATH } from "@/lib/nav";

import type { FormActionState } from "@/lib/form-action-state";
import {
  field,
  fieldNumber,
  oneFile,
  requireUser,
  run,
  runState,
  runStateInPlace,
  str,
} from "./helpers";

/*
 * Forma de pagamento do cliente (dono, 15/11/2026; docs/CUSTOMER_PAYMENT.md):
 * a parte do portal das condições de pagamento do Sankhya (administrador;
 * desde 03/12/2026, no lugar das formas do portal), escolha no pedido com o vendedor
 * (quem grava a venda ao cliente), alçada (quem responde), boletos do Sankhya
 * e à mão (financeiro) e a cobrança ao cliente. O serviço confere cada
 * permissão de novo.
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const OPTIONAL_ID = z.union([z.literal(""), ID]);
const DAY = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]);
const numberOf = (text: string) =>
  text === "" ? null : Number(text.replace(",", "."));

const NUNOTA = z.union([z.literal(""), z.string().regex(/^\d{1,10}$/)]);

/**
 * Cadastros → Condições de pagamento (dono, 03/12/2026;
 * docs/CUSTOMER_PAYMENT.md, seção 9): grava a parte do portal de uma
 * condição do Sankhya (parcelas, alçada, juros, observação e "Usada para
 * cliente"). O código, a descrição e a situação são do Sankhya. Com `stay`
 * (o lápis da lista, dono, 22/12/2026), a tela fica na lista; sem ele, a
 * página da condição volta para a lista com o aviso.
 */
export async function savePaymentConditionTermsStateAction(
  _prev: FormActionState,
  form: FormData,
): Promise<FormActionState> {
  const user = await requireUser();
  const id = str(form, "id").slice(0, 64);
  const back = `${PAYMENT_CONDITIONS_PATH}/${encodeURIComponent(id)}`;
  const save = async () => {
    if (!canManagePaymentConditions(user)) throw new ForbiddenError();
    ID.parse(id);
    const installments: PaymentPlanInstallment[] = [];
    for (let i = 1; i <= 12; i++) {
      if (str(form, `percent.${i}`) === "") continue;
      installments.push({
        percent: fieldNumber(form, `percent.${i}`, z.number().min(0).max(100)),
        event: field(form, `event.${i}`, z.enum(PAYMENT_PLAN_EVENTS)),
        days:
          fieldNumber(
            form,
            `days.${i}`,
            z.number().int().min(0).max(720).nullable(),
          ) ?? 0,
      });
    }
    return savePaymentConditionTerms(user, id, {
      installments,
      requiresApproval: form.get("requiresApproval") === "on",
      approverUserId: field(form, "approverUserId", OPTIONAL_ID) || null,
      monthlyInterestPercent: fieldNumber(
        form,
        "monthlyInterestPercent",
        z.number().min(0).max(20).nullable(),
      ),
      customerUse: form.get("customerUse") === "on",
      notes: field(form, "notes", z.string().max(2000)) || null,
    });
  };
  if (str(form, "stay") === "1")
    return runStateInPlace(PAYMENT_CONDITIONS_PATH, async () => {
      await save();
    });
  return runState(
    back,
    async () => `${PAYMENT_CONDITIONS_PATH}?saved=${(await save()).code}`,
  );
}

/** Lista: liga ou desliga "Ativa" ou "Venda TS" na própria célula. */
export async function togglePaymentConditionStateAction(
  _prev: FormActionState,
  form: FormData,
): Promise<FormActionState> {
  const user = await requireUser();
  return runStateInPlace(PAYMENT_CONDITIONS_PATH, async () => {
    await togglePaymentCondition(
      user,
      field(form, "id", ID),
      field(form, "column", z.enum(CONDITION_TOGGLES)),
      field(form, "on", z.enum(["1", "0"])) === "1",
    );
  });
}

const orderBack = (orderId: string) =>
  `/app/orders/${encodeURIComponent(orderId)}`;

/** Pedido: escolhe a forma de pagamento, o vendedor e o NUNOTA da venda. */
export async function chooseOrderPaymentPlanAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId").slice(0, 64);
  const back = orderBack(orderId);
  await run(`${back}#customer-payment`, async () => {
    ID.parse(orderId);
    await chooseOrderPaymentPlan(user, orderId, {
      planId: field(form, "planId", ID),
      sellerUserId: field(form, "sellerUserId", OPTIONAL_ID) || null,
      saleNunota: field(form, "saleNunota", NUNOTA) || null,
    });
    return `${back}?payment=saved#customer-payment`;
  });
}

/** Alçada: aprova ou recusa a forma escolhida. */
export async function decideOrderPaymentPlanAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId").slice(0, 64);
  const back = orderBack(orderId);
  await run(`${back}#customer-payment`, async () => {
    ID.parse(orderId);
    const decision = field(form, "decision", z.enum(["approve", "reject"]));
    const note = field(form, "note", z.string().max(500));
    await decideOrderPaymentPlan(
      user,
      orderId,
      decision === "approve",
      note || null,
    );
    return `${back}?payment=${decision}#customer-payment`;
  });
}

/** Financeiro: busca os boletos (títulos a receber) do pedido de venda no Sankhya. */
export async function syncOrderChargesAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId").slice(0, 64);
  const back = orderBack(orderId);
  await run(`${back}#customer-payment`, async () => {
    ID.parse(orderId);
    const { titles } = await syncSankhyaCharges(user, orderId);
    return `${back}?charges=${titles}#customer-payment`;
  });
}

/** Financeiro: registra o boleto de uma parcela à mão (PDF opcional). */
export async function saveManualChargeAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId").slice(0, 64);
  const back = orderBack(orderId);
  await run(`${back}#customer-payment`, async () => {
    ID.parse(orderId);
    const index = z
      .number()
      .int()
      .min(1)
      .max(12)
      .parse(Number(str(form, "index")));
    const amount = str(form, "amount");
    const file = await oneFile(form, "file");
    const doc = file
      ? await uploadDocument(user, file, {
          orderId,
          type: "attachment",
          visibility: "customer",
        })
      : null;
    await saveManualCharge(user, orderId, index, {
      dueDate: field(form, "dueDate", DAY) || null,
      amount:
        amount === ""
          ? null
          : z.number().positive().max(1e12).parse(numberOf(amount)),
      nossoNumero: field(form, "nossoNumero", z.string().max(40)) || null,
      barcode: field(form, "barcode", z.string().max(120)) || null,
      documentId: doc?.id ?? null,
      paid: form.get("paid") === "on",
    });
    return `${back}?charge=saved#customer-payment`;
  });
}

/** Vendedor ou financeiro: cobra o cliente de uma parcela com boleto. */
export async function chargeCustomerAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId").slice(0, 64);
  const back = orderBack(orderId);
  await run(`${back}#customer-payment`, async () => {
    ID.parse(orderId);
    const index = z
      .number()
      .int()
      .min(1)
      .max(12)
      .parse(Number(str(form, "index")));
    await chargeCustomer(user, orderId, index);
    return `${back}?charge=sent#customer-payment`;
  });
}
