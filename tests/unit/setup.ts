import { actorOf, partnerLogin } from "./helpers/actor";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Store isolado por arquivo de teste (modo memória em diretório temporário). */
export function withTempStore() {
  process.env.DATA_MODE = "memory";
  process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "wellmix-test-"));
  (globalThis as { __wellmixStore?: unknown }).__wellmixStore = undefined;
}

/** Itens do documento do pedido que o "preencher a etapa" dos testes pula. */
export const ORDER_DOCUMENT_KEYS: readonly string[] = [
  "order_sign_send",
  "order_signed_wellmix",
  "order_signed_supplier",
];

/**
 * Ordem nova (docs/ORDER_SIGNATURE.md): a assinatura vem depois da arte e do
 * selo. Com a etapa "Arte e embalagem" aberta e a arte já enviada, a
 * certificadora (OCP) do pedido envia o selo (só ela envia; dono,
 * 14/11/2026; sem ela vinculada, a Wellmix vincula a da demonstração), a
 * Wellmix envia a arte com o selo (no lugar da agência) e aperta "Enviar para
 * assinatura".
 */
export async function sendForSignature(
  admin: import("@/lib/db").User,
  orderId: string,
) {
  const { getStore } = await import("@/lib/db");
  const { uploadDocument } = await import("@/lib/services/documents");
  const flow = await import("@/lib/services/import-flow");
  const s = await import("@/lib/services/order-signature");
  const store = getStore();
  let order = (await store.get("orders", orderId))!;
  if (!order.ocpId) {
    const [party] = await store.list("parties", {
      filter: { type: "ocp", active: true },
    });
    order = await store.update("orders", orderId, { ocpId: party.id });
  }
  const [ocp] = await store.list("users", {
    filter: { role: "ocp", partyId: order.ocpId!, active: true },
  });
  // Quem faz a arte: a agência do pedido; sem ela, a Wellmix.
  const maker = order.agencyId ? await partnerLogin(order, "agency") : admin;
  for (const key of ["cert_seal", "cert_seal_art"] as const) {
    const steps = await store.list("import_steps", { filter: { orderId } });
    const have = steps.find((step) => step.key === key);
    if (have?.status === "submitted" || have?.status === "validated") continue;
    const who = key === "cert_seal" ? ocp : maker;
    const doc = await uploadDocument(
      who,
      new File(["%PDF-1.4 selo"], `${key}.pdf`, { type: "application/pdf" }),
      { orderId, type: "import_step", visibility: "internal" },
    );
    await flow.submitStep(who, orderId, key, { documentId: doc.id });
  }
  await validateSealArt(admin, orderId);
  await s.sendOrderForSignature(maker, orderId);
}

/**
 * Fase 5d (docs/MILESTONES.md): o Contrato espera o marco Certificação, e o
 * passo "selo aplicado na arte" enviado pela Wellmix só conclui com a conferência.
 * Sem quem valide além de quem enviou, o administrador da demonstração.
 */
export async function validateSealArt(
  admin: import("@/lib/db").User,
  orderId: string,
) {
  const { getStore } = await import("@/lib/db");
  const flow = await import("@/lib/services/import-flow");
  const [step] = await getStore().list("import_steps", {
    filter: { orderId, key: "cert_seal_art" },
  });
  if (step?.status !== "submitted") return;
  const others = (
    await getStore().list("users", { filter: { role: "admin" } })
  ).filter((u) => u.id !== step.submittedByUserId && u.active);
  await flow.validateStep(
    others[0] ?? admin,
    orderId,
    "cert_seal_art",
    "validated",
    null,
  );
  // Fora de uma requisição, a sincronização dos marcos pedida pelo passo
  // fica na fila: roda aqui (as Pendências leem os marcos gravados).
  const { flushMilestoneSync } =
    await import("@/lib/services/order-milestones");
  await flushMilestoneSync();
}

