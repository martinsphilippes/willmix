import { describe, expect, it } from "vitest";
import {
  canUseGuide,
  examLockActive,
  GUIDE_EMAILS,
  guideCourseHref,
  guideDocRef,
  guideMessages,
  guideProfileOf,
  isGuideOwner,
} from "@/lib/guide";
import { withExamWatch, EXAM_WATCH_SCRIPT } from "@/lib/guide/exam-watch";
import { GUIDE_SHIM, withGuideBridge } from "@/lib/guide/shim";
import { GUIA_HTML } from "@/lib/guide/guia-html";
import { pt, en, zh } from "@/i18n/modules/guide";

/* Guia Wellmix no portal (dono, 15/12/2026; docs/GUIDE.md). */

describe("quem usa o Guia", () => {
  it("administradores, os logins do Well e a Maria Luiza", () => {
    expect(canUseGuide({ role: "admin", email: "x@y.com" })).toBe(true);
    expect(
      canUseGuide({ role: "operator", email: "well@wellmix.com.br" }),
    ).toBe(true);
    expect(
      canUseGuide({ role: "operator", email: "well_wellmix@wellmix.com" }),
    ).toBe(true);
    expect(
      canUseGuide({
        role: "operator",
        email: "MariaLuiza.Wensel@wellmix.com.br",
      }),
    ).toBe(true);
    expect(GUIDE_EMAILS).toContain("marialuiza.wensel@wellmix.com.br");
    expect(
      canUseGuide({
        role: "operator",
        email: "Cesar.Antonello@wellmix.com.br",
      }),
    ).toBe(true);
  });
  it("mais ninguém", () => {
    expect(
      canUseGuide({ role: "operator", email: "outra@wellmix.com.br" }),
    ).toBe(false);
    expect(canUseGuide({ role: "supplier", email: "f@china.cn" })).toBe(false);
    expect(canUseGuide(null)).toBe(false);
  });
  it("ensinam o Guia só os administradores e o Well", () => {
    expect(isGuideOwner({ role: "admin" })).toBe(true);
    expect(
      isGuideOwner({ role: "operator", email: "well@wellmix.com.br" }),
    ).toBe(true);
    expect(
      isGuideOwner({
        role: "operator",
        email: "marialuiza.wensel@wellmix.com.br",
      }),
    ).toBe(false);
  });
  it("perfil sugerido pelo papel", () => {
    expect(guideProfileOf({ role: "admin" })).toBe("admin");
    expect(guideProfileOf({ role: "operator" })).toBe("equipe");
    expect(guideProfileOf({ role: "supplier" })).toBe("fornecedor");
    expect(guideProfileOf({ role: "broker" })).toBe("despachante");
  });
});

describe("banco do Guia", () => {
  it("lições e configuração são compartilhadas", () => {
    expect(guideDocRef("licoes/abc", "u1")).toEqual({
      collection: "guia-licoes",
      docId: "abc",
      scope: "shared",
    });
    expect(guideDocRef("config/geral", "u1")?.scope).toBe("shared");
  });
  it("as conversas são só do próprio login", () => {
    expect(guideDocRef("data/users/u1/c-x1", "u1")).toEqual({
      collection: "guia-conv",
      docId: "u1.c-x1",
      scope: "own",
    });
    expect(guideDocRef("data/users/u2/c-x1", "u1")).toBeNull();
    expect(guideDocRef("data/users/u1/../x", "u1")).toBeNull();
    expect(guideDocRef("outra/coisa", "u1")).toBeNull();
  });
});

describe("prova final", () => {
  it("a trava vale até o horário gravado", () => {
    const now = Date.parse("2026-12-15T12:00:00Z");
    expect(examLockActive("2026-12-15T12:00:30Z", now)).toBe(true);
    expect(examLockActive("2026-12-15T11:59:59Z", now)).toBe(false);
    expect(examLockActive(undefined, now)).toBe(false);
  });
  it("a página do player ganha o vigia antes do </body>", () => {
    const html = withExamWatch("<html><body><p>x</p></body></html>");
    expect(html).toContain(EXAM_WATCH_SCRIPT);
    expect(html.indexOf("wmGuideExam")).toBeLessThan(html.indexOf("</body>"));
    expect(EXAM_WATCH_SCRIPT).toContain("/api/guide/exam");
    expect(EXAM_WATCH_SCRIPT).toContain('getElementById("aba-video")');
  });
});

