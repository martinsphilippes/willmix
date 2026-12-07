"use server";

import { z } from "zod";
import { getStore, OPERATION_MODES, RADAR_STATUSES } from "@/lib/db";
import { assertRole, assertWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import { customerEditHref } from "@/lib/customer-routes";
import { parseTerms, sortTerms, termsTotal } from "@/lib/supplier-terms";
import {
  applyPartyExtra,
  applyPartyMain,
  parseDaysField,
  parsePartyExtra,
  parseSupplierTermsForm,
  preparePartyMain,
} from "@/lib/services/party-record-save";
import { requireUser, run, str, withQuery } from "./helpers";

/*
 * Ficha do parceiro e do cliente em abas, com um Salvar só (dono,
 * 06/12/2026; docs/EQUIPE_ACESSOS.md, "Ficha em abas"): grava de uma vez o
 * que antes tinha um botão por quadro (cadastro e RCA, modalidade e RADAR,
 * sourcing e banco, início da produção, fatura, condição de pagamento e o
 * Grupo de produto). Lê e confere tudo antes de gravar; cada parte só grava
 * o que veio no formulário (a aba que a pessoa não pode ver não vai) e o que
 * mudou. As regras de acesso são as das ações de cada quadro, que continuam.
 */

const ID = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/);
const FAMILY_CODE = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);

const sameJson = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export async function savePartyRecordAction(form: FormData) {
  const user = await requireUser();
  const id = str(form, "id");
  const before = ID.safeParse(id).success
    ? await getStore().get("parties", id)
    : null;
  const page =
    before?.type === "customer"
      ? customerEditHref(id)
      : before
        ? `/app/parties/${id}`
        : "/app/parties";
  await run(page, async () => {
    assertWellmix(user);
    assertScreen(user, "parties");
    if (!before) throw new Error("not_found");

    // 1. Ler e conferir tudo (nada gravado se alguma parte for recusada).
    const main = await preparePartyMain(id, form);
    const extra = parsePartyExtra(form);
    const operation =
      before.type === "customer" && form.has("operationMode")
        ? z
            .object({
              operationMode: z.enum(OPERATION_MODES).nullable(),
              radar: z.enum(RADAR_STATUSES).nullable(),
              radarNotes: z.string().max(2000).nullable(),
            })
            .parse({
              operationMode: str(form, "operationMode") || null,
              radar: str(form, "radar") || null,
              radarNotes: str(form, "radarNotes") || null,
            })
        : null;
    // Prazos e condição de pagamento: só o administrador (as ações de cada
    // quadro conferem o mesmo; a tela só manda os campos para ele).
    const hasProduction = form.has("productionStartDays");
    const hasInvoice = form.has("invoiceDays");
    const hasTerms = str(form, "termsForm") === "1";
    if (hasProduction || hasInvoice || hasTerms) assertRole(user, ["admin"]);
    const productionDays = hasProduction
      ? parseDaysField(form, "productionStartDays")
      : null;
    const invoiceDays = hasInvoice ? parseDaysField(form, "invoiceDays") : null;
    const terms = hasTerms ? parseSupplierTermsForm(form) : null;
    // A soma tem de dar 100% (conferida aqui também, antes de gravar o resto).
    const nextTerms = terms?.terms.length
      ? parseTerms(sortTerms(terms.terms))
      : null;
    if (terms?.terms.length && !nextTerms)
      throw new Error(
        Math.round(termsTotal(terms.terms) * 100) !== 10_000
          ? "terms_total"
          : "terms_invalid",
      );
    const families =
      str(form, "familiesForm") === "1"
        ? z
            .array(FAMILY_CODE)
            .max(500)
            .parse(form.getAll("familyCode").map(String).filter(Boolean))
        : null;

    // 2. Gravar o que mudou.
    if (
      operation &&
      (operation.operationMode !== (before.operationMode ?? null) ||
        operation.radar !== (before.radar ?? null) ||
        operation.radarNotes !== (before.radarNotes ?? null))
    ) {
      const { setCustomerOperation } =
        await import("@/lib/services/operations");
      await setCustomerOperation(user, id, operation);
    }
    await applyPartyExtra(user, before, extra, form, { sync: false });
    if (hasProduction || hasInvoice) {
      const { getSettings } = await import("@/lib/settings");
      const settings = await getSettings();
      if (
        hasProduction &&
        productionDays !==
          (settings.productionStartDaysBySupplier?.[id] ?? null)
      ) {
        const { setSupplierProductionStartDays } =
          await import("@/lib/services/order-signature");
        await setSupplierProductionStartDays(user, id, productionDays);
      }
      if (
        hasInvoice &&
        invoiceDays !== (settings.invoiceDaysBySupplier?.[id] ?? null)
      ) {
        const { setSupplierInvoiceDays } =
          await import("@/lib/services/supplier-invoice");
        await setSupplierInvoiceDays(user, id, invoiceDays);
      }
    }
    if (terms) {
      const changed =
        !sameJson(nextTerms, parseTerms(before.paymentTerms ?? null)) ||
        (terms.note?.trim() || null) !== (before.paymentTermsNote ?? null);
      if (changed) {
        const { saveSupplierPaymentTerms } =
          await import("@/lib/services/supplier-terms");
        try {
          await saveSupplierPaymentTerms(user, id, terms);
        } catch (error) {
          // Coluna nova ainda não publicada: aviso próprio.
          if (
            error instanceof Error &&
            /unknown attribute/i.test(error.message)
          )
            throw new Error("terms_schema_outdated");
          throw error;
        }
      }
    }
    if (families) {
      const { partyFamilyCodes, setPartyFamilies } =
        await import("@/lib/services/product-families");
      const current = await partyFamilyCodes(id);
      const wanted = [...new Set(families)].sort();
      if (!sameJson(wanted, current)) await setPartyFamilies(user, id, wanted);
    }
    // Por último o cadastro (pode trocar o tipo) e o envio ao Sankhya.
    const type = await applyPartyMain(user, main);
    const dest =
      type === "customer" ? customerEditHref(id) : `/app/parties/${id}`;
    return withQuery(dest, "saved", "record");
  });
}