/**
 * Leva um pedido recém-criado até o ponto da assinatura (ordem nova): a
 * Wellmix conclui o que vem antes (Pedido criado, Preparação), envia a arte,
 * o selo e a arte com o selo e aperta "Enviar para assinatura". Depois disso
 * a Wellmix já pode assinar.
 */
export async function reachSignature(
  admin: import("@/lib/db").User,
  orderId: string,
  /**
   * "packaging": para na etapa "Arte e embalagem" aberta, sem a arte; "art":
   * com a arte enviada, antes da validação pela Wellmix (ela vem antes do
   * contrato).
   */
  stopAt: "signature" | "packaging" | "art" = "signature",
) {
  const { getStore } = await import("@/lib/db");
  const { loadOrderProgress, submitRequirement } =
    await import("@/lib/workflow/engine");
  const { uploadDocument } = await import("@/lib/services/documents");
  const fileFor = async (requirementId: string) =>
    (
      await uploadDocument(
        admin,
        new File(["%PDF-1.4 teste"], "arquivo.pdf", {
          type: "application/pdf",
        }),
        { orderId, requirementId, type: "other", visibility: "internal" },
      )
    ).id;
  const { itemGroupKey } = await import("@/lib/order-groups");
  for (let guard = 0; guard < 40; guard++) {
    const progress = (await loadOrderProgress(orderId))!;
    // Fase 5g: sem etapas; a situação derivada dos marcos (`orders.status`)
    // diz em que grupo de itens o pedido está.
    const stage = { key: progress.order.status };
    if (!["ORDER_CREATED", "PREPARATION", "PACKAGING"].includes(stage.key))
      throw new Error("order_has_no_open_stage");
    const pending = progress.requirements.filter(
      (r) =>
        itemGroupKey(r, progress.order) === stage.key &&
        r.status !== "done" &&
        r.required,
    );
    if (stage.key === "PACKAGING") {
      if (stopAt === "packaging") return;
      // Um processo só (dono, 05/12/2026): a arte de cada produto e, no
      // pedido sem produtos, a do pedido inteiro.
      const arts = pending.filter(
        (r) => r.key === "art" || r.key.startsWith("art__"),
      );
      for (const art of arts)
        await submitRequirement(await actorOf(admin, art.id), art.id, {
          documentId: await fileFor(art.id),
        });
      if (stopAt === "art") return;
      // Sem a validação da arte pela Wellmix (dono, 17/12/2026).
      await sendForSignature(admin, orderId);
      return;
    }
    if (!pending.length) throw new Error(`stage_${stage.key}_stuck`);
    for (const r of pending) {
      const fresh = await getStore().get("orders", orderId);
      if (fresh?.status !== stage.key) break;
      if (r.type === "file" || r.type === "photo")
        await submitRequirement(await actorOf(admin, r.id), r.id, {
          documentId: await fileFor(r.id),
        });
      else
        await submitRequirement(await actorOf(admin, r.id), r.id, {
          value:
            r.type === "number" ? "1" : r.type === "date" ? "2026-10-01" : "ok",
        });
    }
  }
  throw new Error("order_did_not_reach_packaging");
}

/**
 * Documento do pedido do começo ao fim, na ordem nova: selo, envio para
 * assinatura, a Wellmix assina e o fornecedor do pedido assina em seguida.
 */
export async function completeOrderDocument(
  admin: import("@/lib/db").User,
  orderId: string,
) {
  const { getStore } = await import("@/lib/db");
  await sendForSignature(admin, orderId);
  await signOrderAs(admin, orderId);
  const order = (await getStore().get("orders", orderId))!;
  const supplier = (await getStore().list("users")).find(
    (u) => u.role === "supplier" && u.partyId === order.supplierId,
  );
  if (!supplier) throw new Error("order_supplier_user_missing");
  await signOrderAs(supplier, orderId);
}

/**
 * Assina o documento do pedido como a página faz (docs/ORDER_SIGNATURE.md):
 * a Wellmix primeiro e o fornecedor em seguida, depois do "Enviar para
 * assinatura" (etapa "Arte e embalagem").
 */
