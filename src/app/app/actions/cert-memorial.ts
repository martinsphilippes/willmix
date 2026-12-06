"use server";

import { z } from "zod";
import { CERT_COLUMNS, ANSWER_COLUMNS } from "@/lib/cert-memorial";
import { flowReturnTo, requireUser, run, str, withQuery } from "./helpers";

/*
 * Memorial de certificação por produto (dono, 06/12/2026;
 * docs/CERTIFICATION.md, "Memorial de certificação por produto").
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const VALUE = z.string().max(300);

function back(form: FormData) {
  const flow = flowReturnTo(form);
  if (flow) return flow;
  const orderId = ID.safeParse(str(form, "orderId"));
  return orderId.success
    ? `/app/flow/order/certification/${orderId.data}`
    : "/app/flow/order/certification";
}

const anchored = (to: string, key: string, value: string) =>
  `${withQuery(to.split("#")[0], key, value)}#cert-memorial`;

function valuesOf(form: FormData, ids: readonly string[]) {
  const out: Record<string, string> = {};
  for (const id of ids) {
    const raw = form.get(`m_${id}`);
    if (typeof raw === "string") out[id] = VALUE.parse(raw);
  }
  return out;
}

/** A Wellmix grava o memorial do produto e, com "Enviar", manda à certificadora. */
export async function saveCertMemorialAction(form: FormData) {
  const user = await requireUser();
  const to = back(form);
  await run(`${to.split("#")[0]}#cert-memorial`, async () => {
    const orderId = ID.parse(str(form, "orderId"));
    const itemId = ID.parse(str(form, "itemId"));
    const send = str(form, "intent") === "send";
    const { saveCertMemorial } = await import("@/lib/services/cert-memorial");
    const { sent } = await saveCertMemorial(
      user,
      orderId,
      itemId,
      valuesOf(
        form,
        ANSWER_COLUMNS.map((c) => c.id),
      ),
      send,
    );
    return anchored(to, "certMemorial", sent ? "sent" : "saved");
  });
}

/** A certificadora devolve o registro, o número, o link, a validade e o lote. */
export async function saveCertMemorialResultAction(form: FormData) {
  const user = await requireUser();
  const to = back(form);
  await run(`${to.split("#")[0]}#cert-memorial`, async () => {
    const orderId = ID.parse(str(form, "orderId"));
    const itemId = ID.parse(str(form, "itemId"));
    const { saveCertMemorialResult } =
      await import("@/lib/services/cert-memorial");
    await saveCertMemorialResult(
      user,
      orderId,
      itemId,
      valuesOf(
        form,
        CERT_COLUMNS.map((c) => c.id),
      ),
    );
    return anchored(to, "certMemorial", "certSaved");
  });
}
