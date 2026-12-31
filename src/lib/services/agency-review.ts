import "server-only";

import { can } from "@/lib/auth/function-access";
import { ForbiddenError, isWellmix } from "@/lib/auth/permissions";
import { isProfileView, ownsParty } from "@/lib/auth/profile-view";
import { WELLMIX_AGENCY_ID } from "@/lib/agency-lock";
import { masterOf } from "@/lib/company-team";
import { orderInStepHref, findStep } from "@/lib/flow";
import { laneKey, LANE_KEYS } from "@/lib/purchase-lanes";
import { isOrderOpen } from "@/lib/order-status";
import {
  getStore,
  type AgencyReview,
  type Order,
  type Requirement,
  type User,
} from "@/lib/db";
import { rejectNoteOk } from "@/lib/workflow/reject-note";
import type { TaskText } from "@/lib/task-text";
import { audit } from "./audit";
import { notify, type NotifyTarget } from "./notifications";

/*
 * Validação pelo time da agência (dono, 30/12/2026; docs/AGENCY_POOL.md, "O
 * time da agência valida"): a Wellmix não aprova mais a arte nem a foto da
 * agência. Quem valida é o login master dela ou quem ele autorizar
 * (`users.artValidator`). O que um validador envia vale na hora; o que outro
 * login envia espera aqui, e o passo do pedido só anda com a validação.
 *
 * O prazo da agência não para: a validação é parte do trabalho dela.
 */

export class AgencyReviewError extends Error {
  constructor(code: string) {
    super(code);
    this.name = "AgencyReviewError";
  }
}

async function listReviews(
  filter: Record<string, unknown>,
): Promise<AgencyReview[]> {
  try {
    return await getStore().list("agency_reviews", {
      filter: filter as never,
    });
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return [];
    throw error;
  }
}

/* ------------------------------------------------------------------------ */
/* Quem valida                                                                */
/* ------------------------------------------------------------------------ */

/** O master (se ativo) e os logins ativos que ele autorizou. */
const validatorsIn = (team: readonly User[]) => {
  const master = masterOf(team);
  return team.filter(
    (u) => u.active && (u.id === master?.id || u.artValidator),
  );
};

export async function agencyValidators(agencyId: string): Promise<User[]> {
  return validatorsIn(
    await getStore().list("users", {
      filter: { partyId: agencyId, role: "agency" },
    }),
  );
}

/** O que este login envia pela agência já vale, sem esperar ninguém? */
export async function isArtValidator(user: User): Promise<boolean> {
  if (user.role !== "agency" || !user.partyId || isProfileView(user))
    return false;
  return (await agencyValidators(user.partyId)).some((u) => u.id === user.id);
}

type Work = { agencyId: string | null; workerUserId: string | null };

export interface ReviewDecider {
  /** Pode decidir (o administrador sempre pode). */
  can: (work: Work) => boolean;
  /** É a vez dele: entra nas Pendências. */
  turn: (work: Work) => boolean;
}

/**
 * Quem decide: na agência, o validador dela. O trabalho do Designer da
 * Wellmix, e o da agência sem validador ativo, quem tem "Validar a arte",
 * nunca quem fez.
 */
export async function reviewDecider(user: User): Promise<ReviewDecider> {
  if (user.role === "agency") {
    const validator = await isArtValidator(user);
    const mine = (w: Work) =>
      validator && !!w.agencyId && ownsParty(user, w.agencyId);
    return { can: mine, turn: mine };
  }
  if (!isWellmix(user) || !can(user, "art.validate"))
    return { can: () => false, turn: () => false };
  const team = await getStore().list("users", { filter: { role: "agency" } });
  const turn = (w: Work) =>
    w.workerUserId !== user.id &&
    (!w.agencyId ||
      w.agencyId === WELLMIX_AGENCY_ID ||
      !validatorsIn(team.filter((u) => u.partyId === w.agencyId)).length);
  return {
    turn,
    can: (w) =>
      turn(w) || (user.role === "admin" && w.workerUserId !== user.id),
  };
}

/** A quem avisar: os validadores da agência; sem nenhum, a Wellmix. */
export async function reviewersOf(
  agencyId: string | null,
  exceptUserId: string,
): Promise<NotifyTarget> {
  const team =
    agencyId && agencyId !== WELLMIX_AGENCY_ID
      ? await agencyValidators(agencyId)
      : [];
  if (team.length)
    return {
      userIds: team.map((u) => u.id).filter((id) => id !== exceptUserId),
    };
  const { wellmixHolders } = await import("./commercial-photo-request");
  return {
    userIds: (await wellmixHolders("art.validate"))
      .map((u) => u.id)
      .filter((id) => id !== exceptUserId),
  };
}

