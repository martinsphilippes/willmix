import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Reuniões com o Well (docs/MEETINGS.md): a IA organiza os pedidos ao vivo,
 * a revisão no fim decide item a item e o incluído entra no quadro da
 * Gestão do projeto no formato da plataforma.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { setSetting } = await import("@/lib/settings");
const { clock, BOARD_DEFAULTS } = await import("@/lib/meetings");
const { parseExtraction, planExtraction } = await import(
  "@/lib/meetings/extraction"
);
const board = await import("@/lib/meetings/board");
const { meetingSummary } = await import("@/lib/meetings/summary");
const svc = await import("@/lib/services/meetings");
type User = import("@/lib/db").User;
type Item = import("@/lib/db/schema").PmMeetingItem;

let admin: User;
beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
});

const item = (over: Partial<Item>): Item =>
  ({
    id: "i1",
    createdAt: "2026-12-07T12:00:00.000Z",
    updatedAt: "2026-12-07T12:00:00.000Z",
    meetingId: "m1",
    kind: "story",
    title: "Pedido",
    detail: null,
    quote: null,
    atSec: null,
    frente: null,
    priority: null,
    dueDate: null,
    targetActivityId: null,
    status: "suggested",
    decidedBy: null,
    decidedAt: null,
    rejectReason: null,
    answer: null,
    boardRef: null,
    editedBy: null,
    position: 1,
    ...over,
  }) as Item;

const ctx = {
  userId: "u1",
  nowIso: "2026-12-07T15:00:00.000Z",
  today: "2026-12-07",
  meetingId: "m1",
  meetingTitle: "Reunião com o Well 07/12",
};

/** As operações pelo mesmo caminho da resposta da IA. */
const ops = (raw: unknown[]) => parseExtraction({ ops: raw }).ops;

const stories = [
  { id: "PW-010", n: 10, titulo: "Tela do book", frente: "Book", status: "concluido" },
];

describe("organização pela IA", () => {
  it("lê a resposta e ignora a operação inválida sem perder as outras", () => {
    const { ops, invalid } = parseExtraction({
      ops: [
        { op: "create", kind: "story", title: "Filtro por loja" },
        { op: "create", kind: "nada", title: "x" },
        { op: "answer", id: "q1", answer: "Sim" },
      ],
    });
    expect(ops).toHaveLength(2);
    expect(invalid).toBe(1);
    expect(parseExtraction(null).ops).toEqual([]);
  });

  it("checklist sem história válida vira história; valores fora da lista caem", () => {
    const { creates } = planExtraction(
      ops([
        {
          op: "create",
          kind: "checklist",
          title: "Ajuste na tela do book",
          targetActivityId: "PW-010",
          frente: "Book",
          priority: "alta",
          dueDate: "2026-12-20",
        },
        {
          op: "create",
          kind: "checklist",
          title: "Ajuste sem destino",
          targetActivityId: "PW-999",
          frente: "Inventada",
          priority: "urgentíssima",
          dueDate: "amanhã",
        },
      ]),
      [],
      stories,
    );
    expect(creates[0]).toMatchObject({
      kind: "checklist",
      targetActivityId: "PW-010",
      priority: "alta",
      dueDate: "2026-12-20",
    });
    expect(creates[1]).toMatchObject({
      kind: "story",
      targetActivityId: null,
      frente: null,
      priority: null,
      dueDate: null,
    });
  });

  it("não mexe no item editado à mão nem no já decidido", () => {
    const items = [
      item({ id: "a" }),
      item({ id: "b", editedBy: "u1" }),
      item({ id: "c", status: "included" }),
      item({ id: "q", kind: "question" }),
    ];
    const { updates } = planExtraction(
      ops([
        { op: "update", id: "a", title: "Novo título" },
        { op: "update", id: "b", title: "Não" },
        { op: "drop", id: "c" },
        { op: "merge", id: "a", into: "a" },
        { op: "answer", id: "q", answer: "Em janeiro" },
      ]),
      items,
      stories,
    );
    expect(updates).toEqual([
      { id: "a", patch: { title: "Novo título" } },
      { id: "q", patch: { answer: "Em janeiro" } },
    ]);
  });

  it("juntar dois iguais descarta um, apontando para o outro", () => {
    const { updates } = planExtraction(
      ops([{ op: "merge", id: "a", into: "b" }]),
      [item({ id: "a" }), item({ id: "b" })],
      stories,
    );
    expect(updates[0].patch).toEqual({
      status: "discarded",
      rejectReason: "merged:b",
    });
  });
});

