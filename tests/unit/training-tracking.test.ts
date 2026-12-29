import { describe, expect, it } from "vitest";
import { translator } from "@/i18n";
import {
  canOpenTrainingFiles,
  parseTrainingGrants,
  TRAINING_CATALOG,
  TRAINING_COURSE_IDS,
  TRAINING_GRANT_COURSES,
  TRAINING_MASTER_COURSE,
  trainingAccessFor,
  trainingCoursesFor,
  trainingLangFor,
  trainingRoleCourses,
  trainingPanelScope,
} from "@/lib/training";
import {
  applyTrainingEvent,
  emptyTrainingProgress,
  summarizeTraining,
  trainingEventSchema,
  trainingJustFailed,
  trainingPlayerState,
  type TrainingEvent,
} from "@/lib/training-progress";
import {
  filterTrainingPanel,
  trainingModuleLines,
  trainingPanelStats,
} from "@/lib/training-panel";

/*
 * Treinamento por login (dono, 15/12/2026; docs/TRAINING.md, seção 7): cada
 * login com o curso dele, o liberado a mais pelos administradores e pelo
 * Well, o andamento gravado pelo player e o painel de acompanhamento.
 */

const screens = (...list: string[]) => new Set(list);
const op = (functions: string[] = []) => ({
  id: "u-op",
  role: "operator" as const,
  email: "op@wellmix.com",
  functions,
});

