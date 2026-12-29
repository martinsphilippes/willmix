import { beforeAll, describe, expect, it } from "vitest";
import sharp from "sharp";
import { withTempStore } from "./setup";

/* Impressão digital das fotos, provedor da IA e fotos do cadastro ao cliente. */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { uploadDocument, canAccessDocument, catalogShowcasePhotos } =
  await import("@/lib/services/documents");
const { imageHashOf, hashDistance, SAME_PHOTO_MAX_DISTANCE } =
  await import("@/lib/services/image-hash");
type User = import("@/lib/db").User;

let admin: User;
let customer: User;
let supplier: User;

/** Imagem parecida com foto de produto (formas grandes); "b" é outra composição. */
async function photo(design: "a" | "b" | "c", width = 800, jpeg = false) {
  const svg =
    design === "a"
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#f0e8d0"/><circle cx="250" cy="300" r="140" fill="#303a8a"/><rect x="420" y="150" width="220" height="260" rx="30" fill="#c02a26"/><ellipse cx="400" cy="520" rx="300" ry="40" fill="#555" opacity="0.4"/></svg>`
      : design === "b"
        ? `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#20304a"/><rect y="200" width="800" height="120" fill="#e8e8e8"/><polygon points="100,580 400,60 700,580" fill="#3a9a55"/></svg>`
        : `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#ffffff"/><rect x="80" y="80" width="200" height="440" fill="#111"/><rect x="520" y="80" width="200" height="440" fill="#111"/></svg>`;
  let img = sharp(Buffer.from(svg)).resize(width);
  img = jpeg ? img.jpeg({ quality: 45 }) : img.png();
  return new Uint8Array(await img.toBuffer());
}
const asFile = (bytes: Uint8Array, name: string, type: string) =>
  new File([new Uint8Array(bytes)], name, { type });

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  customer = users.find((u) => u.email === "joao@lojista.com")!;
  supplier = users.find((u) => u.email === "supplier.a@china.com")!;
  // Foto cadastrada da panela (a impressão digital nasce no upload).
  const store = getStore();
  const doc = await uploadDocument(
    admin,
    asFile(await photo("a"), "panela.png", "image/png"),
    { productId: "prod-panela", type: "photo", visibility: "internal" },
  );
  expect(doc.imageHash).toMatch(/^[0-9a-f]{16}$/);
  await store.create("product_photos", {
    productId: "prod-panela",
    sourcingItemId: null,
    orderId: null,
    documentId: doc.id,
    kind: "original",
    caption: null,
    takenAt: null,
    takenByUserId: admin.id,
    derivedFromPhotoId: null,
    isPrimary: true,
  });
});

describe("impressão digital da imagem", () => {
  it("a mesma foto redimensionada e recomprimida fica perto; outra foto fica longe", async () => {
    const a = (await imageHashOf(await photo("a")))!;
    const b = (await imageHashOf(await photo("a", 320, true)))!;
    expect(hashDistance(a, b)).toBeLessThanOrEqual(SAME_PHOTO_MAX_DISTANCE);
    for (const other of ["b", "c"] as const)
      expect(
        hashDistance(a, (await imageHashOf(await photo(other)))!),
      ).toBeGreaterThan(SAME_PHOTO_MAX_DISTANCE);
    expect(await imageHashOf(new Uint8Array([1, 2, 3]))).toBeNull();
  });
});

describe("provedor da IA", () => {
  it("escolhe chave direta, chave do gateway ou OIDC na Vercel; sem nada, manual", async () => {
    const { getAiAdapter, toGatewayModel, aiStatus } =
      await import("@/lib/integrations/ai");
    const saved = { ...process.env };
    const s = { aiMode: "AUTO" as const, aiModel: "claude-sonnet-5-5" };
    try {
      delete process.env.ANTHROPIC_API_KEY;
      delete process.env.AI_GATEWAY_API_KEY;
      delete process.env.VERCEL;
      expect(getAiAdapter(s).mode).toBe("manual");
      process.env.VERCEL = "1";
      expect(aiStatus(s)).toMatchObject({
        mode: "api",
        provider: "gateway",
        model: "anthropic/claude-sonnet-5.5",
        source: "vercel",
        stored: null,
      });
      process.env.AI_GATEWAY_API_KEY = "x";
      expect(aiStatus(s).provider).toBe("gateway");
      process.env.ANTHROPIC_API_KEY = "y";
      expect(aiStatus(s)).toMatchObject({
        mode: "api",
        provider: "anthropic",
        model: "claude-sonnet-5-5",
        source: "env",
      });
      expect(getAiAdapter({ ...s, aiMode: "MANUAL" }).mode).toBe("manual");
    } finally {
      process.env = saved;
    }
    expect(toGatewayModel("claude-haiku-4-5")).toBe(
      "anthropic/claude-haiku-4.5",
    );
    expect(toGatewayModel("claude-opus-5")).toBe("anthropic/claude-opus-5");
    expect(toGatewayModel("anthropic/claude-sonnet-5")).toBe(
      "anthropic/claude-sonnet-5",
    );
  });
});

