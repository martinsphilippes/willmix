import { describe, expect, it } from "vitest";
import { TRAINING_COURSE_IDS, trainingRoleCourses } from "@/lib/training";
import {
  TRAINING_GATE_PATHS,
  trainingCoursesForPath,
  trainingGateApplies,
  trainingLockFor,
} from "@/lib/training-gate";
import { translator } from "@/i18n";

/* Telas liberadas pelo treinamento (dono, 20/12/2026; docs/TRAINING.md, seção 8). */

const lens = (courses: string[], done: string[] = []) => ({
  courses: courses as never,
  done: new Set(done),
});

describe("telas liberadas pelo treinamento", () => {
  it("vale só com o treinamento liberado e a chave ligada, nunca para o administrador", () => {
    expect(trainingGateApplies({ role: "operator" }, true, true)).toBe(true);
    expect(trainingGateApplies({ role: "operator" }, false, true)).toBe(false);
    expect(trainingGateApplies({ role: "operator" }, true, false)).toBe(false);
    expect(trainingGateApplies({ role: "admin" }, true, true)).toBe(false);
  });

  it("início, Treinamento, senha, Pendências e mensagens ficam sempre abertos", () => {
    const l = lens(["boas-vindas", "fornecedor"]);
    for (const path of [
      "/app",
      "/app/training",
      "/app/training?locked=fornecedor",
      "/app/password",
      "/app/tasks",
      "/app/messages",
      "/app/notifications",
      "/login",
    ])
      expect(trainingLockFor(l, path)).toBeNull();
  });

  it("toda tela pede as boas-vindas primeiro", () => {
    const courses = trainingRoleCourses({ role: "customer" }, new Set());
    expect(trainingLockFor(lens(courses), "/app/explore")).toBe("boas-vindas");
    expect(
      trainingLockFor(lens(courses, ["boas-vindas"]), "/app/explore"),
    ).toBeNull();
  });

  it("a equipe abre o Book e a Consulta com o curso Equipe; o Cadastrar produto com o dele", () => {
    const courses = trainingRoleCourses(
      { role: "operator" },
      new Set(["booking", "productRegistration"]),
    );
    const l = lens(courses, ["boas-vindas", "cadastro"]);
    expect(trainingLockFor(l, "/app/booking/selection")).toBe("equipe");
    expect(trainingLockFor(l, "/app/supplier-requests/abc?view=item")).toBe(
      "equipe",
    );
    expect(trainingLockFor(l, "/app/product-registration")).toBeNull();
    // Tela sem curso próprio: só as boas-vindas.
    expect(trainingLockFor(l, "/app/orders")).toBeNull();
    expect(trainingCoursesForPath(courses, "/app/booking")).toEqual([
      "boas-vindas",
      "equipe",
    ]);
  });

  it("o fornecedor abre as telas dele só com o curso do fornecedor", () => {
    const courses = trainingRoleCourses({ role: "supplier" }, new Set());
    expect(trainingLockFor(lens(courses, ["boas-vindas"]), "/app/orders")).toBe(
      "fornecedor",
    );
    expect(
      trainingLockFor(
        lens(courses, ["boas-vindas", "fornecedor"]),
        "/app/orders",
      ),
    ).toBeNull();
  });

  it("o despachante: Mesa do NCM com o curso dele; Usuários da empresa só com o curso do master", () => {
    const broker = trainingRoleCourses({ role: "broker" }, new Set(), true);
    const l = lens(broker, ["boas-vindas"]);
    expect(trainingLockFor(l, "/app/ncm-items")).toBe("despachante");
    expect(trainingLockFor(l, "/app/company-users")).toBe("usuarios-empresa");
    expect(trainingLockFor(l, "/app/containers")).toBeNull();
  });

  it("curso liberado a mais não trava: só o curso do papel conta", () => {
    // Compradora com o curso do fornecedor liberado a mais: a lente só leva
    // os cursos do papel, então as telas dela não pedem o do fornecedor.
    const courses = trainingRoleCourses({ role: "operator" }, new Set());
    expect(courses).not.toContain("fornecedor");
    expect(
      trainingLockFor(lens(courses, ["boas-vindas"]), "/app/orders"),
    ).toBeNull();
  });

  it("todo curso tem as telas e o título nas três línguas", () => {
    for (const c of TRAINING_COURSE_IDS) {
      expect(TRAINING_GATE_PATHS[c].length).toBeGreaterThan(0);
      for (const locale of ["pt", "en", "zh"] as const) {
        const t = translator(locale);
        expect(t(`training.course.${c}.title` as never)).not.toBe(
          `training.course.${c}.title`,
        );
        expect(t("training.gate.menuTip", { course: "X" })).toContain("X");
      }
    }
  });
});
