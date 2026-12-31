import "server-only";

import { AGENCY_POOL_HREF } from "@/lib/assign-href";
import { can, holdersOf } from "@/lib/auth/function-access";
import {
  assertWellmix,
  ForbiddenError,
  isWellmix,
} from "@/lib/auth/permissions";
import { isProfileView, ownsParty, ownsUser } from "@/lib/auth/profile-view";
import { assertScreen } from "@/lib/auth/screens";
import { lockDueAt, WELLMIX_AGENCY_ID } from "@/lib/agency-lock";
import {
  getStore,
  type CommercialPhotoRequest,
  type CommercialPhotoRequestStatus,
  type Order,
  type Product,
  type User,
} from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { rejectNoteOk } from "@/lib/workflow/reject-note";
import {
  assertFreeForWork,
  lockAgencyOf,
  sweepAgencyLocks,
} from "./agency-lock";
import { audit } from "./audit";
import { notify } from "./notifications";
import type { TaskText } from "@/lib/task-text";

/*
 * Foto comercial sem pedido (dono, 22/12/2026; docs/AGENCY_POOL.md, seção de
 * mesmo nome): na ficha do produto, a Wellmix pede uma nova foto comercial, a
 * mesma que se faz no passo Artwork. O pedido vai ao bolsão das agências, sem
 * pedido de compra; quem pega faz e envia, o time da agência valida ou devolve
 * (dono, 30/12/2026; services/agency-review.ts), e a validada vira a foto
 * principal do produto no portal e a foto do produto no Sankhya
 * (`sendProductPhoto`, src/lib/integrations/sankhya-photo-send.ts).
 *
 * O prazo é o do bolsão (`agencyLockSlaDays`), conta só enquanto está com
 * quem faz e, vencido, o pedido volta ao bolsão. Um trabalho por login por
 * vez: a foto segura o login também diante de um pedido, e o contrário
 * (dono, 23/12/2026).
 */

export class PhotoRequestError extends Error {
  constructor(code: string) {
    super(code);
    this.name = "PhotoRequestError";
  }
}

export const photoRequestPath = (id: string) =>
  `/app/orders/agency-pool/photo/${id}`;

/** Pedido que ainda não terminou. */
export const OPEN_PHOTO_STATUSES: readonly CommercialPhotoRequestStatus[] = [
  "pool",
  "in_progress",
  "submitted",
];
const isOpen = (r: Pick<CommercialPhotoRequest, "status">) =>
  OPEN_PHOTO_STATUSES.includes(r.status);

async function listRequests(
  filter: Record<string, unknown>,
): Promise<CommercialPhotoRequest[]> {
  try {
    return await getStore().list("commercial_photo_requests", {
      filter: filter as never,
    });
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return [];
    throw error;
  }
}

export const openPhotoRequests = () =>
  listRequests({ status: [...OPEN_PHOTO_STATUSES] });

/** O último pedido do produto (o aberto ou o mais novo). */
export async function photoRequestOf(
  productId: string,
): Promise<CommercialPhotoRequest | null> {
  const rows = await listRequests({ productId });
  return (
    rows.find(isOpen) ??
    rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ??
    null
  );
}

/** O pedido está com este login? */
export const worksOnPhoto = (
  user: User,
  r: Pick<CommercialPhotoRequest, "workerUserId" | "agencyId">,
) =>
  !!r.workerUserId &&
  ownsUser(user, r.workerUserId) &&
  (r.agencyId === WELLMIX_AGENCY_ID
    ? isWellmix(user)
    : user.role === "agency" && ownsParty(user, r.agencyId));

/** A agência abre o pedido no bolsão e o que está (ou esteve) com ela. */
export const canOpenPhotoRequest = (
  user: User,
  r: Pick<CommercialPhotoRequest, "status" | "agencyId">,
) =>
  isWellmix(user) ||
  (user.role === "agency" &&
    !!user.partyId &&
    (r.status === "pool" || (!!r.agencyId && ownsParty(user, r.agencyId))));

/** A agência vê as fotos do produto: no bolsão ou com ela, aberto. */
export async function agencySeesPhotoRequestProduct(
  user: User,
  productId: string,
): Promise<boolean> {
  const rows = await listRequests({ productId });
  return rows.some((r) => isOpen(r) && canOpenPhotoRequest(user, r));
}

