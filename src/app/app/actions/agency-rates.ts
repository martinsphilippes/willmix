"use server";

import { z } from "zod";
import { AGENCY_RATE_CURRENCIES } from "@/lib/agency-rates";
import { assertScreen } from "@/lib/auth/screens";
import type { FormActionState } from "@/lib/form-action-state";
import { saveAgencyRates } from "@/lib/services/agency-rates";
import { field, fieldNumber, requireUser, runState, str } from "./helpers";

/*
 * Preços das agências por embalagem (docs/AGENCY_RATES.md): a agência grava a
 * tabela dela, ou a Wellmix por ela, uma Situação por vez.
 */
const PRICE = z.number().positive().max(100_000_000).nullable();
const WHOLE = z.number().int().positive().max(10_000_000).nullable();

export async function saveAgencyRatesAction(
  _prev: FormActionState,
  form: FormData,
): Promise<FormActionState> {
  const user = await requireUser();
  const agencyId = str(form, "agencyId").slice(0, 64);
  const packageStatus = str(form, "packageStatus").slice(0, 120);
  const back = `/app/registry/agency-rates?${new URLSearchParams({ agency: agencyId, status: packageStatus })}`;
  return runState(back, async () => {
    assertScreen(user, "agencyRates");
    const types = form
      .getAll("type")
      .filter((v): v is string => typeof v === "string")
      .slice(0, 1000);
    const lines = types.map((type) => {
      const slaServices = fieldNumber(form, `services.${type}`, WHOLE);
      const slaMinutes = fieldNumber(form, `minutes.${type}`, WHOLE);
      // Só um dos dois: aponta o que falta.
      if (slaServices !== null && slaMinutes === null)
        fieldNumber(form, `minutes.${type}`, z.number());
      if (slaMinutes !== null && slaServices === null)
        fieldNumber(form, `services.${type}`, z.number());
      return {
        packageType: type,
        price: fieldNumber(form, `price.${type}`, PRICE),
        slaServices,
        slaMinutes,
      };
    });
    await saveAgencyRates(user, {
      agencyId,
      packageStatus,
      currency: field(form, "currency", z.enum(AGENCY_RATE_CURRENCIES)),
      lines,
    });
    return `${back}&saved=1`;
  });
}
