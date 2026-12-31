import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";

/*
 * Foto comercial sem pedido (dono, 22/12/2026; docs/AGENCY_POOL.md): pedida na
 * ficha do produto, vai ao bolsão das agências, o time da agência valida ou
 * devolve (dono, 30/12/2026) e a validada vira a principal no portal e a foto do produto no Sankhya, que só
 * conta como enviada depois de lida de volta.
 */
withTempStore();

/** O Sankhya simulado: a coluna IMAGEM de um produto. */
const erp = {
  on: true,
  image: null as Buffer | null,
  version: 1,
  session: null as Buffer | null,
  /** O que o saveRecord faz: grava, ignora ou apaga a foto. */
  save: "ok" as "ok" | "ignore" | "wipe",
  saves: [] as unknown[],
};
vi.mock("@/lib/integrations/sankhya-settings", async (original) => ({
  ...(await original<object>()),
  getSankhyaConfigStatus: async () => ({ config: {} }),
  getSankhyaErpSettings: async () => ({ ordersEnabled: erp.on }),
}));
vi.mock("@/lib/integrations/sankhya-client", async (original) => ({
  ...(await original<object>()),
  executeQuery: async (sql: string) => ({
    rows: [
      sql.includes("TEMFOTO")
        ? { NUVERSAOIMG: erp.version, TEMFOTO: erp.image ? 1 : 0 }
        : {
            CODPROD: 2064,
            NUVERSAOIMG: erp.version,
            IMAGEM: erp.image?.toString("hex") ?? null,
          },
    ],
  }),
  uploadSessionFile: async (_key: string, file: { bytes: Uint8Array }) => {
    erp.session = Buffer.from(file.bytes);
  },
  callService: async (_service: string, body: unknown) => {
    erp.saves.push(body);
    if (erp.save === "ignore") return {};
    erp.image = erp.save === "wipe" ? null : erp.session;
    erp.version++;
    return {};
  },
}));

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const svc = await import("@/lib/services/commercial-photo-request");
const documents = await import("@/lib/services/documents");
const { agencyPoolCount } = await import("@/lib/services/agency-lock");
type User = import("@/lib/db").User;

const PRODUCT = "prod-jarra";
const BRIEF = "Trocar o fundo por branco liso";
let admin: User;
/** O login da agência que faz a foto; não valida. */
let agency: User;
/** O master da agência (o login mais antigo): valida. */
let master: User;
let other: User;
let customer: User;
let jpeg: Buffer;

beforeAll(async () => {
  const seeded = await seedDemo();
  const store = getStore();
  admin = seeded.users.find((u) => u.role === "admin")!;
  master = seeded.users.find((u) => u.role === "agency")!;
  agency = await store.create("users", {
    ...master,
    id: undefined,
    createdAt: undefined,
    email: "designer@agencia.com",
  } as never);
  customer = seeded.users.find((u) => u.role === "customer")!;
  const party = await store.create("parties", {
    type: "agency",
    name: "Outra Agência",
    active: true,
  } as never);
  other = await store.create("users", {
    ...agency,
    id: undefined,
    createdAt: undefined,
    email: "outra@agencia.com",
    partyId: party.id,
  } as never);
  const sharp = (await import("sharp")).default;
  jpeg = await sharp({
    create: { width: 40, height: 30, channels: 3, background: "#aa3322" },
  })
    .jpeg()
    .toBuffer();
});

beforeEach(async () => {
  const store = getStore();
  for (const r of await store.list("commercial_photo_requests"))
    await store.remove("commercial_photo_requests", r.id);
  await store.update("products", PRODUCT, {
    sankhyaCode: "2064",
    sankhyaImages: null,
  });
  Object.assign(erp, {
    on: true,
    image: Buffer.from("ffd8ff00", "hex"),
    version: 1,
    session: null,
    save: "ok",
    saves: [],
  });
});

const get = (id: string) =>
  getStore()
    .get("commercial_photo_requests", id)
    .then((r) => r!);

async function photoDoc(user: User) {
  return documents.uploadDocument(
    user,
    new File([new Uint8Array(jpeg)], "nova.jpg", { type: "image/jpeg" }),
    { productId: PRODUCT, type: "photo", visibility: "internal" },
  );
}

async function submitted() {
  const r = await svc.requestCommercialPhoto(admin, PRODUCT, BRIEF);
  await svc.startPhotoRequest(agency, r.id);
  const doc = await photoDoc(agency);
  await svc.submitPhotoRequest(agency, r.id, doc.id);
  return { id: r.id, doc };
}

async function approved() {
  const s = await submitted();
  await svc.approvePhotoRequest(master, s.id);
  return s;
}