/** A foto enviada, ainda interna, abre para o time da agência que a fez. */
export async function agencySeesPhotoRequestFile(
  user: User,
  documentId: string,
): Promise<boolean> {
  const rows = await listRequests({ documentId });
  return rows.some((r) => !!r.agencyId && ownsParty(user, r.agencyId));
}

const nameOf = async (productId: string) =>
  (await getStore().get("products", productId))?.name ?? "—";

type NotifyKey =
  "requested" | "expired" | "submitted" | "returned" | "approved";

async function tell(
  key: NotifyKey,
  target: Parameters<typeof notify>[0],
  link: string,
  values: Record<string, string>,
  kind: "action" | "alert" | "info" | "done",
) {
  await notify(target, {
    kind,
    link,
    text: (t) => ({
      subject: t(`photoRequest.notify.${key}.subject`, values),
      body: t(`photoRequest.notify.${key}.body`, values),
    }),
  }).catch((error) => console.error("[photo-request] aviso", key, error));
}

/** Os logins da Wellmix com a ação (Fazer a arte, Validar a arte). */
export async function wellmixHolders(action: "art.design" | "art.validate") {
  const [{ loadFunctionDefs }, users] = await Promise.all([
    import("./team-functions"),
    getStore().list("users", { filter: { active: true } }),
  ]);
  return holdersOf(users.filter(isWellmix), action, await loadFunctionDefs());
}

/* ------------------------------------------------------------------------ */
/* Pedir e cancelar (a ficha do produto)                                      */
/* ------------------------------------------------------------------------ */

export async function requestCommercialPhoto(
  user: User,
  productId: string,
  brief: string,
): Promise<CommercialPhotoRequest> {
  assertWellmix(user);
  assertScreen(user, "products");
  const store = getStore();
  const product = await store.get("products", productId);
  if (!product) throw new PhotoRequestError("product_not_found");
  const text = brief.trim();
  if (!rejectNoteOk(text)) throw new PhotoRequestError("photo_brief_short");
  if ((await listRequests({ productId })).some(isOpen))
    throw new PhotoRequestError("photo_request_open");
  const request = await store.create("commercial_photo_requests", {
    productId,
    status: "pool",
    brief: text,
    requestedByUserId: user.id,
    agencyId: null,
    workerUserId: null,
    lockedAt: null,
    dueAt: null,
    documentId: null,
    submittedAt: null,
    decidedByUserId: null,
    decidedAt: null,
    decisionNote: null,
    photoId: null,
    sankhyaStatus: null,
    sankhyaDetail: null,
    sankhyaAt: null,
  });
  await audit(
    user,
    "photo_request.create",
    "product",
    productId,
    `Nova foto comercial pedida: ${product.name} · ${text}`.slice(0, 1000),
  );
  const values = { product: product.name, brief: text };
  const designers = await wellmixHolders("art.design");
  const link = photoRequestPath(request.id);
  await tell("requested", { role: "agency" }, link, values, "action");
  await tell(
    "requested",
    { userIds: designers.map((u) => u.id).filter((id) => id !== user.id) },
    link,
    values,
    "action",
  );
  return request;
}

async function requestById(id: string): Promise<CommercialPhotoRequest> {
  const request = await getStore().get("commercial_photo_requests", id);
  if (!request) throw new PhotoRequestError("photo_request_gone");
  return request;
}

export async function cancelPhotoRequest(user: User, id: string) {
  assertWellmix(user);
  assertScreen(user, "products");
  const request = await requestById(id);
  if (!isOpen(request)) throw new PhotoRequestError("photo_request_gone");
  await getStore().update("commercial_photo_requests", id, {
    status: "cancelled",
    decidedByUserId: user.id,
    decidedAt: new Date().toISOString(),
  });
  await audit(
    user,
    "photo_request.cancel",
    "product",
    request.productId,
    `Pedido de nova foto comercial cancelado: ${await nameOf(request.productId)}`,
  );
  return request;
}

/* ------------------------------------------------------------------------ */
/* Fazer (a agência ou o Designer da Wellmix)                                 */
/* ------------------------------------------------------------------------ */