describe("curso de cada login", () => {
  it("o catálogo tem os seis cursos, as boas-vindas primeiro, sem repetir", () => {
    expect([...TRAINING_COURSE_IDS]).toEqual([
      "boas-vindas",
      "usuarios-empresa",
      "equipe",
      "cadastro",
      "fornecedor",
      "despachante",
    ]);
    expect(TRAINING_CATALOG.map((c) => c.id)).toEqual([...TRAINING_COURSE_IDS]);
  });

  it("Usuários da empresa: só o master da empresa, e fora da liberação a mais", () => {
    // O login comum do fornecedor e do despachante não vê o curso.
    expect(trainingRoleCourses({ role: "supplier" }, screens())).not.toContain(
      TRAINING_MASTER_COURSE,
    );
    // O master vê, logo depois das boas-vindas.
    expect(trainingRoleCourses({ role: "supplier" }, screens(), true)).toEqual([
      "boas-vindas",
      "usuarios-empresa",
      "fornecedor",
    ]);
    expect(trainingRoleCourses({ role: "broker" }, screens(), true)).toEqual([
      "boas-vindas",
      "usuarios-empresa",
      "despachante",
    ]);
    const user = { id: "u1", role: "supplier" as const, email: "a@b.c" };
    expect(
      trainingAccessFor(user, screens(), true, undefined, true).courses,
    ).toContain(TRAINING_MASTER_COURSE);
    expect(
      trainingAccessFor(user, screens(), true, undefined, false).courses,
    ).not.toContain(TRAINING_MASTER_COURSE);
    // Antes da liberação, nem o master vê.
    expect(
      trainingAccessFor(user, screens(), false, undefined, true).courses,
    ).toEqual([]);
    // Não entra na liberação de cursos a mais: o que vier gravado é ignorado.
    expect(TRAINING_GRANT_COURSES).not.toContain(TRAINING_MASTER_COURSE);
    const grants = parseTrainingGrants({
      users: { u1: ["usuarios-empresa", "equipe"] },
      profiles: { "role:supplier": ["usuarios-empresa"] },
    });
    expect(grants.users.u1).toEqual(["equipe"]);
    expect(grants.profiles["role:supplier"]).toBeUndefined();
  });

  it("pelo papel e pelas telas", () => {
    expect(trainingRoleCourses({ role: "admin" }, screens())).toEqual([
      ...TRAINING_COURSE_IDS,
    ]);
    expect(
      trainingRoleCourses({ role: "operator" }, screens("booking")),
    ).toEqual(["boas-vindas", "equipe"]);
    expect(
      trainingRoleCourses({ role: "operator" }, screens("quotes")),
    ).toEqual(["boas-vindas", "equipe"]);
    expect(
      trainingRoleCourses(
        { role: "operator" },
        screens("booking", "productRegistration"),
      ),
    ).toEqual(["boas-vindas", "equipe", "cadastro"]);
    expect(
      trainingRoleCourses({ role: "operator" }, screens("productRegistration")),
    ).toEqual(["boas-vindas", "cadastro"]);
    expect(
      trainingRoleCourses({ role: "operator" }, screens("orders")),
    ).toEqual(["boas-vindas"]);
    expect(trainingRoleCourses({ role: "supplier" }, screens())).toEqual([
      "boas-vindas",
      "fornecedor",
    ]);
    expect(trainingRoleCourses({ role: "broker" }, screens())).toEqual([
      "boas-vindas",
      "despachante",
    ]);
    // As boas-vindas ao portal são de todo login, também do cliente.
    expect(trainingRoleCourses({ role: "customer" }, screens())).toEqual([
      "boas-vindas",
    ]);
  });

  it("o liberado a mais para a pessoa e para o perfil, na ordem do catálogo", () => {
    const grants = parseTrainingGrants({
      users: { "u-op": ["despachante"], x: ["nada"] },
      profiles: {
        "fn:planner": ["fornecedor"],
        "role:customer": ["fornecedor"],
      },
    });
    expect(grants.users).toEqual({ "u-op": ["despachante"] });
    expect(
      trainingCoursesFor(op(["planner"]), screens("booking"), grants),
    ).toEqual(["boas-vindas", "equipe", "fornecedor", "despachante"]);
    expect(
      trainingCoursesFor({ id: "c1", role: "customer" }, screens(), grants),
    ).toEqual(["boas-vindas", "fornecedor"]);
    expect(parseTrainingGrants(null)).toEqual({ users: {}, profiles: {} });
    expect(parseTrainingGrants({ users: [] })).toEqual({
      users: {},
      profiles: {},
    });
  });

  it("antes da liberação, só os administradores e o Well; depois, cada um o seu", () => {
    const supplier = {
      id: "s1",
      role: "supplier" as const,
      email: "supplier.a@china.com",
    };
    expect(trainingAccessFor(supplier, screens(), false).courses).toEqual([]);
    const released = trainingAccessFor(supplier, screens(), true);
    expect(released).toEqual({
      courses: ["boas-vindas", "fornecedor"],
      preview: false,
      panel: false,
      records: true,
      extra: [],
    });
    // Com a empresa no login, o painel do time só dela (dono, 18/12/2026).
    const team = trainingAccessFor(
      { ...supplier, partyId: "p-a" },
      screens(),
      true,
    );
    expect(team.panel).toBe(true);
    expect(team.panelParty).toBe("p-a");
    expect(
      trainingAccessFor({ ...supplier, partyId: "p-a" }, screens(), false)
        .panel,
    ).toBe(false);
    const rows = [
      { id: "1", partyId: "p-a" },
      { id: "2", partyId: "p-b" },
      { id: "3", partyId: null },
    ];
    expect(trainingPanelScope(rows, team).map((r) => r.id)).toEqual(["1"]);
    expect(trainingPanelScope(rows, released)).toEqual([]);
    const well = trainingAccessFor(
      { id: "w", role: "operator", email: "well@wellmix.com.br" },
      screens(),
      false,
    );
    expect(well.courses).toEqual([...TRAINING_COURSE_IDS]);
    expect(well.panel && well.preview && well.records).toBe(true);
    const admin = trainingAccessFor(
      { id: "a", role: "admin", email: "admin@wellmix.com" },
      screens(),
      false,
    );
    expect(admin.panel).toBe(true);
    expect(
      trainingPanelScope([{ partyId: "x" }, { partyId: null }], admin),
    ).toHaveLength(2);
    // Operador comum, liberado: o curso das telas dele, sem painel.
    const operator = trainingAccessFor(op(), screens("booking"), true);
    expect(operator.courses).toEqual(["boas-vindas", "equipe"]);
    expect(operator.panel).toBe(false);
    expect(trainingAccessFor(null, screens(), true).courses).toEqual([]);
  });

  it("o curso liberado a mais vem marcado como extra (dono, 15/12/2026)", () => {
    const buyer = { ...op(), id: "maria" };
    const grants = { users: { maria: ["fornecedor" as const] }, profiles: {} };
    const access = trainingAccessFor(
      buyer,
      screens("booking", "productRegistration"),
      true,
      grants,
    );
    expect(access.courses).toEqual([
      "boas-vindas",
      "equipe",
      "cadastro",
      "fornecedor",
    ]);
    expect(access.extra).toEqual(["fornecedor"]);
    // Administrador vê tudo, sem etiqueta.
    expect(
      trainingAccessFor(
        { id: "a", role: "admin", email: "admin@wellmix.com" },
        screens(),
        true,
        grants,
      ).extra,
    ).toEqual([]);
  });

  it("a visão por perfil vê o curso do perfil e não grava", () => {
    const lens = {
      id: "~profile-view",
      role: "supplier" as const,
      email: "visao@wellmix.com",
    };
    expect(trainingAccessFor(lens, screens(), false)).toEqual({
      courses: ["boas-vindas", "fornecedor"],
      preview: false,
      panel: false,
      records: false,
      extra: [],
    });
  });

  it("arquivos: só os cursos do login; a entrada com todos, só na prévia", () => {
    const supplier = trainingAccessFor(
      { id: "s1", role: "supplier", email: "s@x.com" },
      screens(),
      true,
    );
    expect(canOpenTrainingFiles(supplier, "fornecedor")).toBe(true);
    expect(canOpenTrainingFiles(supplier, "equipe")).toBe(false);
    expect(canOpenTrainingFiles(supplier, "inicio")).toBe(false);
    const admin = trainingAccessFor(
      { id: "a", role: "admin", email: "a@wellmix.com" },
      screens(),
      false,
    );
    expect(canOpenTrainingFiles(admin, "inicio")).toBe(true);
    expect(canOpenTrainingFiles(admin, "cliente")).toBe(false);
  });

  it("língua: chinês para quem usa o portal em chinês, só onde o curso tem", () => {
    expect(trainingLangFor("fornecedor", "zh")).toBe("zh");
    expect(trainingLangFor("fornecedor", "pt")).toBe("pt");
    expect(trainingLangFor("fornecedor", "zh", "pt")).toBe("pt");
    expect(trainingLangFor("equipe", "zh")).toBe("pt");
    expect(trainingLangFor("equipe", "pt", "zh")).toBe("pt");
  });
});