/* ------------------------------------------------------------------------ */
/* O envio que espera a validação                                             */
/* ------------------------------------------------------------------------ */

const linkOf = (
  review: Pick<AgencyReview, "kind" | "orderId" | "orderItemId">,
) =>
  orderInStepHref(
    findStep("order", review.kind === "seal" ? "certification" : "art")!,
    review.orderId,
    review.orderItemId ?? undefined,
  );

/** O produto do envio; o do pedido inteiro (a arte com o selo), todos eles. */
const productOf = (
  review: Pick<AgencyReview, "orderItemId">,
  items: readonly { id: string; name: string }[],
) =>
  items
    .filter((i) => !review.orderItemId || i.id === review.orderItemId)
    .map((i) => i.name)
    .join(", ")
    .slice(0, 200) || "—";

const orderItemName = async (
  review: Pick<AgencyReview, "orderId" | "orderItemId">,
) =>
  productOf(
    review,
    await getStore().list("order_items", {
      filter: { orderId: review.orderId },
    }),
  );

interface Submission {
  kind: AgencyReview["kind"];
  orderItemId: string | null;
  requirementId: string | null;
  documentId: string;
  note?: string | null;
}

/** O envio novo toma o lugar do anterior do mesmo item. */
async function replaceEarlier(orderId: string, s: Submission) {
  for (const old of await listReviews({
    orderId,
    kind: s.kind,
    status: s.kind === "photo" ? ["returned"] : ["waiting", "returned"],
  }))
    if (
      old.orderItemId === s.orderItemId &&
      old.requirementId === s.requirementId
    )
      await getStore().update("agency_reviews", old.id, {
        status: "superseded",
      });
}

/**
 * O envio da agência espera a validação do time dela? Devolve `true` e guarda
 * o envio quando quem enviou não valida; o arquivo fica interno até lá.
 */
export async function holdForReview(
  user: User,
  order: Order,
  submission: Submission,
): Promise<boolean> {
  if (user.role !== "agency" || !user.partyId) {
    // A Wellmix enviou a arte com o selo no lugar dela: vale o envio novo.
    if (submission.kind === "seal") await replaceEarlier(order.id, submission);
    return false;
  }
  await replaceEarlier(order.id, submission);
  if (await isArtValidator(user)) return false;
  const store = getStore();
  const doc = await store.get("documents", submission.documentId);
  if (!doc) throw new AgencyReviewError("not_found");
  await store.update("documents", doc.id, { visibility: "internal" });
  const review = await store.create("agency_reviews", {
    agencyId: user.partyId,
    orderId: order.id,
    orderItemId: submission.orderItemId,
    requirementId: submission.requirementId,
    documentId: doc.id,
    visibility: doc.visibility,
    kind: submission.kind,
    note: submission.note ?? null,
    submittedByUserId: user.id,
    status: "waiting",
    decidedByUserId: null,
    decidedAt: null,
    decisionNote: null,
  });
  const product = await orderItemName(review);
  await audit(
    user,
    "agency_review.submit",
    "order",
    order.id,
    `Enviado para o time da agência validar (${review.kind === "photo" ? "foto comercial" : review.kind === "seal" ? "arte com o selo" : "arte"}): ${product}`,
  );
  await notify(await reviewersOf(user.partyId, user.id), {
    kind: "action",
    link: linkOf(review),
    text: (t) => ({
      subject: t(`agencyReview.notify.${review.kind}.subject`, {
        n: order.number,
      }),
      body: t("agencyReview.notify.body", { name: user.name, product }),
    }),
  }).catch((error) => console.error("[agency-review] aviso", error));
  return true;
}

export const waitingReviews = (orderIds: string[]) =>
  orderIds.length
    ? listReviews({ orderId: orderIds, status: "waiting" })
    : Promise.resolve([] as AgencyReview[]);

/** Os pedidos com a arte com o selo à espera do time da agência. */
export async function sealsInReview(orderIds: string[]): Promise<Set<string>> {
  return new Set(
    (await waitingReviews(orderIds))
      .filter((r) => r.kind === "seal")
      .map((r) => r.orderId),
  );
}

