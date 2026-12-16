import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * "Ver como" na visão geral do treinamento (dono, 15/12/2026;
 * docs/TRAINING.md, seção 7.10): o Well e os administradores escolhem um tipo
 * de usuário (papel ou função) ou uma pessoa e veem só os cursos dele.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { trainingViewAs } = await import("@/lib/services/training");
type User = import("@/lib/db").User;

let supplier: User;

beforeAll(async () => {
  await seedDemo();
  const users = await getStore().list("users", {});
  supplier = users.find((u) => u.role === "supplier")!;
});

describe("ver o treinamento como outro usuário", () => {
  it("sem escolha (ou escolha inválida), a visão geral", async () => {
    expect(await trainingViewAs(null)).toBeNull();
    expect(await trainingViewAs("")).toBeNull();
    expect(await trainingViewAs("role:admin")).toBeNull();
    expect(await trainingViewAs("role:nada")).toBeNull();
    expect(await trainingViewAs("fn:nada")).toBeNull();
    expect(await trainingViewAs("user:nao-existe")).toBeNull();
    expect(await trainingViewAs("qualquer")).toBeNull();
  });

  it("pelo papel: só os cursos daquele tipo de usuário", async () => {
    const view = await trainingViewAs("role:supplier");
    expect(view?.courses).toContain("fornecedor");
    expect(view?.courses).not.toContain("equipe");
    expect(view?.person).toBeNull();
  });

  it("pela função: a função Comprador vê a trilha da equipe e o cadastro", async () => {
    const view = await trainingViewAs("fn:buyer");
    expect(view?.courses).toEqual(
      expect.arrayContaining(["boas-vindas", "equipe", "cadastro"]),
    );
    expect(view?.courses).not.toContain("despachante");
  });

  it("pela pessoa: os cursos dela, com o progresso e o nome", async () => {
    const view = await trainingViewAs(`user:${supplier.id}`);
    expect(view?.person).toEqual({ id: supplier.id, name: supplier.name });
    expect(view?.courses).toContain("fornecedor");
    expect(view?.extra).toEqual([]);
    expect(view?.summaries).toBeTypeOf("object");
  });
});