const T0 = "2026-12-15T10:00:00.000Z";
const at = (seconds: number) =>
  new Date(Date.parse(T0) + seconds * 1000).toISOString();
const outline = [
  {
    id: "1",
    title: "M1",
    final: false,
    duration: 100,
    practices: 2,
    passMark: 70,
  },
  {
    id: "2",
    title: "M2",
    final: false,
    duration: 200,
    practices: 0,
    passMark: 70,
  },
  {
    id: "F",
    title: "Final",
    final: true,
    duration: null,
    practices: 0,
    passMark: 70,
  },
];
const ev = (e: Partial<TrainingEvent>): TrainingEvent =>
  trainingEventSchema.parse({
    course: "fornecedor",
    lang: "pt",
    module: "1",
    type: "beat",
    ...e,
  });

describe("andamento gravado pelo player", () => {
  it("o corpo do POST passa pelo zod", () => {
    expect(
      trainingEventSchema.safeParse({
        course: "x",
        lang: "pt",
        module: "1",
        type: "open",
      }).success,
    ).toBe(false);
    expect(
      trainingEventSchema.safeParse({
        course: "equipe",
        lang: "pt",
        module: 3,
        type: "open",
      }).success,
    ).toBe(true);
    expect(
      trainingEventSchema.safeParse({
        course: "equipe",
        lang: "pt",
        module: "1",
        type: "beat",
        activeSeconds: 99999,
      }).success,
    ).toBe(false);
  });

  it("tempo limitado ao tempo real, vídeo, prática sem repetir e quiz", () => {
    let d = emptyTrainingProgress("pt", T0);
    d = applyTrainingEvent(d, ev({ type: "open", outline }), T0);
    // 30 s depois, o player diz 30 s ativos: conta.
    d = applyTrainingEvent(d, ev({ activeSeconds: 30, position: 30 }), at(30));
    // Logo em seguida diz 120 s: só conta o tempo real (mais folga).
    d = applyTrainingEvent(d, ev({ activeSeconds: 120, position: 95 }), at(32));
    expect(d.modules["1"].activeSeconds).toBe(37);
    expect(d.modules["1"].maxPosition).toBe(95);
    d = applyTrainingEvent(d, ev({ type: "practice", practice: "p1" }), at(40));
    d = applyTrainingEvent(d, ev({ type: "practice", practice: "p1" }), at(41));
    expect(d.modules["1"].practices).toEqual(["p1"]);
    // O quiz do módulo é só prática: feito com qualquer nota, o módulo conclui.
    d = applyTrainingEvent(d, ev({ type: "quiz", score: 20 }), at(50));
    expect(d.modules["1"].quizPassedAt).toBe(at(50));
    d = applyTrainingEvent(d, ev({ type: "quiz", score: 80 }), at(60));
    expect(d.modules["1"].quizBest).toBe(80);
    expect(d.modules["1"].quizPassedAt).toBe(at(50));
    const s = summarizeTraining(d, 17);
    expect(s.status).toBe("in_progress");
    expect(s.modules).toBe(2);
    expect(s.modulesPassed).toBe(1);
    expect(s.modulesWatched).toBe(1);
    expect(s.percent).toBe(33);
    expect(trainingModuleLines(d)[0]).toMatchObject({
      watched: 95,
      practicesDone: 1,
      practices: 2,
      quizBest: 80,
    });
  });

  it("curso sem prova final (boas-vindas): conclui com o quiz do módulo feito", () => {
    const one = [
      {
        id: "1",
        title: "M1",
        final: false,
        duration: 100,
        practices: 0,
        passMark: 70,
      },
    ];
    let d = applyTrainingEvent(
      emptyTrainingProgress("pt", T0),
      ev({ type: "open", outline: one }),
      T0,
    );
    expect(summarizeTraining(d, 1)).toMatchObject({
      status: "in_progress",
      percent: 0,
    });
    d = applyTrainingEvent(d, ev({ type: "quiz", score: 33 }), at(90));
    expect(summarizeTraining(d, 1)).toMatchObject({
      status: "passed",
      percent: 100,
      passedAt: at(90),
    });
  });

  it("prova final: três tentativas no servidor, cada uma uma vez; reprova na terceira", () => {
    let d = applyTrainingEvent(
      emptyTrainingProgress("pt", T0),
      ev({ type: "open", outline }),
      T0,
    );
    const final = (attempt: number, score: number, when: number) =>
      ev({
        module: "F",
        type: "final",
        attempt,
        score,
        correct: score / 20,
        total: 5,
      });
    d = applyTrainingEvent(d, final(1, 40, 100), at(100));
    d = applyTrainingEvent(d, final(1, 100, 110), at(110)); // a mesma tentativa de novo
    expect(d.finalAttempts).toHaveLength(1);
    expect(summarizeTraining(d, 2).status).toBe("in_progress");
    d = applyTrainingEvent(d, final(2, 60, 200), at(200));
    expect(summarizeTraining(d, 2).status).toBe("in_progress");
    const before = d;
    d = applyTrainingEvent(d, final(3, 40, 300), at(300));
    expect(summarizeTraining(d, 2).status).toBe("failed");
    // O Well é avisado uma vez: quando a terceira reprova.
    expect(trainingJustFailed(before, d)).toBe(true);
    expect(trainingJustFailed(d, d)).toBe(false);
    d = applyTrainingEvent(d, final(4, 100, 400), at(400)); // passou do limite
    expect(d.finalAttempts).toHaveLength(3);
    expect(d.passedAt).toBeNull();
    expect(trainingPlayerState(d).final.attempts.map((a) => a.score)).toEqual([
      40, 60, 40,
    ]);
    expect(trainingPlayerState(d).final.max).toBe(3);
    // Aprovado na terceira: não avisa.
    const ok = applyTrainingEvent(before, final(3, 80, 300), at(300));
    expect(summarizeTraining(ok, 2).status).toBe("passed");
    expect(trainingJustFailed(before, ok)).toBe(false);
  });

  it("aprovado na prova final: concluído, nota e dias até concluir", () => {
    let d = applyTrainingEvent(
      emptyTrainingProgress("pt", T0),
      ev({ type: "open", outline }),
      T0,
    );
    d = applyTrainingEvent(
      d,
      ev({
        module: "F",
        type: "final",
        attempt: 1,
        score: 80,
        correct: 4,
        total: 5,
      }),
      "2026-12-18T10:00:00.000Z",
    );
    const s = summarizeTraining(d, 2);
    expect(s.status).toBe("passed");
    expect(s.finalBest).toBe(80);
    expect(s.daysToPass).toBe(3);
    expect(summarizeTraining(null, 17)).toMatchObject({
      status: "not_started",
      modules: 17,
      percent: 0,
    });
  });
});

