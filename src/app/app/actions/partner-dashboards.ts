"use server";

import { z } from "zod";
import { SERVICE_PRICE_UNITS } from "@/lib/db";
import type { FormActionState } from "@/lib/form-action-state";
import { assertWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import { SERVICE_ROLES, isServiceRole } from "@/lib/partner-roles";
import {
  PRICE_CURRENCIES,
  retireServicePrice,
  saveServicePrice,
} from "@/lib/services/partner-service-prices";
import { refreshSupplierTitles } from "@/lib/services/supplier-titles";
import { field, fieldNumber, requireUser, run, runState, str } from "./helpers";

/*
 * Dashboards do parceiro (docs/PARTNER_DASHBOARDS.md): a tabela de preços
 * dos serviços e a leitura, agora, do financeiro de um fornecedor. Só quem
 * abre o Financeiro com a Wellmix do lado da Wellmix.
 */

const PRICES = "/app/partner-dashboards/prices";
const FINANCE = "/app/partner-dashboards/finance";
const DAY = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/);

export async function saveServicePriceStateAction(
  _prev: FormActionState,
  form: FormData,
): Promise<FormActionState> {
  const user = await requireUser();
  const role = str(form, "role");
  const back = `${PRICES}?role=${isServiceRole(role) ? role : SERVICE_ROLES[0]}`;
  return runState(back, async () => {
    assertWellmix(user);
    assertScreen(user, "partnerFinance");
    const saved = await saveServicePrice(user, str(form, "id") || null, {
      role: field(form, "role", z.enum(SERVICE_ROLES)),
      partyId: str(form, "partyId") || null,
      step: str(form, "step") || null,
      familyCode: str(form, "familyCode") || null,
      lineId: str(form, "lineId") || null,
      supplierId: str(form, "supplierId") || null,
      unit: field(form, "unit", z.enum(SERVICE_PRICE_UNITS)),
      price: fieldNumber(form, "price", z.number().positive()),
      currency: field(form, "currency", z.enum(PRICE_CURRENCIES)),
      validFrom: field(form, "validFrom", DAY) || null,
      validTo: field(form, "validTo", DAY) || null,
      note: str(form, "note").slice(0, 300) || null,
    });
    return `${back}&saved=${saved.id}`;
  });
}

export async function retireServicePriceAction(form: FormData) {
  const user = await requireUser();
  const role = str(form, "role");
  const back = `${PRICES}?role=${isServiceRole(role) ? role : SERVICE_ROLES[0]}`;
  await run(back, async () => {
    assertWellmix(user);
    assertScreen(user, "partnerFinance");
    await retireServicePrice(user, str(form, "id"));
  });
}

/** "Atualizar agora": lê no Sankhya só os títulos deste fornecedor. */
export async function refreshSupplierTitlesAction(form: FormData) {
  const user = await requireUser();
  const party = str(form, "party").slice(0, 64);
  const back = `${FINANCE}?party=${encodeURIComponent(party)}`;
  await run(back, async () => {
    assertWellmix(user);
    assertScreen(user, "partnerFinance");
    const { getStore } = await import("@/lib/db");
    const row = await getStore().get("parties", party);
    if (!row?.sankhyaCode) throw new Error("supplier_titles_no_code");
    const result = await refreshSupplierTitles(user, row.sankhyaCode);
    if (result.state === "not_configured")
      throw new Error("sankhya_not_configured");
    if (result.state === "error") throw new Error("supplier_titles_failed");
    return `${back}&refreshed=1`;
  });
}
