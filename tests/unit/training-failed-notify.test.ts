import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Prova final com 3 tentativas (dono, 15/12/2026; docs/TRAINING.md, seção
 * 7.7): reprovado na terceira, o Well é avisado uma vez; sem login do Well,
 * os administradores.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { recordTrainingEvent } = await import("@/lib/services/training");
type User = import("@/lib/db").User;

let trainee: User;
let admins: User[];

beforeAll(async () => {
  await seedDemo();
  const users = await getStore().list("users", {});
  trainee = users.find((u) => u.role === "supplier")!;
  admins = users.filter((u) => u.role === "admin");
});

const final = (attempt: number, score: number) =>
  recordTrainingEvent(trainee.id, {
    course: "fornecedor",
    lang: "pt",
    module: "final",
    type: "final",
    attempt,
    score,
    correct: score / 20,
    total: 5,
  });

const alerts = async () =>
  (
    await getStore().list("notifications", { filter: { channel: "inapp" } })
  ).filter((n) => n.link?.includes("/app/training/panel"));

describe("aviso de reprovação na prova final", () => {
  it("só na terceira tentativa reprovada, uma vez, para os administradores sem o Well", async () => {
    expect(admins.length).toBeGreaterThan(0);
    await recordTrainingEvent(trainee.id, {
      course: "fornecedor",
      lang: "pt",
      module: "1",
      type: "open",
      outline: [
        {
          id: "1",
          title: "M1",
          final: false,
          duration: 60,
          practices: 0,
          passMark: 70,
        },
        {
          id: "final",
          title: "Prova final",
          final: true,
          duration: null,
          practices: 0,
          passMark: 70,
        },
      ],
    });
    await final(1, 40);
    await final(2, 60);
    expect(await alerts()).toHaveLength(0);
    await final(3, 40);
    const sent = await alerts();
    expect(sent.map((n) => n.userId).sort()).toEqual(
      admins.map((u) => u.id).sort(),
    );
    expect(sent[0].subject).toContain(trainee.name);
    expect(sent[0].link).toBe(
      "/app/training/panel?course=fornecedor&status=failed",
    );
    // Uma quarta (fora do limite) não avisa de novo.
    await final(4, 20);
    expect(await alerts()).toHaveLength(sent.length);
  });

  it("com o login do Well ativo, o aviso vai só para ele", async () => {
    const store = getStore();
    const well = await store.create("users", {
      ...(await store.get("users", admins[0].id)),
      id: undefined,
      email: "well@wellmix.com.br",
      name: "Well",
      role: "operator",
      active: true,
    } as never);
    const other = (await store.list("users", {})).find(
      (u) => u.role === "broker",
    )!;
    trainee = other;
    const before = (await alerts()).length;
    await recordTrainingEvent(trainee.id, {
      course: "despachante",
      lang: "pt",
      module: "1",
      type: "open",
      outline: [
        {
          id: "1",
          title: "M1",
          final: false,
          duration: 60,
          practices: 0,
          passMark: 70,
        },
        {
          id: "final",
          title: "Prova final",
          final: true,
          duration: null,
          practices: 0,
          passMark: 70,
        },
      ],
    });
    for (const n of [1, 2, 3])
      await recordTrainingEvent(trainee.id, {
        course: "despachante",
        lang: "pt",
        module: "final",
        type: "final",
        attempt: n,
        score: 20,
        correct: 1,
        total: 5,
      });
    const sent = (await alerts()).slice(before);
    expect(sent.map((n) => n.userId)).toEqual([well.id]);
  });
});