export async function signOrderAs(
  user: import("@/lib/db").User,
  orderId: string,
) {
  const s = await import("@/lib/services/order-signature");
  const view = await s.getOrderSignatureView(user, orderId);
  if (!view) throw new Error("order_document_not_visible");
  return s.signOrderDocument(user, orderId, {
    name: user.name,
    agree: true,
    hash: view.hash,
  });
}

/**
 * Um item do fornecedor no checklist da Preparação do pedido clássico (como
 * o checklist da família). Até 21/12/2026 era a "Ficha de compra", que saiu
 * (D7b de docs/LIMPEZA_GO_LIVE.md); os testes da vez do parceiro usam este.
 */
export async function addSupplierChecklistItem(orderId: string) {
  const { getStore } = await import("@/lib/db");
  const { requirementFlowFields } = await import("@/lib/milestones");
  const { flushMilestoneSync } =
    await import("@/lib/services/order-milestones");
  const key = "supplier_checklist";
  const row = await getStore().create("requirements", {
    orderId,
    stageId: null,
    key,
    label: "Item do fornecedor (checklist da família)",
    type: "text",
    required: true,
    role: "supplier",
    status: "pending",
    value: null,
    documentId: null,
    submittedByUserId: null,
    submittedAt: null,
    note: null,
    ...requirementFlowFields("PREPARATION", key),
  });
  await flushMilestoneSync();
  return row;
}

/**
 * Bolsão das agências (dono, 18/12/2026; docs/AGENCY_POOL.md): o pedido
 * nasce sem agência (antes, a única agência ativa era designada sozinha).
 * Nos testes que precisam da agência no pedido, ela assume o pedido como se
 * tivesse iniciado o trabalho no bolsão. Devolve o pedido atualizado.
 */
export async function agencyTakesOrder(orderId: string, agencyId = "agencia") {
  const { getStore } = await import("@/lib/db");
  const { setOrderAgency } = await import("@/lib/services/agency-lock");
  const order = (await getStore().get("orders", orderId))!;
  return setOrderAgency(order, agencyId);
}

/**
 * Designer da Wellmix no bolsão (dono, 21/12/2026, D6b): o designer trava o
 * pedido como uma agência e o pedido ganha o designer (`designerUserId`).
 * Nos testes que não passam pelo "Iniciar trabalho" (a arte ainda não está
 * pronta), o designer entra direto, como a agência em `agencyTakesOrder`.
 */
export async function designerTakesOrder(orderId: string, userId: string) {
  const { getStore } = await import("@/lib/db");
  const { setOrderDesigner } = await import("@/lib/services/agency-lock");
  const order = (await getStore().get("orders", orderId))!;
  return setOrderDesigner(order, userId);
}

/**
 * Solicitação de Container (dono, 21/12/2026; docs/FREIGHT_BOOKING.md): o
 * booking do pedido de compra só sai com o pedido numa solicitação enviada
 * pela Wellmix. Nos testes que fazem o booking direto, a solicitação enviada
 * entra pronta.
 */
export async function releaseForBooking(
  orderId: string,
  logisticsId: string | null = null,
) {
  const { getStore } = await import("@/lib/db");
  const store = getStore();
  return store.create("freight_bookings", {
    number: await store.nextNumber("freight_booking_number"),
    mode: "sea",
    status: "sent",
    supplierId: null,
    originPort: null,
    logisticsId,
    containerCode: null,
    containers: 1,
    totalCbm: null,
    orderIds: [orderId],
    lines: [],
    shares: null,
    notes: null,
    createdByUserId: null,
    sentAt: new Date().toISOString(),
    sentByUserId: null,
    cancelledAt: null,
    cancelledByUserId: null,
    // O draft de BL do agente (dono, 28/12/2026): o passo o exige.
    blDocumentId: "bl",
  });
}
