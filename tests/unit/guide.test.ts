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