/** O prazo venceu com quem faz: o pedido volta ao bolsão. */
export async function sweepPhotoRequests(now = new Date()): Promise<number> {
  const late = (await listRequests({ status: "in_progress" })).filter(
    (r) => !!r.dueAt && Date.parse(r.dueAt) <= now.getTime(),
  );
  for (const r of late) {
    await getStore().update("commercial_photo_requests", r.id, {
      status: "pool",
      agencyId: null,
      workerUserId: null,
      lockedAt: null,
      dueAt: null,
    });
    const product = await nameOf(r.productId);
    await audit(
      null,
      "photo_request.expired",
      "product",
      r.productId,
      `Foto comercial: o prazo venceu e o pedido voltou ao bolsão (${product})`,
    );
    await tell(
      "expired",
      {
        userIds: [r.workerUserId, r.requestedByUserId].filter(
          (id): id is string => !!id,
        ),
      },
      AGENCY_POOL_HREF,
      { product },
      "alert",
    );
  }
  return late.length;
}

/** O login está fazendo uma foto (a enviada, que espera a validação, não conta). */
export async function photoInProgressOf(userId: string): Promise<boolean> {
  await sweepPhotoRequests();
  return (await listRequests({ status: "in_progress" })).some(
    (r) => r.workerUserId === userId,
  );
}

/** "Iniciar trabalho": o pedido fica com o login, com o prazo do bolsão. */
export async function startPhotoRequest(user: User, id: string) {
  const agencyId = await lockAgencyOf(user);
  if (!agencyId) throw new ForbiddenError();
  await sweepPhotoRequests();
  const request = await requestById(id);
  if (request.status !== "pool") throw new PhotoRequestError("photo_taken");
  if (await photoInProgressOf(user.id))
    throw new PhotoRequestError("photo_busy");
  await sweepAgencyLocks();
  await assertFreeForWork(user.id);
  const lockedAt = new Date().toISOString();
  const store = getStore();
  await store.update("commercial_photo_requests", id, {
    status: "in_progress",
    agencyId,
    workerUserId: user.id,
    lockedAt,
    dueAt: lockDueAt(lockedAt, (await getSettings()).agencyLockSlaDays),
  });
  // Dois logins no mesmo instante: fica com quem gravou por último.
  if ((await requestById(id)).workerUserId !== user.id)
    throw new PhotoRequestError("photo_taken");
  await audit(
    user,
    "photo_request.start",
    "product",
    request.productId,
    `Foto comercial iniciada: ${await nameOf(request.productId)}`,
  );
}

/** Pode enviar a foto agora? (conferido antes de subir o arquivo) */
export async function assertCanSubmitPhoto(user: User, id: string) {
  await sweepPhotoRequests();
  const request = await requestById(id);
  if (!worksOnPhoto(user, request)) throw new ForbiddenError();
  if (request.status !== "in_progress")
    throw new PhotoRequestError("photo_not_with_you");
  return request;
}

/**
 * A foto pronta. De quem valida pela agência, já fica aprovada; de outro
 * login, espera o time dela (o relógio do prazo para). Devolve se aprovou.
 */
export async function submitPhotoRequest(
  user: User,
  id: string,
  documentId: string,
): Promise<boolean> {
  const request = await assertCanSubmitPhoto(user, id);
  await getStore().update("commercial_photo_requests", id, {
    status: "submitted",
    documentId,
    submittedAt: new Date().toISOString(),
    decisionNote: null,
  });
  const product = await nameOf(request.productId);
  await audit(
    user,
    "photo_request.submit",
    "product",
    request.productId,
    `Foto comercial enviada para aprovar: ${product}`,
  );
  const { isArtValidator, reviewersOf } = await import("./agency-review");
  if (await isArtValidator(user)) {
    await approvePhotoRequest(user, id);
    return true;
  }
  await tell(
    "submitted",
    await reviewersOf(request.agencyId, user.id),
    photoRequestPath(id),
    { product },
    "action",
  );
  return false;
}

/* ------------------------------------------------------------------------ */
/* Aprovar ou devolver (o time da agência)                                    */
/* ------------------------------------------------------------------------ */

async function assertDecides(user: User, id: string) {
  const request = await requestById(id);
  const { reviewDecider } = await import("./agency-review");
  if (!(await reviewDecider(user)).can(request)) throw new ForbiddenError();
  if (request.status !== "submitted" || !request.documentId)
    throw new PhotoRequestError("photo_not_waiting");
  return request;
}