/** Em que pé está o último envio da arte com o selo no time da agência. */
export async function sealReviewState(
  order: Pick<Order, "id" | "agencyId">,
): Promise<"waiting" | "returned" | null> {
  const open = (
    await listReviews({
      orderId: order.id,
      kind: "seal",
      status: ["waiting", "returned"],
    })
  ).filter((r) => r.agencyId === order.agencyId);
  if (open.some((r) => r.status === "waiting")) return "waiting";
  return open.length ? "returned" : null;
}

/**
 * A agência perdeu o pedido, ou o selo foi trocado (`kind`): o que esperava
 * a validação deixa de valer.
 */
export async function supersedeReviews(
  orderId: string,
  kind?: AgencyReview["kind"],
) {
  for (const r of (await waitingReviews([orderId])).filter(
    (r) => !kind || r.kind === kind,
  ))
    await getStore().update("agency_reviews", r.id, { status: "superseded" });
}

/** O arquivo que espera a validação abre para a agência que o enviou. */
export async function agencySeesReviewFile(
  user: User,
  documentId: string,
): Promise<boolean> {
  if (user.role !== "agency" || !user.partyId) return false;
  const rows = await listReviews({ documentId });
  return rows.some(
    (r) => r.status !== "superseded" && ownsParty(user, r.agencyId),
  );
}

/* ------------------------------------------------------------------------ */
/* Validar ou devolver                                                        */
/* ------------------------------------------------------------------------ */

const workOf = (r: AgencyReview): Work => ({
  agencyId: r.agencyId,
  workerUserId: r.submittedByUserId,
});

export async function decideAgencyReview(
  user: User,
  id: string,
  decision: "approve" | "return",
  note = "",
) {
  const store = getStore();
  const review = await store.get("agency_reviews", id);
  if (!review) throw new AgencyReviewError("not_found");
  if (!(await reviewDecider(user)).can(workOf(review)))
    throw new ForbiddenError();
  if (review.status !== "waiting")
    throw new AgencyReviewError("review_not_waiting");
  const order = await store.get("orders", review.orderId);
  if (!order || order.agencyId !== review.agencyId) {
    await store.update("agency_reviews", id, { status: "superseded" });
    throw new AgencyReviewError("review_not_waiting");
  }
  const reason = note.trim();
  if (decision === "return" && !rejectNoteOk(reason))
    throw new AgencyReviewError("review_note_short");
  // O envio segue em nome de quem fez; a validação fica na Auditoria.
  const maker = await store.get("users", review.submittedByUserId);
  if (!maker) throw new AgencyReviewError("not_found");
  if (decision === "approve") {
    await store.update("documents", review.documentId, {
      visibility: review.visibility,
    });
    try {
      if (review.kind === "photo") {
        const { addCommercialPhotos } = await import("./commercial-photo");
        await addCommercialPhotos(
          maker,
          order.id,
          review.orderItemId!,
          [review.documentId],
          user,
        );
      } else if (review.kind === "seal") {
        const { submitStep } = await import("./import-flow");
        await submitStep(maker, order.id, "cert_seal_art", {
          documentId: review.documentId,
          agencyApprover: user,
        });
      } else {
        const { submitRequirement } = await import("@/lib/workflow/engine");
        await submitRequirement(maker, review.requirementId!, {
          documentId: review.documentId,
          note: review.note,
          agencyApproved: true,
        });
      }
    } catch (error) {
      await store.update("documents", review.documentId, {
        visibility: "internal",
      });
      throw error;
    }
  }
  await store.update("agency_reviews", id, {
    status: decision === "approve" ? "approved" : "returned",
    decidedByUserId: user.id,
    decidedAt: new Date().toISOString(),
    decisionNote: decision === "return" ? reason : null,
  });
  const product = await orderItemName(review);
  await audit(
    user,
    `agency_review.${decision}`,
    "order",
    order.id,
    (decision === "approve"
      ? `Validado pelo time da agência: ${product}`
      : `Devolvido pelo time da agência: ${product} · ${reason}`
    ).slice(0, 1000),
  );
  if (maker.id !== user.id)
    await notify(
      { userIds: [maker.id] },
      {
        kind: decision === "approve" ? "done" : "action",
        link: linkOf(review),
        text: (t) => ({
          subject: t(`agencyReview.notify.${decision}.subject`, {
            n: order.number,
          }),
          body: t(`agencyReview.notify.${decision}.body`, {
            product,
            note: reason,
          }),
        }),
      },
    ).catch((error) => console.error("[agency-review] aviso", error));
}

/* ------------------------------------------------------------------------ */
/* Leituras                                                                   */
/* ------------------------------------------------------------------------ */