describe("motivo da falha da IA", () => {
  it("classifica a resposta do AI Gateway e traduz o motivo", async () => {
    const { classifyAiFailure, aiErrorCode, AiError } =
      await import("@/lib/integrations/ai");
    const { aiErrorText } = await import("@/i18n/ai-error");
    const { dictionaries } = await import("@/i18n/dictionaries");
    const vercel403 =
      '{"error":{"message":"AI Gateway requires a valid credit card on file to service requests. Please visit https://vercel.com/d to add a card and unlock your free credits.","type":"customer_verification_required"}}';
    expect(classifyAiFailure(403, vercel403)).toBe("card_required");
    expect(
      classifyAiFailure(401, '{"error":{"type":"authentication_error"}}'),
    ).toBe("unauthorized");
    expect(classifyAiFailure(402, "")).toBe("no_credit");
    expect(classifyAiFailure(429, "{}")).toBe("rate_limited");
    expect(classifyAiFailure(404, "{}")).toBe("model_not_found");
    expect(
      classifyAiFailure(529, '{"error":{"type":"overloaded_error"}}'),
    ).toBe("service_down");
    expect(classifyAiFailure(400, "{}")).toBe("unknown");
    const timeout = new Error("t");
    timeout.name = "TimeoutError";
    expect(aiErrorCode(timeout)).toBe("timeout");
    expect(aiErrorCode(new AiError("no_credit"))).toBe("no_credit");
    expect(new AiError("card_required").message).toBe("ai_card_required");
    const t = (key: string) =>
      (dictionaries.pt as Record<string, string>)[key] ?? key;
    expect(aiErrorText(t as never, "ai_card_required")).toContain(
      "cartão de crédito",
    );
    expect(aiErrorText(t as never, "card_required")).toContain("Vercel");
    expect(aiErrorText(t as never, "invalid_input")).toBeNull();
  });
});

describe("fotos do cadastro na nova solicitação", () => {
  it("cliente abre as fotos de produto ativo; comercial substitui a original; fornecedor não abre", async () => {
    const store = getStore();
    const [original] = await store.list("product_photos", {
      filter: { productId: "prod-panela", kind: "original" },
    });
    const originalDoc = (await store.get("documents", original.documentId))!;

    let shown = (await catalogShowcasePhotos(["prod-panela"])).get(
      "prod-panela",
    )!;
    expect(shown[0].documentId).toBe(original.documentId);
    expect(await canAccessDocument(customer, originalDoc)).toBe(true);
    expect(await canAccessDocument(supplier, originalDoc)).toBe(false);

    // Versão comercial da original: o cliente passa a ver só a comercial.
    const commercialDoc = await uploadDocument(
      admin,
      asFile(await photo("b"), "panela-comercial.png", "image/png"),
      { productId: "prod-panela", type: "photo", visibility: "internal" },
    );
    await store.create("product_photos", {
      productId: "prod-panela",
      sourcingItemId: null,
      orderId: null,
      documentId: commercialDoc.id,
      kind: "commercial",
      caption: null,
      takenAt: null,
      takenByUserId: admin.id,
      derivedFromPhotoId: original.id,
      isPrimary: false,
    });
    shown = (await catalogShowcasePhotos(["prod-panela"])).get("prod-panela")!;
    expect(shown.map((p) => p.documentId)).toContain(commercialDoc.id);
    expect(shown.map((p) => p.documentId)).not.toContain(original.documentId);
    expect(await canAccessDocument(customer, commercialDoc)).toBe(true);
    expect(await canAccessDocument(customer, originalDoc)).toBe(false);
    expect(await canAccessDocument(admin, originalDoc)).toBe(true);

    // Produto inativo sai do catálogo: o cliente não abre mais as fotos.
    await store.update("products", "prod-panela", { active: false });
    try {
      expect(await canAccessDocument(customer, commercialDoc)).toBe(false);
    } finally {
      await store.update("products", "prod-panela", { active: true });
    }

    // Foto só de sourcing (sem produto) continua fechada ao cliente.
    const sourcingDoc = await uploadDocument(
      admin,
      asFile(await photo("c"), "fabrica.png", "image/png"),
      { sourcingItemId: "src-x", type: "photo", visibility: "internal" },
    );
    expect(await canAccessDocument(customer, sourcingDoc)).toBe(false);
  });
});