describe("escrita no quadro", () => {
  it("próximo PW e a fase em uso", () => {
    const acts = [
      { id: "PW-001", data: { n: 1, fase: "f2", status: "andamento" } },
      { id: "PW-007", data: { n: 7, fase: "f1", status: "concluido" } },
      { id: "PW-003", data: { n: 3, fase: "f2", status: "backlog" } },
    ];
    expect(board.nextActivityKey(acts)).toEqual({ id: "PW-008", n: 8 });
    expect(board.nextActivityKey([])).toEqual({ id: "PW-001", n: 1 });
    expect(board.currentPhase(acts)).toBe("f2");
    expect(board.currentPhase([])).toBe("f1");
  });

  it("história nova no Backlog com os padrões e a fala com o minuto", () => {
    const doc = board.storyDoc(
      item({ title: "Exportar Excel", quote: "quero baixar em Excel", atSec: 754 }),
      { id: "PW-008", n: 8 },
      "f2",
      ctx,
    );
    expect(doc).toMatchObject({
      id: "PW-008",
      status: "backlog",
      solicitante: BOARD_DEFAULTS.solicitante,
      responsavel: BOARD_DEFAULTS.responsavel,
      prioridade: "media",
      fase: "f2",
      tags: ["reunião 07/12"],
      prazo: "",
    });
    expect(String(doc.descricao)).toContain("(12:34): “quero baixar em Excel”");
    expect(String(doc.descricao)).toContain("Reunião com o Well 07/12");
  });

  it("ajuste numa história concluída volta para Em andamento", () => {
    const next = board.withChecklistItem(
      { status: "concluido", conclusao: "2026-12-01", etapas: [{ id: "x" }], ajustes: 1 },
      item({ kind: "checklist", title: "Mostrar o nº da loja" }),
      "it-1",
      ctx,
    );
    expect(next.status).toBe("andamento");
    expect(next.conclusao).toBe("");
    expect(next.ajustes).toBe(2);
    expect((next.etapas as unknown[]).length).toBe(2);
    const kept = board.withChecklistItem(
      { status: "afazer" },
      item({ kind: "checklist" }),
      "it-2",
      ctx,
    );
    expect(kept.status).toBe("afazer");
  });

  it("decisão e risco viram registros", () => {
    expect(board.registroDoc(item({ kind: "decision", id: "d-1" }), ctx).data).toMatchObject({
      tipo: "decisao",
      responsavel: "wellington",
      data: "2026-12-07",
    });
    expect(
      board.registroDoc(item({ kind: "risk", priority: "alta" }), ctx).data,
    ).toMatchObject({ tipo: "risco", impacto: "alto", status: "aberto" });
  });
});

describe("resumo e detalhes", () => {
  it("resumo separa o que entrou, o que não entrou (com motivo) e as dúvidas", () => {
    const text = meetingSummary(
      { title: "Reunião", startedAt: "2026-12-07T13:00:00.000Z", createdAt: "" },
      [
        item({ id: "1", title: "Filtro", status: "included", boardRef: "atividades:PW-008" }),
        item({ id: "2", title: "Relatório X", status: "rejected", rejectReason: "fora do escopo" }),
        item({ id: "3", title: "Ideia", status: "later" }),
        item({ id: "4", kind: "question", title: "Quando sobe?", answer: "Sexta" }),
        item({ id: "5", title: "Repetido", status: "discarded" }),
      ],
      [],
    );
    expect(text).toContain("Filtro (PW-008)");
    expect(text).toContain("Relatório X");
    expect(text).toContain("fora do escopo");
    expect(text).toContain("Ideia");
    expect(text).toContain("Sexta");
    expect(text).not.toContain("Repetido");
  });

  it("relógio da reunião e o silêncio que a transcrição inventa", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(754)).toBe("12:34");
    expect(clock(3725)).toBe("1:02:05");
    expect(clock(null)).toBe("");
    expect(svc.isNoise("Obrigado por assistir.")).toBe(true);
    expect(svc.isNoise(" ... ")).toBe(true);
    expect(svc.isNoise("Obrigado, agora o filtro de loja")).toBe(false);
  });
});

describe("fluxo da reunião (memória, IA mock)", () => {
  it("colar a transcrição, organizar, incluir no quadro e fechar com o resumo", async () => {
    await setSetting("aiMode", "MOCK");
    const store = getStore();
    const meeting = await svc.createMeeting(admin, {
      title: "Reunião com o Well 07/12",
      source: "paste",
    });
    expect(meeting.status).toBe("review");
    await svc.importTranscript(
      meeting,
      "Well: quero filtrar o book pela loja.\n\nWell: e exportar a seleção em Excel.",
    );
    for (let i = 0; i < 5; i++) {
      const r = await svc.runExtraction(meeting.id, { final: true });
      if (!r.ran || r.pending === 0) break;
    }
    const items = await svc.meetingItems(meeting.id);
    expect(items.length).toBeGreaterThan(0);
    const first = items[0];

    const before = await store.list("project_docs", {
      filter: { collection: "atividades" },
    });
    await svc.decideItem(admin, meeting, first, "included", null);
    const after = await store.list("project_docs", {
      filter: { collection: "atividades" },
    });
    expect(after.length).toBe(before.length + 1);
    const decided = (await svc.meetingItems(meeting.id)).find((i) => i.id === first.id)!;
    expect(decided.status).toBe("included");
    expect(decided.boardRef).toMatch(/^atividades:PW-\d{3}$/);
    expect(decided.decidedBy).toBe(admin.id);

    // Incluir de novo não duplica.
    await expect(svc.decideItem(admin, meeting, decided, "included", null)).rejects.toThrow(
      "already_on_board",
    );
    expect(
      (await store.list("project_docs", { filter: { collection: "atividades" } })).length,
    ).toBe(after.length);

    const fresh = (await store.get("pm_meetings", meeting.id))!;
    await svc.closeMeeting(admin, fresh);
    const closed = (await store.get("pm_meetings", meeting.id))!;
    expect(closed.status).toBe("done");
    expect(closed.summary).toContain(decided.title);
    const rest = (await svc.meetingItems(meeting.id)).filter(
      (i) => i.id !== first.id && i.kind !== "question" && i.status !== "discarded",
    );
    for (const i of rest) expect(i.status).toBe("later");
  });
});
