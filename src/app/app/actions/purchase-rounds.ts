"use server";

import { z } from "zod";
import { requireUser, run, str, withQuery } from "./helpers";

/*
 * Programação de compra (docs/PURCHASE_SCHEDULE.md): "Gerar as rodadas do
 * dia" no pedido pai. O job diário faz o mesmo sozinho; o serviço confere
 * papel, tela e se o pedido é pai.
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

export async function spawnRoundsAction(form: FormData) {
  const user = await requireUser();
  const raw = str(form, "orderId");
  const back = ID.safeParse(raw).success ? `/app/orders/${raw}` : "/app/orders";
  await run(back, async () => {
    const orderId = ID.parse(raw);
    const { spawnRoundsNow } = await import("@/lib/services/purchase-rounds");
    const created = await spawnRoundsNow(user, orderId);
    return withQuery(back, "rounds", String(created.length));
  });
}

/**
 * Pedido criado antes de 17/12/2026: gera o pedido de amostras filho do pai
 * (dono, 17/12/2026; docs/SAMPLE_ORDER.md). O serviço confere papel, tela e
 * se o pedido ainda não tem a amostra decidida.
 */
export async function adoptSampleOrderAction(form: FormData) {
  const user = await requireUser();
  const raw = str(form, "orderId");
  const back = ID.safeParse(raw).success ? `/app/orders/${raw}` : "/app/orders";
  await run(back, async () => {
    const orderId = ID.parse(raw);
    const { adoptSampleOrder } = await import("@/lib/services/purchase-rounds");
    const { sankhya } = await adoptSampleOrder(user, orderId);
    return withQuery(back, "samples", sankhya);
  });
}

/**
 * Amostras emergenciais no Master control (dono, 17/12/2026): mais cinco
 * pedidos de amostra, ETD = hoje + `urgentSampleEtdDays`. O serviço confere
 * papel, tela, função e se o pedido tem as amostras de origem book.
 */
export async function spawnUrgentSamplesAction(form: FormData) {
  const user = await requireUser();
  const raw = str(form, "orderId");
  const back = ID.safeParse(raw).success ? `/app/orders/${raw}` : "/app/orders";
  await run(back, async () => {
    const orderId = ID.parse(raw);
    const { spawnUrgentSampleOrders } =
      await import("@/lib/services/purchase-rounds");
    const { sankhya } = await spawnUrgentSampleOrders(user, orderId);
    return withQuery(back, "urgentSamples", sankhya);
  });
}

/**
 * Pedido de amostras antigo, único: divide em cinco (dono, 17/12/2026). O
 * serviço confere papel, tela, função e se o pai tem esse pedido único.
 */
export async function splitSampleOrderAction(form: FormData) {
  const user = await requireUser();
  const raw = str(form, "orderId");
  const back = ID.safeParse(raw).success ? `/app/orders/${raw}` : "/app/orders";
  await run(back, async () => {
    const orderId = ID.parse(raw);
    const { splitLegacySampleOrder } =
      await import("@/lib/services/purchase-rounds");
    const { sankhya } = await splitLegacySampleOrder(user, orderId);
    return withQuery(back, "splitSamples", sankhya);
  });
}