describe("pedir e pegar", () => {
  it("só a Wellmix pede, com o que mudar, um por produto, e conta no bolsão", async () => {
    await expect(
      svc.requestCommercialPhoto(agency, PRODUCT, BRIEF),
    ).rejects.toThrow("forbidden");
    await expect(
      svc.requestCommercialPhoto(admin, PRODUCT, "feia"),
    ).rejects.toThrow("photo_brief_short");
    const before = await agencyPoolCount();
    await svc.requestCommercialPhoto(admin, PRODUCT, BRIEF);
    expect(await agencyPoolCount()).toBe(before + 1);
    await expect(
      svc.requestCommercialPhoto(admin, PRODUCT, BRIEF),
    ).rejects.toThrow("photo_request_open");
  });

  it("quem inicia fica com o pedido; as outras agências deixam de vê-lo", async () => {
    const r = await svc.requestCommercialPhoto(admin, PRODUCT, BRIEF);
    expect(await svc.photoRequestDetail(other, r.id)).not.toBeNull();
    await expect(svc.startPhotoRequest(customer, r.id)).rejects.toThrow(
      "forbidden",
    );
    await svc.startPhotoRequest(agency, r.id);
    await expect(svc.startPhotoRequest(other, r.id)).rejects.toThrow(
      "photo_taken",
    );
    expect(await svc.photoRequestDetail(other, r.id)).toBeNull();
    expect(await svc.agencySeesPhotoRequestProduct(agency, PRODUCT)).toBe(true);
    expect(await svc.agencySeesPhotoRequestProduct(other, PRODUCT)).toBe(false);
    const [task] = await svc.photoRequestTaskDrafts(agency);
    expect(task).toMatchObject({
      kind: "photo_request",
      dueAt: (await get(r.id)).dueAt,
    });
    // Uma foto por login por vez.
    const second = await svc.requestCommercialPhoto(
      admin,
      "prod-panela",
      BRIEF,
    );
    await expect(svc.startPhotoRequest(agency, second.id)).rejects.toThrow(
      "photo_busy",
    );
  });

  it("vencido o prazo volta ao bolsão; enviada, o prazo não corre", async () => {
    const r = await svc.requestCommercialPhoto(admin, PRODUCT, BRIEF);
    await svc.startPhotoRequest(agency, r.id);
    const far = new Date(Date.now() + 90 * 86_400_000);
    expect(await svc.sweepPhotoRequests(far)).toBe(1);
    expect(await get(r.id)).toMatchObject({
      status: "pool",
      workerUserId: null,
    });
    await svc.startPhotoRequest(agency, r.id);
    await svc.submitPhotoRequest(agency, r.id, (await photoDoc(agency)).id);
    expect(await svc.sweepPhotoRequests(far)).toBe(0);
  });
});

describe("aprovar ou devolver", () => {
  it("devolve com o motivo e volta para quem fez", async () => {
    const { id } = await submitted();
    // A vez é do master da agência; a Wellmix não aprova mais.
    expect((await svc.photoRequestTaskDrafts(master))[0].kind).toBe(
      "photo_request_review",
    );
    expect(await svc.photoRequestTaskDrafts(admin)).toEqual([]);
    await expect(svc.returnPhotoRequest(agency, id, BRIEF)).rejects.toThrow(
      "forbidden",
    );
    await expect(svc.returnPhotoRequest(master, id, "não")).rejects.toThrow(
      "photo_note_short",
    );
    await svc.returnPhotoRequest(master, id, "A sombra ficou muito forte");
    expect(await get(id)).toMatchObject({
      status: "in_progress",
      workerUserId: agency.id,
      decisionNote: "A sombra ficou muito forte",
    });
  });

  it("antes da validação só a Wellmix e o time da agência abrem o arquivo; depois é a principal", async () => {
    const { id, doc } = await submitted();
    const canOpen = async (u: User) =>
      documents.canAccessDocument(
        u,
        (await getStore().get("documents", doc.id))!,
      );
    expect(await canOpen(agency)).toBe(true);
    expect(await canOpen(master)).toBe(true);
    expect(await canOpen(other)).toBe(false);
    expect(await canOpen(customer)).toBe(false);
    await svc.approvePhotoRequest(master, id);
    expect((await getStore().get("products", PRODUCT))!).toMatchObject({
      primaryPhotoDocumentId: doc.id,
    });
    expect(await get(id)).toMatchObject({
      status: "approved",
      sankhyaStatus: "pending",
    });
  });
});