export interface ReviewRow {
  review: AgencyReview;
  product: string;
  submittedBy: string;
  file: { name: string; image: boolean };
  decides: boolean;
}

/** O que espera a validação e o que voltou para corrigir, no pedido. */
export async function reviewsOfOrder(
  user: User,
  order: Order,
  itemId: string | null,
  /** A tela: a Certificação mostra a arte com o selo; o Artwork, o resto. */
  step: "art" | "certification" = "art",
): Promise<ReviewRow[]> {
  if (!isWellmix(user) && user.role !== "agency") return [];
  const rows = (
    await listReviews({ orderId: order.id, status: ["waiting", "returned"] })
  ).filter(
    (r) =>
      r.agencyId === order.agencyId &&
      (r.kind === "seal") === (step === "certification") &&
      (isWellmix(user) || ownsParty(user, r.agencyId)) &&
      (!itemId || !r.orderItemId || r.orderItemId === itemId),
  );
  if (!rows.length) return [];
  const store = getStore();
  const [decider, users, docs, items] = await Promise.all([
    reviewDecider(user),
    store.list("users", {
      filter: { id: [...new Set(rows.map((r) => r.submittedByUserId))] },
    }),
    store.list("documents", { filter: { id: rows.map((r) => r.documentId) } }),
    store.list("order_items", { filter: { orderId: order.id } }),
  ]);
  return rows
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((review) => {
      const doc = docs.find((d) => d.id === review.documentId);
      return {
        review,
        product: productOf(review, items),
        submittedBy:
          users.find((u) => u.id === review.submittedByUserId)?.name ?? "—",
        file: {
          name: doc?.name ?? "—",
          image: !!doc?.mime?.startsWith("image/"),
        },
        decides: review.status === "waiting" && decider.can(workOf(review)),
      };
    });
}

/**
 * Os pedidos com arte ou foto que é a vez deste login validar (o bolsão leva
 * ao Artwork; a arte com o selo é validada na Certificação).
 */
export async function ordersToReview(user: User): Promise<Set<string>> {
  return new Set(
    (await toReview(user)).flatMap(({ review, order }) =>
      review.kind === "seal" ? [] : [order.id],
    ),
  );
}

async function toReview(user: User) {
  if (!isWellmix(user) && user.role !== "agency") return [];
  const rows = await listReviews({ status: "waiting" });
  if (!rows.length) return [];
  const { turn } = await reviewDecider(user);
  const mine = rows.filter((r) => turn(workOf(r)));
  if (!mine.length) return [];
  const orders = await getStore().list("orders", {
    filter: { id: [...new Set(mine.map((r) => r.orderId))] },
  });
  return mine.flatMap((review) => {
    const order = orders.find((o) => o.id === review.orderId);
    return order &&
      order.agencyId === review.agencyId &&
      isOrderOpen(order.status)
      ? [{ review, order }]
      : [];
  });
}

/** Pendências de quem valida, uma por envio. */
export async function agencyReviewTaskDrafts(user: User) {
  const rows = await toReview(user);
  if (!rows.length) return [];
  const { translator } = await import("@/i18n");
  const pt = translator("pt");
  return Promise.all(
    rows.map(async ({ review, order }) => {
      const title = `agencyReview.task.${review.kind}` as const;
      const detail = "agencyReview.task.detail" as const;
      const values = {
        n: String(order.number),
        product: await orderItemName(review),
      };
      const text: TaskText = { title, detail, values };
      return {
        kind: "photo_request_review" as const,
        title: pt(title, values),
        detail: pt(detail, values),
        text,
        link: linkOf(review),
        orderId: order.id,
        dueAt: null,
        sinceAt: review.createdAt,
        ownerUserId: null,
      };
    }),
  );
}

/** As raias do pedido que já foram enviadas e esperam o time da agência. */
export async function requirementsInReview(
  orderIds: string[],
): Promise<Set<string>> {
  return new Set(
    (await waitingReviews(orderIds)).flatMap((r) =>
      r.kind !== "photo" && r.orderItemId
        ? [
            `${r.orderId}|${laneKey(r.kind === "art_final" ? LANE_KEYS.artFinal : LANE_KEYS.art, r.orderItemId)}`,
          ]
        : [],
    ),
  );
}

/** O item do pedido que é uma arte da agência, e de que tipo. */
export function reviewKindOf(
  requirement: Pick<Requirement, "key">,
  base: string,
): "art" | "art_final" | null {
  if (base === LANE_KEYS.artFinal) return "art_final";
  return base === LANE_KEYS.art || requirement.key === "art" ? "art" : null;
}
