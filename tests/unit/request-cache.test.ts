import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Os números do menu mais rápidos (dono, 24/12/2026; docs/AMBIENTE.md): no
 * endereço que confere os balões, a mesma leitura vai ao banco uma vez só, e
 * o bloco de reposição não lê os produtos da família inteira.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { cache, withRequestCache } = await import("@/lib/request-cache");
const { seedDemo } = await import("@/lib/seed");
type User = import("@/lib/db").User;

/** Anota toda ida ao banco (abaixo da memória da requisição). */
function watchReads() {
  const base = (getStore() as unknown as { base: Record<string, unknown> })
    .base;
  const keys: string[] = [];
  const undo: Array<() => void> = [];
  for (const name of ["list", "listColumns", "get", "count"]) {
    const own = Object.getOwnPropertyDescriptor(base, name);
    const original = base[name] as
      ((...args: unknown[]) => unknown) | undefined;
    if (!original) continue;
    base[name] = (...args: unknown[]) => {
      keys.push(`${name}:${JSON.stringify(args)}`);
      return original.apply(base, args);
    };
    undo.push(() => {
      if (own) Object.defineProperty(base, name, own);
      else delete base[name];
    });
  }
  return { keys, stop: () => undo.forEach((u) => u()) };
}

const repeated = (keys: readonly string[]) =>
  keys.filter((k, i) => keys.indexOf(k) !== i);

describe("a memória da requisição", () => {
  it("fora dela, chama sempre; dentro, uma vez por argumentos", async () => {
    let calls = 0;
    const read = cache(async (...args: unknown[]) => {
      calls += 1;
      return args.length;
    });
    await read("a");
    await read("a");
    expect(calls).toBe(2);
    calls = 0;
    const who = { id: "1" };
    await withRequestCache(async () => {
      await Promise.all([read("a"), read("a"), read("b"), read(), read()]);
      expect(calls).toBe(3);
      // O objeto vale pela identidade, como no React.
      await read(who, 1);
      await read(who, 1);
      expect(calls).toBe(4);
      await read({ id: "1" }, 1);
      expect(calls).toBe(5);
      // Uma dentro da outra: a mesma memória.
      await withRequestCache(() => read("a"));
      expect(calls).toBe(5);
    });
  });

  it("uma requisição não vê a memória da outra", async () => {
    let calls = 0;
    const read = cache(async () => (calls += 1));
    const seen = await Promise.all([
      withRequestCache(async () => [await read(), await read()]),
      withRequestCache(async () => [await read(), await read()]),
    ]);
    expect(seen).toEqual([
      [1, 1],
      [2, 2],
    ]);
  });

  it("uma gravação no meio limpa as leituras do banco", async () => {
    const store = getStore();
    const party = await store.create("parties", {
      type: "supplier",
      name: "Antes",
      active: true,
    } as never);
    await withRequestCache(async () => {
      expect((await store.get("parties", party.id))?.name).toBe("Antes");
      await store.update("parties", party.id, { name: "Depois" });
      expect((await store.get("parties", party.id))?.name).toBe("Depois");
    });
  });

  it("o cache do React só é usado por aqui", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" })
      .filter((f) => /\.tsx?$/.test(f))
      .map((f) => join("src", f));
    const direct = files.filter((f) =>
      /import \{[^}]*\bcache\b[^}]*\} from "react"/.test(
        readFileSync(f, "utf8"),
      ),
    );
    expect(direct).toEqual([join("src", "lib", "request-cache.ts")]);
  });
});

describe("os números do menu", () => {
  it("os mesmos números, sem repetir leitura, em todos os papéis", async () => {
    await seedDemo();
    const { menuBadgesFor, menuLinksFor } =
      await import("@/lib/services/menu-badges");
    const { translator } = await import("@/i18n");
    const byRole = new Map<string, User>();
    for (const u of await getStore().list("users"))
      if (!byRole.has(u.role)) byRole.set(u.role, u);
    const badges = async (u: User) =>
      menuBadgesFor(u, translator("pt"), await menuLinksFor(u));
    for (const [role, u] of byRole) {
      const before = await badges(u);
      const watch = watchReads();
      const after = await withRequestCache(() => badges(u)).finally(watch.stop);
      expect(after, role).toEqual(before);
      expect(repeated(watch.keys), role).toEqual([]);
    }
  });

  it("o bloco de reposição tem a família sem ler os produtos dela", async () => {
    const store = getStore();
    const { blocksOf } = await import("@/lib/services/strategy-blocks");
    const { familiesForLines, familyOfLines } =
      await import("@/lib/services/purchase-strategy");
    const products = (await store.list("products")).slice(0, 5);
    const lineIds = products.map((p) => p.lineId);
    const demands = products.map((p, i) => ({
      id: `d${i}`,
      productId: p.id,
      preOrder: null,
    }));
    const watch = watchReads();
    const blocks = await blocksOf(demands as never).finally(watch.stop);
    expect(blocks.flatMap((b) => b.demands)).toHaveLength(products.length);
    expect(
      watch.keys.filter(
        (k) => k.includes('"products"') && k.includes("lineId"),
      ),
    ).toEqual([]);
    expect(await familyOfLines(lineIds)).toEqual(
      (await familiesForLines(lineIds)).ofLine,
    );
  });
});