describe("quem valida envia direto", () => {
  it("a foto do master já é a do produto e vai ao Sankhya", async () => {
    const r = await svc.requestCommercialPhoto(admin, PRODUCT, BRIEF);
    await svc.startPhotoRequest(master, r.id);
    const doc = await photoDoc(master);
    expect(await svc.submitPhotoRequest(master, r.id, doc.id)).toBe(true);
    await svc.sendAfterApproval(master, r.id);
    expect(await get(r.id)).toMatchObject({
      status: "approved",
      sankhyaStatus: "sent",
    });
  });

  it("o login autorizado pelo master também; sem validador ativo, a Wellmix", async () => {
    const { setArtValidator } = await import("@/lib/services/company-team");
    await expect(setArtValidator(agency, master.id, true)).rejects.toThrow(
      "forbidden",
    );
    await expect(setArtValidator(master, other.id, true)).rejects.toThrow(
      "forbidden",
    );
    await setArtValidator(master, agency.id, true);
    const { isArtValidator } = await import("@/lib/services/agency-review");
    expect(await isArtValidator(agency)).toBe(true);
    await setArtValidator(master, agency.id, false);
    expect(await isArtValidator(agency)).toBe(false);

    await getStore().update("users", master.id, { active: false });
    try {
      await submitted();
      expect((await svc.photoRequestTaskDrafts(admin))[0].kind).toBe(
        "photo_request_review",
      );
    } finally {
      await getStore().update("users", master.id, { active: true });
    }
  });
});

describe("envio ao Sankhya", () => {
  it("grava, confere e troca a foto da carga sem duplicar", async () => {
    const store = getStore();
    const old = await store.create("product_photos", {
      productId: PRODUCT,
      sourcingItemId: null,
      orderId: null,
      documentId: "doc-antigo",
      kind: "commercial",
      caption: "Sankhya: foto do produto",
      takenAt: null,
      takenByUserId: null,
      derivedFromPhotoId: null,
      isPrimary: true,
    });
    await store.update("products", PRODUCT, {
      sankhyaImages: { version: "1", photos: { IMAGEM: old.id }, syncedAt: "" },
    });
    const { id } = await approved();
    expect(await svc.sendPhotoToSankhya(admin, id)).toBe("sent");
    const request = await get(id);
    expect(erp.image?.equals(erp.session!)).toBe(true);
    expect(JSON.stringify(erp.saves[0])).toContain(
      "$file.session.key{Produto_IMAGEM}",
    );
    const product = (await store.get("products", PRODUCT))!;
    expect(product.sankhyaImages).toMatchObject({
      version: "2",
      photos: { IMAGEM: request.photoId },
    });
    expect(await store.get("product_photos", old.id)).toBeNull();
    expect(
      (await store.get("product_photos", request.photoId!))!.isPrimary,
    ).toBe(true);
  });

  it("resposta de sucesso sem a foto mudar não conta como enviada", async () => {
    erp.save = "ignore";
    const { id } = await approved();
    expect(await svc.sendPhotoToSankhya(admin, id)).toBe("failed");
    expect((await get(id)).sankhyaDetail).toContain("não mudou");
    // O job só tenta a que falhou depois de 6 horas.
    expect(await svc.sendPendingPhotos()).toEqual({ sent: 0, failed: 0 });
    erp.save = "ok";
    const later = new Date(Date.now() + 7 * 3_600_000);
    expect(await svc.sendPendingPhotos(later)).toEqual({ sent: 1, failed: 0 });
  });

  it("produto que ficou sem foto no Sankhya para os envios automáticos", async () => {
    erp.save = "wipe";
    const { id } = await approved();
    expect(await svc.sendPhotoToSankhya(admin, id)).toBe("failed");
    expect((await get(id)).sankhyaDetail).toMatch(/^photo_lost/);
    erp.save = "ok";
    const later = new Date(Date.now() + 7 * 3_600_000);
    expect(await svc.sendPendingPhotos(later)).toEqual({ sent: 0, failed: 0 });
    // À mão, vai.
    expect(await svc.sendPhotoToSankhya(admin, id)).toBe("sent");
  });

  it("Sankhya desligado ou sem código: continua faltando enviar", async () => {
    erp.on = false;
    const { id } = await approved();
    expect(await svc.sendPhotoToSankhya(admin, id)).toBe("pending");
    erp.on = true;
    await getStore().update("products", PRODUCT, { sankhyaCode: null });
    expect(await svc.sendPhotoToSankhya(admin, id)).toBe("pending");
    expect(erp.saves).toEqual([]);
  });

  it("só a foto aprovada mais nova vai", async () => {
    const first = await approved();
    const second = await approved();
    expect((await get(first.id)).sankhyaStatus).toBe("superseded");
    expect((await get(second.id)).sankhyaStatus).toBe("pending");
  });
});
