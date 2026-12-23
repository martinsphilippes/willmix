import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Os trabalhos da agência no passo Artwork (dono, 23/12/2026;
 * docs/AGENCY_POOL.md): uma tabela com o que está com ela e o bolsão, com a
 * origem, e as fotos do produto só para quem está com o trabalho.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const locks = await import("@/lib/services/agency-lock");
const photos = await import("@/lib/services/commercial-photo-request");
const documents = await import("@/lib/services/documents");
const { agencyWork, agencyWorkCount, casesOutsideWork } =
  await import("@/lib/services/agency-work");
const { opensWorkFile, workFileHref } =
  await import("@/lib/services/product-work-material");
const { flowCasesFor } = await import("@/lib/services/flow");
const { casesInStep, findStep } = await import("@/lib/flow");
const { menuBadgesFor, menuLinksFor } =
  await import("@/lib/services/menu-badges");
const { translator } = await import("@/i18n");
type User = import("@/lib/db").User;

let admin: User;
let agency: User;
let other: User;
let orderId: string;
let photoId: string;

/** Uma leitura nova a cada vez: o usuário é a chave da leitura guardada. */
const load = async (user: User) => {
  const u = { ...user };
  const cases = casesInStep(findStep("order", "art")!, await flowCasesFor(u));
  const work = await agencyWork(u, cases);
  return { work, rest: casesOutsideWork(work, cases) };
};
const tokenOf = (href: string) =>
  new URL(href, "https://x.y").searchParams.get("work");

beforeAll(async () => {
  const seeded = await seedDemo();
  const store = getStore();
  admin = seeded.users.find((u) => u.role === "admin")!;
  agency = seeded.users.find((u) => u.role === "agency")!;
  const party = await store.create("parties", {
    type: "agency",
    name: "Outra Agência",
    active: true,
  } as never);
  other = await store.create("users", {
    ...agency,
    id: undefined,
    email: "outra@agencia.com",
    partyId: party.id,
  } as never);
  const order = await store.create("orders", {
    number: await store.nextNumber("order_number"),
    requestId: "req-x",
    customerId: "cliente-joao",
    supplierId: "fornecedor-a",
    status: "PACKAGING",
    currentStageId: null,
    agencyId: null,
    brokerId: null,
    ocpId: null,
    flow: "supplier_request",
  } as never);
  orderId = order.id;
  for (const [i, status] of ["pending", "done"].entries())
    await store.create("requirements", {
      orderId,
      stageId: null,
      key: `art__it${i}`,
      label: `Arte ${i}`,
      type: "document",
      required: true,
      role: "operator",
      status,
    } as never);
  photoId = (
    await photos.requestCommercialPhoto(
      admin,
      "prod-jarra",
      "Trocar o fundo por branco liso",
    )
  ).id;
});

describe("trabalhos da agência no passo Artwork", () => {
  it("no bolsão: o pedido e a atualização de produto, com a origem; o pedido não abre", async () => {
    const { work } = await load(agency);
    expect(work.rows.find((r) => r.id === orderId)).toMatchObject({
      origin: "order",
      state: "pool",
      href: null,
      canStart: true,
      art: { done: 1, total: 2 },
    });
    expect(work.rows.find((r) => r.id === photoId)).toMatchObject({
      origin: "product",
      state: "pool",
      brief: "Trocar o fundo por branco liso",
      canStart: true,
      photo: { done: 0, total: 1 },
    });
  });

  it("iniciado: fica com ela, abre a tela do trabalho e some para a outra", async () => {
    await locks.startAgencyWork(agency, orderId);
    await photos.startPhotoRequest(agency, photoId);
    const { work } = await load(agency);
    const order = work.rows.find((r) => r.id === orderId)!;
    expect(order).toMatchObject({
      state: "mine",
      href: `/app/flow/order/art/${orderId}`,
      actionable: true,
    });
    expect(order.dueAt).toBeTruthy();
    expect(work.rows.find((r) => r.id === photoId)!.state).toBe("mine");
    const ids = (await load(other)).work.rows.map((r) => r.id);
    expect(ids).not.toContain(orderId);
    expect(ids).not.toContain(photoId);
    // A Wellmix vê com quem está, sem o trabalho ser dela.
    expect(
      (await load(admin)).work.rows.find((r) => r.id === orderId),
    ).toMatchObject({ state: "other", actionable: false });
  });

  it("o trabalho não se repete embaixo e o balão do menu é o número da aba", async () => {
    const { work, rest } = await load(agency);
    expect(rest.some((c) => c.kind === "photo_request")).toBe(false);
    expect(rest.some((c) => c.orderId === orderId)).toBe(false);
    const viewer = { ...agency };
    const badges = await menuBadgesFor(
      viewer,
      translator("pt"),
      await menuLinksFor(viewer),
    );
    expect(badges["/app/flow/order/art"]?.badge).toBe(
      agencyWorkCount(work, rest),
    );
  });
});

describe("fotos do produto no trabalho", () => {
  it("abrem só para quem está com o trabalho, só o arquivo assinado", async () => {
    const doc = await documents.uploadDocument(
      admin,
      new File([new Uint8Array([1, 2, 3])], "balanca.jpg", {
        type: "image/jpeg",
      }),
      { productId: "prod-jarra", type: "photo", visibility: "internal" },
    );
    for (const work of [
      { kind: "order", id: orderId },
      { kind: "photo", id: photoId },
    ] as const) {
      const token = tokenOf(workFileHref(work, doc.id));
      expect(await opensWorkFile(agency, doc.id, token)).toBe(true);
      expect(await opensWorkFile(other, doc.id, token)).toBe(false);
      expect(await opensWorkFile(agency, "outro-arquivo", token)).toBe(false);
      expect(await opensWorkFile(agency, doc.id, `${token}x`)).toBe(false);
    }
    expect(await opensWorkFile(agency, doc.id, null)).toBe(false);
  });

  it("vencido o prazo, param de abrir", async () => {
    const order = tokenOf(workFileHref({ kind: "order", id: orderId }, "d"));
    const photo = tokenOf(workFileHref({ kind: "photo", id: photoId }, "d"));
    const [lock] = await getStore().list("agency_locks", {
      filter: { orderId },
    });
    await getStore().update("agency_locks", lock.id, {
      dueAt: new Date(Date.now() - 1000).toISOString(),
    });
    await locks.sweepAgencyLocks();
    await photos.sweepPhotoRequests(new Date(Date.now() + 90 * 86_400_000));
    expect(await opensWorkFile(agency, "d", order)).toBe(false);
    expect(await opensWorkFile(agency, "d", photo)).toBe(false);
  });
});
