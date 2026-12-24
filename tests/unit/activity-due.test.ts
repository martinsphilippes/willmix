import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { dictionaries } from "@/i18n/dictionaries";
import {
  ACTIVITY_DUES,
  ACTIVITY_KEYS,
  DUE_RULES,
  activityDaysOf,
  activityDueAt,
  bookDueAt,
  followupDaysOf,
} from "@/lib/activity-due";
import { withTempStore } from "./setup";
import { DAY_MS, towerScenario } from "./helpers/tower-fixture";

/*
 * Toda atividade e pendência tem prazo, configurável no portal (dono,
 * 24/12/2026; docs/SLA_PANEL.md, "Toda atividade tem prazo configurável").
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { DEFAULT_SETTINGS, setSetting } = await import("@/lib/settings");
const { pendingTasksFor } = await import("@/lib/services/tasks");
const { flowCasesFor } = await import("@/lib/services/flow");
const { refreshFollowups, withActivityDue } =
  await import("@/lib/services/activity-due");
type User = import("@/lib/db").User;

const ROOT = join(__dirname, "..", "..");
const NOW = new Date();
const iso = (offset: number) =>
  new Date(NOW.getTime() + offset * DAY_MS).toISOString();

describe("os dias de cada atividade", () => {
  it("sem nada gravado, o padrão; o gravado só vale inteiro de 0 a 365", () => {
    expect(activityDaysOf(DEFAULT_SETTINGS).book_draft).toBe(
      ACTIVITY_DUES.book_draft.days,
    );
    const days = activityDaysOf({
      activityDueDays: {
        book_draft: 9,
        review: 0,
        stock_count: -1,
        quality_check: 1.5,
        ncm_classify: 400,
      },
    });
    expect(days.book_draft).toBe(9);
    expect(days.review).toBe(0);
    for (const key of ["stock_count", "quality_check", "ncm_classify"] as const)
      expect(days[key], key).toBe(ACTIVITY_DUES[key].days);
  });

  it("todo nome de atividade existe em pt, en e zh", () => {
    for (const key of ACTIVITY_KEYS)
      for (const locale of ["pt", "en", "zh"] as const)
        expect(
          dictionaries[locale][ACTIVITY_DUES[key].label],
          `${locale} ${key}`,
        ).toBeTruthy();
  });

  it("toda atividade das Configurações é usada numa regra ou numa lista", () => {
    const used = new Set(
      Object.values(DUE_RULES).flatMap((r) =>
        "activity" in r ? [r.activity] : [],
      ),
    );
    const code = sources("src")
      .filter((f) => !f.endsWith("activity-due.ts"))
      .map((f) => readFileSync(join(ROOT, f), "utf8"))
      .join("\n");
    const lib = readFileSync(join(ROOT, "src/lib/activity-due.ts"), "utf8");
    const rules = lib.slice(lib.indexOf("export function bookDueAt"));
    for (const key of ACTIVITY_KEYS)
      expect(
        used.has(key) ||
          code.includes(`"${key}"`) ||
          code.includes(`.${key}`) ||
          rules.includes(`"${key}"`) ||
          rules.includes(`days.${key}`),
        key,
      ).toBe(true);
  });

  it("conta de quando começou, em dias corridos ou úteis", () => {
    const days = activityDaysOf({ activityDueDays: { book_draft: 3 } });
    expect(activityDueAt("book_draft", "2026-12-18T12:00:00.000Z", days)).toBe(
      "2026-12-21T12:00:00.000Z",
    );
    // Sexta-feira mais 1 dia útil: segunda.
    expect(
      activityDueAt("message_reply", "2026-12-18T12:00:00.000Z", days)?.slice(
        0,
        10,
      ),
    ).toBe("2026-12-21");
    expect(activityDueAt("book_draft", null, days)).toBeNull();
    expect(followupDaysOf(days)).toEqual([5, 15, 25]);
  });

  it("o book: preencher, fechar o rascunho e trabalhar os itens", () => {
    const days = activityDaysOf({
      activityDueDays: {
        partner_book_preparing: 4,
        book_draft: 1,
        book_work: 6,
      },
    });
    const at = (status: string, extra: Record<string, string> = {}) =>
      bookDueAt(
        {
          status,
          createdAt: "2026-12-01T00:00:00.000Z",
          statusChangedAt: "2026-12-10T00:00:00.000Z",
          ...extra,
        },
        days,
      )?.slice(0, 10) ?? null;
    expect(at("preparing")).toBe("2026-12-05");
    expect(at("draft")).toBe("2026-12-11");
    expect(at("closed")).toBe("2026-12-16");
    expect(at("in_progress", { workDoneAt: "2026-12-12" })).toBeNull();
    expect(at("done")).toBeNull();
  });
});

function sources(dir: string): string[] {
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const path = join(ROOT, dir, name);
    if (statSync(path).isDirectory()) return sources(relative(ROOT, path));
    return /\.tsx?$/.test(name) ? [relative(ROOT, path)] : [];
  });
}

describe("nenhuma tela desenha uma atividade sem prazo", () => {
  it("sem `dueAt={null}` nem o texto Sem prazo escrito na tela", () => {
    const bad = [...sources("src/app"), ...sources("src/components")].filter(
      (f) => {
        const text = readFileSync(join(ROOT, f), "utf8");
        return (
          /dueAt=\{null\}/.test(text) ||
          (f !== "src/components/situation-cells.tsx" &&
            text.includes("orderTable.sla.none"))
        );
      },
    );
    expect(bad).toEqual([]);
  });
});

describe("as pendências e os casos do menu", () => {
  let users: User[];

  beforeAll(async () => {
    const scenario = await towerScenario(NOW);
    const store = getStore();
    const create = (table: string, row: Record<string, unknown>) =>
      store.create(table as never, row as never);
    await create("review_items", {
      entity: "order",
      entityId: scenario.orders.a.id,
      orderId: scenario.orders.a.id,
      rule: "x",
      message: "x",
      status: "open",
      responsibleRole: null,
      link: null,
    });
    await create("booking_lots", {
      number: 900,
      status: "draft",
      supplierId: null,
      partnerId: null,
      fileName: "book.xlsx",
      itemCount: 1,
      ownerUserId: scenario.admin.id,
      createdByUserId: scenario.admin.id,
      statusChangedAt: iso(-10),
    });
    users = (await store.list("users")).filter((u) => u.active !== false);
  });

  it("nenhuma fica sem prazo, para ninguém", async () => {
    const without = new Set<string>();
    const seen = new Set<string>();
    for (const user of users)
      for (const task of [
        ...(await pendingTasksFor(user)),
        ...(await flowCasesFor(user)),
      ]) {
        seen.add(task.kind);
        if (!task.dueAt) without.add(`${task.kind}: ${task.title}`);
      }
    expect([...without]).toEqual([]);
    expect(seen.size).toBeGreaterThan(5);
    expect(seen).toContain("review");
  });

  it("o prazo muda nas Configurações, sem publicar nada", async () => {
    const task = {
      kind: "review" as const,
      dueAt: null,
      sinceAt: iso(-3),
      loadedAt: null,
      items: [],
    };
    const [late] = await withActivityDue([task], NOW);
    expect(late.dueAt).toBe(iso(-1));
    expect(late).toMatchObject({ overdue: true, due: "overdue" });
    await setSetting("activityDueDays", { review: 10 });
    const [ok] = await withActivityDue([task], NOW);
    expect(ok.dueAt).toBe(iso(7));
    expect(ok).toMatchObject({ overdue: false });
    // Quem já tem prazo fica como está.
    const own = { ...task, dueAt: iso(30) };
    expect((await withActivityDue([own], NOW))[0].dueAt).toBe(iso(30));
    await setSetting("activityDueDays", null);
  });

  it("os acompanhamentos da produção seguem os dias das Configurações", async () => {
    const store = getStore();
    const [track] = (await store.list("production_tracks")).filter(
      (t) => !!t.productionStartAt && !(t.followups?.length ?? 0),
    );
    expect(track).toBeTruthy();
    const { followupsOpen } = await import("@/lib/services/production");
    const first = (days: [number, number, number]) =>
      followupsOpen(track, days)[0];
    expect(first([5, 15, 25]).days).toBe(5);
    expect(first([8, 15, 25]).days).toBe(8);
    expect(Date.parse(first([8, 15, 25]).dueAt)).toBeGreaterThan(
      Date.parse(first([5, 15, 25]).dueAt),
    );
    await setSetting("activityDueDays", { production_follow_1: 8 });
    await expect(refreshFollowups()).resolves.toBeUndefined();
    await setSetting("activityDueDays", null);
  });
});