describe("a IA do Guia", () => {
  it("junta mensagens seguidas do mesmo lado e marca o cache nas regras", () => {
    const out = guideMessages([
      { role: "user", content: "regras" },
      { role: "user", content: "pergunta" },
      { role: "assistant", content: "resposta" },
      {
        role: "user",
        content: [{ type: "tool_result", tool_use_id: "1", content: "x" }],
      },
    ]);
    expect(out.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    const first = out[0].content as Array<Record<string, unknown>>;
    expect(first[0]).toMatchObject({
      type: "text",
      text: "regras\n\npergunta",
      cache_control: { type: "ephemeral" },
    });
  });
  it("o curso abre no Treinamento do Portal", () => {
    expect(guideCourseHref("equipe")).toBe("/app/training?course=equipe");
    expect(guideCourseHref("fornecedor-zh")).toBe(
      "/app/training?course=fornecedor&lang=zh",
    );
  });
});

describe("a página do Guia", () => {
  it("leva a ponte antes do script do Guia", () => {
    const html = withGuideBridge(GUIA_HTML, {
      userId: "u1",
      owner: true,
      perfil: "admin",
    });
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html.indexOf(GUIDE_SHIM)).toBeLessThan(html.indexOf("const PORTAL"));
    expect(html).toContain('"userId":"u1"');
  });
  it("o Guia tem o botão de verificar as fontes e o aviso da prova", () => {
    expect(GUIA_HTML).toContain("Verificar as fontes");
    expect(GUIA_HTML).toContain("exam_lock");
    expect(GUIA_HTML).toContain("conhecimento/docs.json");
  });
  it("textos nas três línguas", () => {
    expect(Object.keys(en)).toEqual(Object.keys(pt));
    expect(Object.keys(zh)).toEqual(Object.keys(pt));
  });
});

/* Chat do balão (dono, 16/12/2026; docs/GUIDE.md, "Chat do balão"). */
describe("chat do balão", () => {
  it("busca na base pelos termos, sem acento e no plural", async () => {
    const { buildGuideIndex, searchGuide } = await import("@/lib/guide/search");
    const index = buildGuideIndex([
      {
        id: "a",
        fonte: "A",
        titulo: "Entrega",
        tipo: "doc",
        texto: "Canal vermelho pausa o pedido.",
      },
      {
        id: "b",
        fonte: "B",
        titulo: "Book",
        tipo: "doc",
        texto: "Importação de books pela planilha.",
      },
      {
        id: "c",
        fonte: "C",
        titulo: "Curso",
        tipo: "treinamento",
        texto: "Importar o book no módulo 2.",
        curso: "equipe",
        atual: true,
      },
    ]);
    const hits = searchGuide(index, "importacao book", { course: "equipe" });
    expect(hits.map((i) => index.chunks[i].id)).toEqual(
      expect.arrayContaining(["b", "c"]),
    );
    expect(hits.map((i) => index.chunks[i].id)).not.toContain("a");
  });
  it("separa a linha de fontes da resposta", async () => {
    const { splitSources } = await import("@/lib/guide/chat");
    expect(splitSources("Resposta.\n\n[[fontes: x1, x2, x1]]")).toEqual({
      text: "Resposta.",
      ids: ["x1", "x2"],
    });
    expect(splitSources("Só texto.")).toEqual({ text: "Só texto.", ids: [] });
    expect(splitSources("Sem base.\n[[fontes: ]]").ids).toEqual([]);
  });
  it("links só para o portal ou https", async () => {
    const { safeGuideHref } = await import("@/lib/guide/chat");
    expect(safeGuideHref("/app/tasks")).toBe("/app/tasks");
    expect(safeGuideHref("/app/training?course=equipe")).toBe(
      "/app/training?course=equipe",
    );
    expect(safeGuideHref("javascript:alert(1)")).toBeNull();
    expect(safeGuideHref("//evil.com")).toBeNull();
    expect(safeGuideHref("https://claude.ai/x")).toBe("https://claude.ai/x");
  });
  it("o curso de cada papel", async () => {
    const { guideCourseOf } = await import("@/lib/guide/chat");
    expect(guideCourseOf("supplier")).toBe("fornecedor");
    expect(guideCourseOf("operator")).toBe("equipe");
    expect(guideCourseOf("admin")).toBeNull();
  });
  it("a tela aberta pelo item do menu mais comprido", async () => {
    const { currentScreen, taskLines } =
      await import("@/lib/services/guide-context");
    const menu = [
      { href: "/app", label: "Torre" },
      { href: "/app/booking", label: "Books" },
      { href: "/app/booking/selection", label: "Seleção de itens" },
    ];
    expect(currentScreen(menu, "/app/booking/selection")?.label).toBe(
      "Seleção de itens",
    );
    expect(currentScreen(menu, "/app/booking/123")?.label).toBe("Books");
    expect(currentScreen(menu, "/app")?.label).toBe("Torre");
    const lines = taskLines([
      {
        title: "B",
        detail: "",
        link: "/b",
        dueAt: null,
        overdue: false,
        daysLeft: null,
      },
      {
        title: "A",
        detail: "x",
        link: "/a",
        dueAt: "2026-12-01T12:00:00Z",
        overdue: true,
        daysLeft: -3,
      },
    ] as never);
    expect(lines[0]).toContain("ATRASADA");
    expect(lines[0]).toContain("/a");
  });
});