/** Devolvida com o motivo: volta para quem fez, com o prazo de novo. */
export async function returnPhotoRequest(user: User, id: string, note: string) {
  const request = await assertDecides(user, id);
  if (!rejectNoteOk(note)) throw new PhotoRequestError("photo_note_short");
  const now = new Date().toISOString();
  await getStore().update("commercial_photo_requests", id, {
    status: "in_progress",
    dueAt: lockDueAt(now, (await getSettings()).agencyLockSlaDays),
    decidedByUserId: user.id,
    decidedAt: now,
    decisionNote: note.trim(),
  });
  const product = await nameOf(request.productId);
  await audit(
    user,
    "photo_request.return",
    "product",
    request.productId,
    `Foto comercial devolvida: ${product} · ${note.trim()}`.slice(0, 1000),
  );
  await tell(
    "returned",
    { userIds: [request.workerUserId!] },
    photoRequestPath(id),
    { product, note: note.trim() },
    "action",
  );
}

/**
 * Aprovada: vira a foto comercial principal do produto no portal e fica
 * "falta enviar ao Sankhya" até o Sankhya confirmar.
 */
export async function approvePhotoRequest(user: User, id: string) {
  const request = await assertDecides(user, id);
  const store = getStore();
  const product = await store.get("products", request.productId);
  if (!product) throw new PhotoRequestError("product_not_found");
  await publish(user, request, product);
  await tell(
    "approved",
    {
      userIds: [
        ...new Set(
          [request.workerUserId, request.requestedByUserId].filter(
            (u): u is string => !!u && u !== user.id,
          ),
        ),
      ],
    },
    photoRequestPath(id),
    { product: product.name },
    "done",
  );
}

/** A foto aprovada passa a ser a do produto, no portal e (na fila) no Sankhya. */
async function publish(
  user: User,
  request: CommercialPhotoRequest,
  product: Product,
) {
  const store = getStore();
  const documentId = request.documentId!;
  await store.update("documents", documentId, { visibility: "all" });
  const photo = await store.create("product_photos", {
    productId: product.id,
    sourcingItemId: null,
    orderId: null,
    documentId,
    kind: "commercial",
    caption: null,
    takenAt: null,
    takenByUserId: request.workerUserId,
    derivedFromPhotoId: null,
    isPrimary: false,
  });
  const { makePrimaryPhoto } = await import("./sourcing");
  await makePrimaryPhoto(photo.id);
  // Foto aprovada antes e ainda sem chegar ao Sankhya: só a mais nova vai.
  for (const old of await listRequests({ productId: product.id }))
    if (old.sankhyaStatus === "pending" || old.sankhyaStatus === "failed")
      await store.update("commercial_photo_requests", old.id, {
        sankhyaStatus: "superseded",
      });
  await store.update("commercial_photo_requests", request.id, {
    status: "approved",
    decidedByUserId: user.id,
    decidedAt: new Date().toISOString(),
    decisionNote: null,
    photoId: photo.id,
    sankhyaStatus: product.portalOnly ? "not_applicable" : "pending",
  });
  await audit(
    user,
    "photo_request.approve",
    "product",
    product.id,
    `Nova foto comercial aprovada; é a foto principal do produto: ${product.name}`,
  );
}

/**
 * Foto comercial feita num pedido e validada pela agência (dono, 30/12/2026):
 * passa a ser a do produto, como a pedida na ficha. O arquivo ganha um
 * documento do produto; o do pedido continua sendo a foto 7 da inspeção.
 */
export async function publishOrderPhoto(
  user: User,
  maker: User,
  order: Order,
  productId: string,
  orderDocumentId: string,
) {
  const store = getStore();
  const [product, source] = await Promise.all([
    store.get("products", productId),
    store.get("documents", orderDocumentId),
  ]);
  if (!product || !source) return;
  const { shareDocumentFile } = await import("./documents");
  const doc = await shareDocumentFile(maker, source, {
    productId,
    type: "photo",
    visibility: "internal",
  });
  const now = new Date().toISOString();
  const request = await store.create("commercial_photo_requests", {
    productId,
    status: "submitted",
    brief: `Pedido #${order.number}`,
    requestedByUserId: maker.id,
    agencyId: maker.partyId,
    workerUserId: maker.id,
    lockedAt: now,
    dueAt: null,
    documentId: doc.id,
    submittedAt: now,
    decidedByUserId: null,
    decidedAt: null,
    decisionNote: null,
    photoId: null,
    sankhyaStatus: null,
    sankhyaDetail: null,
    sankhyaAt: null,
  });
  await publish(user, request, product);
}

/* ------------------------------------------------------------------------ */
/* Sankhya                                                                    */
/* ------------------------------------------------------------------------ */

