import { expect, test } from "./fixtures";
import { login } from "./helpers";

/*
 * Características na ficha do produto (dono, 18/12/2026;
 * docs/PRODUCT_REGISTRATION.md, seção de mesmo nome): na aba Cadastro, o
 * quadro "Características" (o mesmo bloco do Cadastrar produto) fica logo
 * abaixo de "Fornecedores e negociação", no espaço ao lado do quadro
 * Produto. Os valores são lidos e gravados no Sankhya; no modo memória a
 * integração não existe, então o quadro só avisa. Acima dele, o Layout da
 * embalagem (dono, 02/01/2027) é editável também no produto fora do Sankhya.
 */
test("ficha do produto: Layout e Características abaixo de Fornecedores, sem o Sankhya", async ({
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
  await expect(features.locator('[name^="f."]')).toHaveCount(0);
  // O Layout da embalagem segue no formulário, guardado no portal.
  const layout = form.locator('details[data-fold-card="layout"]');
  await expect(layout.locator("summary")).toContainText("Layout da embalagem");
  await expect(layout.locator('[name="f.packageLayout"]')).toHaveCount(1);
  await expect(form.locator('input[name="features.on"]')).toHaveCount(1);

  // No espaço em branco: na coluna de Fornecedores, logo abaixo dele, e ao
  // lado do quadro Produto (que é mais alto).
  const f = (await features.boundingBox())!;
  const s = (await supplier.boundingBox())!;
  const p = (await product.boundingBox())!;
  const l = (await layout.boundingBox())!;
  expect(l.y).toBeGreaterThanOrEqual(s.y + s.height - 1);
  expect(f.y).toBeGreaterThanOrEqual(l.y + l.height - 1);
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
