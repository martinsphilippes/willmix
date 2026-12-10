import { beforeAll, describe, expect, it } from "vitest";
import { setTestFamily } from "./helpers/book-family";
import { withTempStore } from "./setup";
import { xlsxBytes } from "./xlsx-fixture";

/*
 * Amostragem (docs/SUPPLIER_SAMPLING.md): durante a cotação, o responsável
 * pelo booking sobe fotos e vídeos de uma amostra e envia; a Wellmix aprova
 * ou reprova com o motivo; reprovada, ele manda outra rodada. A aprovação do
 * item fecha a amostragem (dono, 10/12/2026).
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const lots = await import("@/lib/services/booking-lots");
const svc = await import("@/lib/services/supplier-requests");
const sampling = await import("@/lib/services/supplier-request-sampling");
const lib = await import("@/lib/supplier-request-sampling");
const { requestTimeline } = await import("@/lib/supplier-requests");
const { canAccessDocument } = await import("@/lib/services/documents");
const { pendingTasksFor } = await import("@/lib/services/tasks");
type User = import("@/lib/db").User;

let admin: User;
let supplierA: User;
let supplierB: User;

const HEADER = [
  "FUNCTION/BATTERY/110/220",
  "SUPPLIER NAME",
  "DATE",
  "SKU",
  "DESCRIPTION",
  "FOB/EXW",
  "CONI US $/RMB",
  "PRICE",
  "QTY/BOX",
  "QTY/INNER",
  "N.W./PC",
  "G.W./PC",
  "CBM",
  "SIZE(CM) LENGTH",
  "SIZE(CM) WIDTH",
  "SIZE(CM) HEIGHT",
  "CAPACITY(ML)",
  "PACKAGE",
  "MATERIAL",
  "MOQ",
  "PURCHASE QTY IN PCS",
];
const sheet = (rows: string[][]) =>
  new File(
    [
      xlsxBytes([
        { name: "BOOKING", cells: [HEADER, ...rows.map((r) => ["USB", ...r])] },
      ]),
    ],
    "b.xlsx",
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  );
const photo = (name = "amostra.png") =>
  new File([new Uint8Array([137, 80, 78, 71, 1, 2, 3])], name, {
    type: "image/png",
  });
const video = (name = "amostra.mp4") =>
  new File([new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112])], name, {
    type: "video/mp4",
  });

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  supplierA = users.find((u) => u.email === "supplier.a@china.com")!;
  supplierB = users.find((u) => u.email === "supplier.b@china.com")!;
});

async function approvedRequest() {
  const lot = await lots.createBookingLotFromSheet(
    admin,
    sheet([
      [
        "Shenzhen Supplier A",
        "2026.10.13",
        "S-1",
        "Sample mug 300ml",
        "FOB",
        "USD",
        "1.10",
        "48",
        "12",
        "0.3",
        "0.35",
        "0.12",
        "10",
        "8",
        "20",
        "300",
        "color box",
        "ceramic",
        "1000",
        "2000",
      ],
    ]),
  );
  const items = await getStore().list("booking_items", {
    filter: { lotId: lot.id },
  });
  const { setBookingItemsNcm } = await import("@/lib/services/booking-ncm");
  await setBookingItemsNcm(
    admin,
    items.map((i) => i.id),
    "7013.37.00",
  );
  // Família própria: cada caso com a sua consulta (a consulta é do Supplier
  // e da família do book; dono, 07/12/2026).
  await setTestFamily(lot.id, `TEST-S-${crypto.randomUUID()}`);
  await lots.closeBookingLot(admin, lot.id);
  const request = await svc.openSupplierRequest(admin, {
    itemId: items[0].id,
    alternativeIds: [],
    quantity: null,
    needs: null,
    searchQuery: null,
  });
  // "Necessita amostragem" (dono, 27/11/2026): os testes daqui passam pela
  // amostra, então a Wellmix marca a consulta.
  return getStore().update("supplier_requests", request.id, {
    samplingNeed: "yes",
  });
}

describe("regras da amostragem", () => {
  it("a aprovação fecha a amostragem; fica só a amostra já aprovada", () => {
    const base = {
      status: "approved" as const,
      decidedAt: "2026-11-12T10:00:00.000Z",
      updatedAt: "2026-11-12T11:00:00.000Z",
      sampling: null,
      samplingNeed: "yes" as const,
    };
    expect(lib.samplingOf(base)).toBeNull();
    const pending = lib.openSampling(base.decidedAt, "u1");
    expect(lib.samplingOf({ ...base, sampling: pending })).toBeNull();
    const done = { ...pending, status: "approved" as const };
    expect(lib.samplingOf({ ...base, sampling: done })).toBe(done);
    expect(lib.samplingOf({ ...base, status: "answered" })).toBeNull();
    expect(lib.samplingKind("video/quicktime")).toBe("video");
    expect(lib.samplingKind("image/heic")).toBe("photo");
    expect(lib.samplingKind("application/pdf")).toBeNull();
    const s = lib.openSampling(base.decidedAt, "u1");
    expect(lib.samplingCanUpload(s)).toBe(true);
    expect(lib.samplingCanSubmit(s)).toBe(false);
    expect(lib.samplingTurn(s)).toBe("supplier");
    expect(lib.samplingTurn({ ...s, status: "submitted" })).toBe("wellmix");
    expect(lib.samplingTurn({ ...s, status: "approved" })).toBeNull();
  });
});

describe("amostragem da solicitação ao fornecedor", () => {
  it("o responsável envia fotos e vídeos; a Wellmix reprova e depois aprova", async () => {
    const request = await approvedRequest();
    await svc.answerSupplierRequest(supplierA, request.id, {
      canDo: "yes",
      price: 1.1,
      currency: "USD",
      moq: 1000,
      leadTimeDays: 30,
      note: null,
    });
    // A amostragem corre durante a cotação, antes da decisão (a aprovação
    // a fecha, dono, 10/12/2026).

    // Só o responsável envia; outro fornecedor não vê; tipo errado recusa.
    await expect(
      sampling.addSamplingFile(admin, request.id, {
        file: photo(),
        uploadedFileId: null,
      }),
    ).rejects.toThrow("sampling_supplier_only");
    await expect(
      sampling.addSamplingFile(supplierB, request.id, {
        file: photo(),
        uploadedFileId: null,
      }),
    ).rejects.toThrow("not_found");
    await expect(
      sampling.addSamplingFile(supplierA, request.id, {
        file: new File([new Uint8Array([1])], "x.pdf", {
          type: "application/pdf",
        }),
        uploadedFileId: null,
      }),
    ).rejects.toThrow("sampling_file_type");
    // Sem arquivo não envia.
    await expect(
      sampling.submitSampling(supplierA, request.id, null),
    ).rejects.toThrow("sampling_file_missing");

    await sampling.addSamplingFile(supplierA, request.id, {
      file: photo(),
      uploadedFileId: null,
    });
    const withVideo = await sampling.addSamplingFile(supplierA, request.id, {
      file: video(),
      uploadedFileId: null,
    });
    expect(withVideo.sampling!.files.map((f) => f.kind)).toEqual([
      "photo",
      "video",
    ]);
    // O arquivo abre para a Wellmix e o responsável; outro fornecedor, não.
    const doc = (await getStore().get(
      "documents",
      withVideo.sampling!.files[1].documentId,
    ))!;
    expect(doc.supplierRequestId).toBe(request.id);
    expect(await canAccessDocument(admin, doc)).toBe(true);
    expect(await canAccessDocument(supplierA, doc)).toBe(true);
    expect(await canAccessDocument(supplierB, doc)).toBe(false);
    // Tira um arquivo antes de enviar.
    const removed = await sampling.removeSamplingFile(
      supplierA,
      request.id,
      withVideo.sampling!.files[0].documentId,
    );
    expect(removed.sampling!.files).toHaveLength(1);

    // A Wellmix não valida antes do envio.
    await expect(
      sampling.reviewSampling(admin, request.id, "approve", null),
    ).rejects.toThrow("sampling_not_submitted");
    const submitted = await sampling.submitSampling(
      supplierA,
      request.id,
      "Amostra do lote piloto",
    );
    expect(submitted.sampling!.status).toBe("submitted");
    // Enviada: não aceita arquivo; a Wellmix valida na consulta.
    await expect(
      sampling.addSamplingFile(supplierA, request.id, {
        file: photo(),
        uploadedFileId: null,
      }),
    ).rejects.toThrow("sampling_closed");
    // O fornecedor não valida; reprovar pede o motivo.
    await expect(
      sampling.reviewSampling(supplierA, request.id, "approve", null),
    ).rejects.toThrow("not_found");
    await expect(
      sampling.reviewSampling(admin, request.id, "reject", "  "),
    ).rejects.toThrow("sampling_reason_required");

    const rejected = await sampling.reviewSampling(
      admin,
      request.id,
      "reject",
      "Mostrar a alça de perto",
    );
    expect(rejected.sampling).toMatchObject({ status: "rejected", round: 2 });
    // Nova rodada: os arquivos da anterior ficam guardados, fora do envio.
    expect(lib.samplingRoundFiles(rejected.sampling!)).toEqual([]);
    await sampling.addSamplingFile(supplierA, request.id, {
      file: photo("alca.png"),
      uploadedFileId: null,
    });
    await sampling.submitSampling(supplierA, request.id, null);
    const ok = await sampling.reviewSampling(
      admin,
      request.id,
      "approve",
      null,
    );
    expect(ok.sampling).toMatchObject({ status: "approved", round: 2 });
    expect(ok.sampling!.files.map((f) => f.round)).toEqual([1, 2]);
    expect(ok.sampling!.history.map((e) => e.kind)).toEqual([
      "submit",
      "reject",
      "submit",
      "approve",
    ]);
    // Linha do tempo com os passos da amostragem.
    expect(
      requestTimeline(ok)
        .filter((e) => e.kind === "sampling")
        .map((e) => e.outcome),
    ).toEqual(["submit", "reject", "submit", "approve"]);
    // Aprovada: sai das pendências dos dois lados.
    expect(
      (await pendingTasksFor(supplierA)).some(
        (t) => t.kind === "sampling" && t.link.includes(request.id),
      ),
    ).toBe(false);
    expect(
      (await pendingTasksFor(admin)).some(
        (t) => t.kind === "sampling_validate" && t.link.includes(request.id),
      ),
    ).toBe(false);
  });
});

describe("prazo e bloqueio da amostragem (decisões do dono, 12/11/2026)", () => {
  it("prazo de 1 dia desde a abertura ou a última reprovação", () => {
    const s = lib.openSampling("2026-11-12T10:00:00.000Z", "u1");
    expect(lib.samplingDueAt(s)).toBe("2026-11-13T10:00:00.000Z");
    expect(lib.samplingDueAt(s, 3)).toBe("2026-11-15T10:00:00.000Z");
    expect(lib.samplingLate(s, 1, new Date("2026-11-13T09:59:00Z"))).toBe(
      false,
    );
    expect(lib.samplingLate(s, 1, new Date("2026-11-13T10:01:00Z"))).toBe(true);
    // Enviada: a vez é da Wellmix, sem prazo para o responsável.
    expect(lib.samplingDueAt({ ...s, status: "submitted" })).toBeNull();
    // Reprovada: o prazo recomeça na reprovação.
    const rejected = {
      ...s,
      status: "rejected" as const,
      round: 2,
      history: [
        ...s.history,
        {
          id: "r",
          at: "2026-11-14T08:00:00.000Z",
          kind: "reject" as const,
          side: "wellmix" as const,
          byUserId: "u1",
          round: 1,
        },
      ],
    };
    expect(lib.samplingDueAt(rejected)).toBe("2026-11-15T08:00:00.000Z");
  });

  it("aprovada, nada espera a amostra e a amostragem fecha (dono, 10/12/2026)", async () => {
    const product = await import("@/lib/services/supplier-request-product");
    const po = await import("@/lib/services/purchase-order");
    const request = await approvedRequest();
    await svc.answerSupplierRequest(supplierA, request.id, {
      canDo: "yes",
      price: 1.1,
      currency: "USD",
      moq: 1000,
      leadTimeDays: 30,
      note: null,
    });
    await svc.decideSupplierRequest(admin, request.id, "approved", null);
    const line = (
      await getStore().list("product_lines", { filter: { active: true } })
    )[0];
    // Cadastro com a amostra pendente (dono, 10/12/2026).
    await product.createProductFromRequest(admin, request.id, {
      name: "Caneca amostra",
      lineId: line.id,
      itemIds: [request.bookingItemId],
    });
    const isCandidate = async () =>
      ((await po.listPurchaseCandidates(admin)) ?? []).some((g) =>
        g.candidates.some((c) => c.request.id === request.id),
      );
    // Aprovada: o pedido de compra também não espera (dono, 10/12/2026).
    expect(await isCandidate()).toBe(true);

    // A aprovação fechou a amostragem: nem prazo nem aviso de atraso, e o
    // fornecedor não envia mais.
    const later = new Date(Date.now() + 2 * 86_400_000);
    await sampling.notifyLateSampling(later);
    const stored = (await getStore().get("supplier_requests", request.id))!;
    expect(stored.sampling?.lateNotifiedAt ?? null).toBeNull();
    expect(lib.supplierRequestTurn(stored)).toBeNull();
    await expect(
      sampling.addSamplingFile(supplierA, request.id, {
        file: photo(),
        uploadedFileId: null,
      }),
    ).rejects.toThrow("sampling_not_open");
  });
});

describe("amostragem desde o começo da cotação do item (dono, 22/11/2026)", () => {
  it("o fornecedor adianta a amostra antes da decisão; a aprovação não a desfaz", async () => {
    const request = await approvedRequest(); // aberta, ainda sem decisão
    expect(request.status).toBe("open");
    // Em andamento, ele já pode enviar; as travas seguem pela aprovação.
    const { samplingFor, samplingOf } =
      await import("@/lib/supplier-request-sampling");
    expect(samplingOf(request)).toBeNull();
    expect(samplingFor(request)).toMatchObject({ status: "pending", round: 1 });
    await sampling.addSamplingFile(supplierA, request.id, {
      file: photo(),
      uploadedFileId: null,
    });
    await sampling.submitSampling(supplierA, request.id, "Adiantada");
    // A Wellmix valida antes mesmo de decidir a solicitação.
    await sampling.reviewSampling(admin, request.id, "approve", null);
    await svc.answerSupplierRequest(supplierA, request.id, {
      canDo: "yes",
      price: 1.1,
      currency: "USD",
      moq: 1000,
      leadTimeDays: 30,
      note: null,
    });
    const approved = await svc.decideSupplierRequest(
      admin,
      request.id,
      "approved",
      null,
    );
    // Aprovada a solicitação, a amostra já aprovada continua valendo.
    expect(approved.sampling).toMatchObject({ status: "approved", round: 1 });
    expect(approved.sampling!.files).toHaveLength(1);
  });

  it("a pendente adiantada recomeça o prazo na aprovação, com os arquivos", async () => {
    const { samplingOnApproval } =
      await import("@/lib/supplier-request-sampling");
    const early = {
      status: "pending" as const,
      round: 1,
      openedAt: "2026-11-01T00:00:00.000Z",
      files: [
        {
          documentId: "d1",
          fileName: "a.png",
          mime: "image/png",
          kind: "photo" as const,
          round: 1,
          at: "2026-11-02T00:00:00.000Z",
          byUserId: "u1",
        },
      ],
      history: [],
    };
    const after = samplingOnApproval(early, "2026-11-10T00:00:00.000Z", "w1");
    expect(after.openedAt).toBe("2026-11-10T00:00:00.000Z");
    expect(after.files).toHaveLength(1);
    expect(
      samplingOnApproval(null, "2026-11-10T00:00:00.000Z", "w1"),
    ).toMatchObject({ status: "pending", files: [] });
  });

  it("recusada ou cancelada: sem amostragem", async () => {
    const request = await approvedRequest();
    await svc.decideSupplierRequest(admin, request.id, "cancelled", null);
    await expect(
      sampling.addSamplingFile(supplierA, request.id, {
        file: photo(),
        uploadedFileId: null,
      }),
    ).rejects.toThrow("sampling_not_open");
  });
});

describe("de quem é a vez na cotação (dono, 24/11/2026)", () => {
  it("negociação primeiro; aprovada, a amostragem; nada depois da amostra aprovada", () => {
    const base = {
      status: "open" as const,
      negotiation: null,
      decidedAt: null,
      updatedAt: "2026-11-24T10:00:00.000Z",
      sampling: null,
      samplingNeed: "yes" as const,
    };
    const turn = lib.supplierRequestTurn;
    expect(turn(base)).toEqual({ party: "supplier", step: "supplier_answer" });
    expect(turn({ ...base, status: "answered" })).toEqual({
      party: "wellmix",
      step: "supplier_decide",
    });
    // Aprovada: a amostragem fecha (dono, 10/12/2026), nada fica com ninguém.
    const approved = {
      ...base,
      status: "approved" as const,
      decidedAt: "2026-11-24T18:03:56.889Z",
    };
    expect(turn(approved)).toBeNull();
    const s = lib.openSampling(approved.decidedAt, "w1");
    expect(turn({ ...approved, sampling: { ...s, status: "rejected" } })).toBe(
      null,
    );
    expect(turn({ ...approved, sampling: { ...s, status: "submitted" } })).toBe(
      null,
    );
    expect(turn({ ...approved, sampling: { ...s, status: "approved" } })).toBe(
      null,
    );
    // Em andamento, a negociação manda, mesmo com a amostra adiantada.
    expect(turn({ ...base, sampling: { ...s, status: "submitted" } })).toEqual({
      party: "supplier",
      step: "supplier_answer",
    });
    expect(turn({ ...base, status: "declined" })).toBeNull();
    expect(turn({ ...base, status: "cancelled" })).toBeNull();
  });

  it("a ação da vez leva ao lugar de agir, o mesmo das Pendências (dono, 24/11/2026)", () => {
    const href = lib.supplierRequestStepHref;
    // Responder ou decidir: a solicitação (o quadro da cotação).
    expect(href("sr-1", "supplier_answer")).toBe("/app/supplier-requests/sr-1");
    expect(href("sr-1", "supplier_decide")).toBe("/app/supplier-requests/sr-1");
    // Enviar ou validar a amostragem: o produto, no quadro da amostragem.
    expect(href("sr-1", "sampling_send")).toBe(
      "/app/supplier-requests/sr-1?view=item#amostragem",
    );
    expect(href("sr-1", "sampling_validate")).toBe(
      "/app/supplier-requests/sr-1?view=item#amostragem",
    );
    // Só os quatro passos da solicitação ao fornecedor.
    for (const key of [
      "supplier_answer",
      "supplier_decide",
      "sampling_send",
      "sampling_validate",
    ])
      expect(lib.isSupplierRequestStep(key)).toBe(true);
    for (const key of ["send", "confirm", "purchase_order", "order", "none"])
      expect(lib.isSupplierRequestStep(key)).toBe(false);
  });

  it("quem age: o fornecedor com os logins (o e-mail só para o administrador)", async () => {
    const { supplierRequestResponsibles } =
      await import("@/lib/services/supplier-request-turns");
    const users = await getStore().list("users");
    const operator = users.find((u) => u.email === "operador@wellmix.com")!;
    // Aberta: a vez é do fornecedor responder.
    const open = await approvedRequest();
    const options = {
      slaMinutes: 30,
      samplingDays: 1,
      translate: (key: string) => key,
    };
    const asAdmin = (
      await supplierRequestResponsibles(admin, [open], options)
    ).get(open.id)!;
    expect(asAdmin.party).toBe("supplier");
    expect(asAdmin.missing).toBeNull();
    expect(asAdmin.people.map((p) => p.login)).toContain(supplierA.email);
    // O operador vê o nome, sem o login; o fornecedor não recebe nada.
    const asOperator = (
      await supplierRequestResponsibles(operator, [open], options)
    ).get(open.id)!;
    expect(asOperator.people.length).toBeGreaterThan(0);
    expect(asOperator.people.every((p) => p.login === null)).toBe(true);
    expect(
      (await supplierRequestResponsibles(supplierA, [open], options)).size,
    ).toBe(0);
    // Respondida, a vez é da Wellmix (quem decide).
    const answered = await svc.answerSupplierRequest(supplierA, open.id, {
      canDo: "yes",
      price: 1.1,
      currency: "USD",
      moq: 1000,
      leadTimeDays: 30,
      note: null,
    });
    const decide = (
      await supplierRequestResponsibles(admin, [answered], options)
    ).get(open.id)!;
    expect(decide.party).toBe("wellmix");
    // Aprovada: a amostragem fecha e ninguém fica com a vez (dono, 10/12/2026).
    const approved = await svc.decideSupplierRequest(
      admin,
      open.id,
      "approved",
      null,
    );
    expect(lib.supplierRequestTurn(approved)).toBeNull();
  });
});

describe("Necessita amostragem (dono, 27/11/2026)", () => {
  const approved = {
    status: "approved" as const,
    decidedAt: "2026-11-27T10:00:00.000Z",
    updatedAt: "2026-11-27T10:00:00.000Z",
    createdAt: "2026-11-27T09:00:00.000Z",
    negotiation: null,
    sampling: null,
  };
  it("sem a marca (o padrão), não há amostragem e nada espera a amostra", () => {
    expect(lib.samplingRequired(approved)).toBe(false);
    expect(lib.samplingOf(approved)).toBeNull();
    expect(lib.samplingFor({ ...approved, status: "open" })).toBeNull();
    expect(lib.samplingApproved(approved)).toBe(true);
    expect(lib.supplierRequestTurn(approved)).toBeNull();
    const no = { ...approved, samplingNeed: "no" as const };
    expect(lib.samplingApproved(no)).toBe(true);
  });
  it("marcada, a amostragem abre; aprovada, nada espera a amostra (dono, 10/12/2026)", () => {
    const yes = { ...approved, samplingNeed: "yes" as const };
    expect(lib.samplingRequired(yes)).toBe(true);
    // Em cotação, a amostragem abre; aprovada, fecha.
    expect(lib.samplingFor({ ...yes, status: "open" })).toMatchObject({
      status: "pending",
    });
    expect(lib.samplingOf(yes)).toBeNull();
    expect(lib.samplingApproved(yes)).toBe(true);
    expect(lib.supplierRequestTurn(yes)).toBeNull();
  });
  it("a de antes da marca segue pedindo só se a amostra já andou", () => {
    const started = {
      ...approved,
      sampling: {
        ...lib.openSampling(approved.decidedAt, "w1"),
        status: "submitted" as const,
      },
    };
    expect(lib.samplingRequired(started)).toBe(true);
    expect(lib.samplingApproved(started)).toBe(true);
    // A dispensada da cotação não pede.
    expect(
      lib.samplingRequired({
        ...approved,
        sampling: {
          ...lib.openSampling(approved.decidedAt, "w1"),
          status: "approved" as const,
          skipped: true,
        },
      }),
    ).toBe(false);
  });
  it("a aprovação sem a marca não abre a amostragem", async () => {
    const request = await getStore().update(
      "supplier_requests",
      (await approvedRequest()).id,
      { samplingNeed: null },
    );
    await svc.answerSupplierRequest(supplierA, request.id, {
      canDo: "yes",
      price: 1.1,
      currency: "USD",
      moq: 1000,
      leadTimeDays: 30,
      note: null,
    });
    const done = await svc.decideSupplierRequest(
      admin,
      request.id,
      "approved",
      null,
    );
    expect(done.sampling ?? null).toBeNull();
    await expect(
      sampling.addSamplingFile(supplierA, request.id, {
        file: photo(),
        uploadedFileId: null,
      }),
    ).rejects.toThrow("sampling_not_open");
    // A Wellmix marca depois: aprovada, a amostragem não abre mais (dono,
    // 10/12/2026).
    const [marked] = await sampling.setSupplierRequestSamplingNeed(
      admin,
      request.id,
      true,
    );
    expect(marked.samplingNeed).toBe("yes");
    expect(marked.sampling ?? null).toBeNull();
    expect(lib.supplierRequestTurn(marked)).toBeNull();
    await expect(
      sampling.setSupplierRequestSamplingNeed(supplierA, request.id, false),
    ).rejects.toThrow();
  });
});