/* Modelo do chat (dono, 16/12/2026): Opus, Sonnet ou Haiku 5.5. */
describe("modelo do chat do balão", () => {
  it("os três modelos, o Sonnet por padrão e o nome curto do que respondeu", async () => {
    const { GUIDE_CHAT_DEFAULT_MODEL, isGuideModel, shortGuideModel } =
      await import("@/lib/guide/chat");
    expect(GUIDE_CHAT_DEFAULT_MODEL).toBe("claude-sonnet-5-5");
    expect(isGuideModel("claude-haiku-5-5")).toBe(true);
    expect(isGuideModel("claude-opus-5-5")).toBe(true);
    expect(isGuideModel("gpt-4")).toBe(false);
    expect(shortGuideModel("claude-haiku-5-5")).toBe("claude-haiku-5-5");
    expect(shortGuideModel("anthropic/claude-haiku-5.5")).toBe(
      "claude-haiku-5-5",
    );
    expect(shortGuideModel("outro")).toBeNull();
  });
  it("o nome de cada modelo nos três idiomas", () => {
    for (const dict of [pt, en, zh])
      for (const k of ["opus", "sonnet", "haiku"])
        expect(dict[`guide.chat.model.${k}` as keyof typeof pt]).toBeTruthy();
  });
});

/* Balão arrastável (dono, 23/12/2026). */
describe("arrastar o balão", () => {
  it("o deslocamento prende o botão e o painel juntos dentro da tela", async () => {
    const { clampGuideOffset, parseGuideOffset } =
      await import("@/lib/guide/drag");
    const view = { width: 1000, height: 800 };
    // Botão no canto de baixo à direita e o painel acima dele.
    const button = { left: 936, top: 700, right: 988, bottom: 752 };
    const panel = { left: 600, top: 100, right: 984, bottom: 650 };
    // Para a esquerda e para cima à vontade, até a borda.
    expect(
      clampGuideOffset({ x: -300, y: -50 }, [button, panel], view),
    ).toEqual({
      x: -300,
      y: -50,
    });
    // O painel não passa do alto nem da esquerda.
    expect(
      clampGuideOffset({ x: -900, y: -500 }, [button, panel], view),
    ).toEqual({ x: -592, y: -92 });
    // O botão sozinho (painel fechado) vai mais alto.
    expect(clampGuideOffset({ x: 0, y: -900 }, [button], view)).toEqual({
      x: 0,
      y: -692,
    });
    // Nada para a direita nem para baixo além da borda.
    expect(clampGuideOffset({ x: 50, y: 60 }, [button], view)).toEqual({
      x: 4,
      y: 40,
    });
    expect(parseGuideOffset('{"x":-10,"y":-20}')).toEqual({ x: -10, y: -20 });
    expect(parseGuideOffset("lixo")).toEqual({ x: 0, y: 0 });
    expect(parseGuideOffset(null)).toEqual({ x: 0, y: 0 });
  });
});
