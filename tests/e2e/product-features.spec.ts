import { expect, test } from "./fixtures";
import { login } from "./helpers";

/*
 * Características na ficha do produto (dono, 18/12/2026;
 * docs/PRODUCT_REGISTRATION.md, seção de mesmo nome): na aba Cadastro, o
 * quadro "Características" (o mesmo bloco do Cadastrar produto) fica logo
 * abaixo de "Fornecedores e negociação", no espaço ao lado do quadro
 * Produto. Os valores são lidos e gravados no Sankhya; no modo memória a
 * integração não existe, então o quadro só avisa e não manda nada no
 * formulário (o Salvar ficha segue como antes).
 */
test("ficha do produto: Características abaixo de Fornecedores, só aviso sem o Sankhya", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, "admin@wellmix.com");
  await page.goto("/app/products/prod-jarra");
  const form = page.locator("#product-form");
  const features = form.locator('details[data-fold-card="features"]');
  const supplier = form.locator('details[data-fold-card="supplier"]');
  const product = form.locator('details[data-fold-card="product"]');
  await expect(features).toHaveCount(1);
  await expect(features).toHaveAttribute("open", "");
  await expect(features.locator("summary")).toContainText("Características");
  // Sem o Sankhya (modo memória), o quadro explica e não vira formulário.
  await expect(features.locator("[data-product-features]")).toHaveAttribute(
    "data-product-features",
    /^(off|no_code)$/,
  );
  await expect(form.locator('input[name="features.on"]')).toHaveCount(0);
  await expect(form.locator('input[name="features.base"]')).toHaveCount(0);

  // No espaço em branco: na coluna de Fornecedores, logo abaixo dele, e ao
  // lado do quadro Produto (que é mais alto).
  const f = (await features.boundingBox())!;
  const s = (await supplier.boundingBox())!;
  const p = (await product.boundingBox())!;
  expect(Math.abs(f.x - s.x)).toBeLessThan(2);
  expect(f.y).toBeGreaterThanOrEqual(s.y + s.height - 1);
  expect(f.x).toBeGreaterThan(p.x + p.width - 1);
  expect(f.y).toBeLessThan(p.y + p.height);

  // O Novo produto (a mesma ficha em branco) não ganha o quadro: o produto
  // ainda não existe no Sankhya.
  await page.goto("/app/products/new");
  await expect(
    page.locator("[data-new-product-form] details[data-fold-card]").first(),
  ).toBeVisible();
  await expect(page.locator('details[data-fold-card="features"]')).toHaveCount(
    0,
  );
});
