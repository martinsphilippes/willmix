import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Ocupação mínima dos containers no carrinho da vitrine (dono, 07/12/2026;
 * docs/ORDER_TERMS.md, seção 8): o que vira encomenda só sai com cada
 * container a 98% ou mais, no envio do carrinho e no "Solicitar agora". A
 * panela de demonstração: caixa master de 4 peças, 62 × 32 × 42 cm
 * (0,0833 m³); 816 caixas (3.264 peças) enchem 99,99% do 40HC (68 m³).
 */
withTempStore();

const { seedDemo } = await import("@/lib/seed");
const { translator } = await import("@/i18n");
const cart = await import("@/lib/services/cart");
type User = import("@/lib/db").User;

const t = translator("pt");
let joao: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  joao = users.find((u) => u.email === "joao@lojista.com")!;
});

describe("carrinho: ocupação mínima dos containers", () => {
  it("abaixo de 98% a encomenda não sai e o carrinho fica; com o container cheio, sai", async () => {
    await cart.addToCart(joao, "prod-panela", 500);
    await expect(
      cart.checkoutCart(joao, { deadline: null, notes: null }, t),
    ).rejects.toThrow("container_occupancy");
    const [line] = (await cart.cartView(joao)).lines;
    expect(line.productId).toBe("prod-panela");

    await cart.updateCartItem(joao, line.id, 816 * 4, null);
    const { requests } = await cart.checkoutCart(
      joao,
      { deadline: null, notes: null },
      t,
    );
    expect(requests.map((r) => r.quantity)).toEqual([3264]);
    expect((await cart.cartView(joao)).lines).toHaveLength(0);
  });

  it("solicitar agora: a mesma regra", async () => {
    await expect(
      cart.requestProductNow(joao, "prod-panela", 500, null, t),
    ).rejects.toThrow("container_occupancy");
    const { request } = await cart.requestProductNow(
      joao,
      "prod-panela",
      3264,
      null,
      t,
    );
    expect(request?.quantity).toBe(3264);
  });
});