/** Marca do envio que deixou o produto sem foto no Sankhya. */
const LOST = "photo_lost";
const RETRY_FAILED_MS = 6 * 3_600_000;

/** Envia a foto aprovada; devolve a situação que ficou. */
async function sendOne(
  user: User | null,
  request: CommercialPhotoRequest,
): Promise<CommercialPhotoRequest["sankhyaStatus"]> {
  const store = getStore();
  const { sendProductPhoto } =
    await import("@/lib/integrations/sankhya-photo-send");
  const result = await sendProductPhoto(request.productId, request.photoId!);
  // Sankhya desligado ou produto ainda sem CODPROD: continua "falta enviar".
  if (result.state === "waiting") return request.sankhyaStatus;
  const status = result.state === "sent" ? "sent" : "failed";
  await store.update("commercial_photo_requests", request.id, {
    sankhyaStatus: status,
    sankhyaDetail:
      result.state === "sent"
        ? null
        : `${result.lost ? `${LOST}: ` : ""}${result.detail}`.slice(0, 1000),
    sankhyaAt: new Date().toISOString(),
  });
  await audit(
    user,
    status === "sent" ? "photo_request.sankhya" : "photo_request.sankhya_error",
    "product",
    request.productId,
    status === "sent"
      ? `Foto comercial gravada no Sankhya (${await nameOf(request.productId)})`
      : `Foto comercial não gravada no Sankhya: ${result.state === "failed" ? result.detail : ""}`.slice(
          0,
          1000,
        ),
  );
  return status;
}

/** "Enviar ao Sankhya": a pessoa pede agora (depois de aprovar ou de novo). */
export async function sendPhotoToSankhya(user: User, id: string) {
  assertWellmix(user);
  // O Sankhya não passa pelo banco do portal: a visão por perfil não envia.
  if (isProfileView(user)) {
    const { ProfileViewReadonlyError } = await import("@/lib/db/cached-store");
    throw new ProfileViewReadonlyError();
  }
  if (!can(user, "art.validate")) assertScreen(user, "products");
  const request = await requestById(id);
  if (
    request.status !== "approved" ||
    !request.photoId ||
    (request.sankhyaStatus !== "pending" && request.sankhyaStatus !== "failed")
  )
    throw new PhotoRequestError("photo_request_gone");
  return sendOne(user, request);
}

/**
 * Logo depois de aprovar, por quem aprovou (também o validador da agência): a
 * recusa do Sankhya fica no quadro e o job tenta de novo.
 */
export async function sendAfterApproval(user: User, id: string) {
  if (isProfileView(user)) return;
  const request = await requestById(id);
  if (
    request.status !== "approved" ||
    request.decidedByUserId !== user.id ||
    !request.photoId ||
    request.sankhyaStatus !== "pending"
  )
    return;
  await sendOne(user, request).catch((error) =>
    console.error("[photo-request] envio na aprovação", id, error),
  );
}

/**
 * O job do bolsão: a foto que falta no Sankhya tenta de novo (a que falhou,
 * de 6 em 6 horas). Se um envio deixou um produto sem foto no Sankhya, os
 * automáticos param até alguém reenviar à mão e dar certo.
 */
export async function sendPendingPhotos(
  now = new Date(),
  limit = 5,
): Promise<{ sent: number; failed: number }> {
  const report = { sent: 0, failed: 0 };
  const rows = await listRequests({ sankhyaStatus: ["pending", "failed"] });
  if (rows.some((r) => r.sankhyaDetail?.startsWith(LOST))) return report;
  const due = rows
    .filter(
      (r) =>
        r.photoId &&
        (r.sankhyaStatus === "pending" ||
          now.getTime() - Date.parse(r.sankhyaAt ?? r.updatedAt) >=
            RETRY_FAILED_MS),
    )
    .slice(0, limit);
  for (const r of due) {
    const status = await sendOne(null, r).catch((error) => {
      console.error("[photo-request] envio ao Sankhya", r.id, error);
      return null;
    });
    if (status === "sent") report.sent++;
    else if (status === "failed") {
      report.failed++;
      // Um envio que falha costuma falhar para todos: o resto fica para depois.
      break;
    }
  }
  return report;
}

/* ------------------------------------------------------------------------ */
/* Leituras                                                                   */
/* ------------------------------------------------------------------------ */