describe("painel de acompanhamento", () => {
  const line = (
    name: string,
    role: string,
    course: "equipe" | "fornecedor",
    status: "not_started" | "in_progress" | "passed" | "failed",
    extra: Partial<ReturnType<typeof summarizeTraining>> = {},
  ) => ({
    name,
    email: `${name.toLowerCase()}@x.com`,
    role,
    company: role === "operator" ? null : "Fábrica Ltda",
    course,
    progress: null,
    summary: { ...summarizeTraining(null, 10), status, ...extra },
  });
  const rows = [
    line("Ana", "operator", "equipe", "passed", {
      finalBest: 90,
      daysToPass: 2,
      activeSeconds: 600,
    }),
    line("Bruno", "supplier", "fornecedor", "in_progress", {
      activeSeconds: 300,
    }),
    line("Chen", "supplier", "fornecedor", "failed", { finalBest: 50 }),
    line("Davi", "operator", "equipe", "not_started"),
  ];

  it("filtros por curso, situação, quem e busca sem acento", () => {
    expect(filterTrainingPanel(rows, { course: "equipe" })).toHaveLength(2);
    expect(
      filterTrainingPanel(rows, { status: "failed" }).map((r) => r.name),
    ).toEqual(["Chen"]);
    expect(
      filterTrainingPanel(rows, { kind: "team" }).map((r) => r.name),
    ).toEqual(["Ana", "Davi"]);
    expect(filterTrainingPanel(rows, { kind: "external" })).toHaveLength(2);
    expect(
      filterTrainingPanel(rows, { q: "FABRICA bru" }).map((r) => r.name),
    ).toEqual(["Bruno"]);
  });

  it("números do alto", () => {
    const s = trainingPanelStats(rows);
    expect(s.people).toBe(4);
    expect(s.byStatus).toEqual({
      not_started: 1,
      in_progress: 1,
      passed: 1,
      failed: 1,
    });
    expect(s.avgFinal).toBe(70);
    expect(s.avgDays).toBe(2);
    expect(s.avgSeconds).toBe(300);
  });

  it("os textos novos nos três idiomas", () => {
    for (const lang of ["pt", "en", "zh"] as const) {
      const t = translator(lang);
      for (const key of [
        "training.panel.title",
        "training.grants.title",
        "training.settings.released",
        "training.course.fornecedor.title",
        "training.status.passed",
      ] as const)
        expect(t(key)).not.toBe(key);
    }
  });
});