export interface PhotoRequestRow {
  request: CommercialPhotoRequest;
  product: Pick<
    Product,
    "id" | "name" | "sku" | "sankhyaCode" | "primaryPhotoDocumentId"
  >;
  workerName: string | null;
  /** Nome da agência; do Designer da Wellmix, nulo. */
  agencyName: string | null;
  requesterName: string;
  mine: boolean;
}

export async function photoRequestRows(
  user: User,
  requests: CommercialPhotoRequest[],
): Promise<PhotoRequestRow[]> {
  if (!requests.length) return [];
  const store = getStore();
  const ids = (list: Array<string | null>) => [
    ...new Set(list.filter((v): v is string => !!v)),
  ];
  const [products, users, parties] = await Promise.all([
    store.list("products", {
      filter: { id: ids(requests.map((r) => r.productId)) },
    }),
    store.list("users", {
      filter: {
        id: ids(requests.flatMap((r) => [r.workerUserId, r.requestedByUserId])),
      },
    }),
    store.list("parties", { filter: { type: "agency" } }),
  ]);
  const userName = (id: string | null) =>
    users.find((u) => u.id === id)?.name ?? null;
  return requests.flatMap((request) => {
    const p = products.find((row) => row.id === request.productId);
    if (!p) return [];
    return [
      {
        request,
        product: {
          id: p.id,
          name: p.name,
          sku: p.sku,
          sankhyaCode: p.sankhyaCode,
          primaryPhotoDocumentId: p.primaryPhotoDocumentId,
        },
        workerName: userName(request.workerUserId),
        agencyName:
          parties.find((a) => a.id === request.agencyId)?.name ?? null,
        requesterName: userName(request.requestedByUserId) ?? "—",
        mine: worksOnPhoto(user, request),
      },
    ];
  });
}

/** O quadro do bolsão: a Wellmix vê todos; a agência, o bolsão e os dela. */
export async function photoPoolRows(user: User): Promise<PhotoRequestRow[]> {
  await sweepPhotoRequests().catch((error) =>
    console.error("sweepPhotoRequests", error),
  );
  const rows = (await openPhotoRequests()).filter((r) =>
    canOpenPhotoRequest(user, r),
  );
  return photoRequestRows(
    user,
    rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  );
}

export async function photoRequestDetail(
  user: User,
  id: string,
): Promise<PhotoRequestRow | null> {
  await sweepPhotoRequests().catch((error) =>
    console.error("sweepPhotoRequests", error),
  );
  const request = await getStore().get("commercial_photo_requests", id);
  if (!request || !canOpenPhotoRequest(user, request)) return null;
  return (await photoRequestRows(user, [request]))[0] ?? null;
}

/** Pendências: a foto com quem faz e a que espera a aprovação. */
export async function photoRequestTaskDrafts(user: User): Promise<
  Array<{
    kind: "photo_request" | "photo_request_review";
    title: string;
    detail: string;
    text: TaskText;
    link: string;
    dueAt: string | null;
    sinceAt: string | null;
    ownerUserId: string | null;
  }>
> {
  const { reviewDecider } = await import("./agency-review");
  const { turn } = await reviewDecider(user);
  const rows = (await openPhotoRequests()).filter(
    (r) =>
      (r.status === "in_progress" && worksOnPhoto(user, r)) ||
      (r.status === "submitted" && turn(r)),
  );
  if (!rows.length) return [];
  const { translator } = await import("@/i18n");
  const pt = translator("pt");
  return (await photoRequestRows(user, rows)).map(({ request, product }) => {
    const review = request.status === "submitted";
    const base = review ? "photoRequest.task.review" : "photoRequest.task.do";
    const title = `${base}.title` as const;
    const detail = review
      ? ("photoRequest.task.review.detail" as const)
      : request.decisionNote
        ? ("photoRequest.task.do.returned" as const)
        : ("photoRequest.task.do.detail" as const);
    const values = {
      product: product.name,
      brief: request.brief,
      note: request.decisionNote ?? "",
    };
    return {
      kind: review ? "photo_request_review" : "photo_request",
      title: pt(title, values),
      detail: pt(detail, values),
      text: { title, detail, values },
      link: photoRequestPath(request.id),
      dueAt: review ? null : request.dueAt,
      sinceAt: review
        ? request.submittedAt
        : (request.decidedAt ?? request.lockedAt),
      ownerUserId: review ? null : request.workerUserId,
    };
  });
}
