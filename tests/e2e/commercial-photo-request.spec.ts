import { expect, test } from "./fixtures";
import { login, PASSWORD } from "./helpers";

/*
 * Foto comercial sem pedido (dono, 22/12/2026; docs/AGENCY_POOL.md): pedida
 * na ficha do produto, feita por um login da agência no bolsão e validada pelo master dela
 * (dono, 30/12/2026), sem a aprovação da Wellmix.
 */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test("nova foto comercial: ficha do produto, bolsão, aprovação", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/products/prod-jarra#commercial-photo");
  const card = page.locator("[data-commercial-photo-request]");
  await expect(card).toHaveAttribute("data-commercial-photo-request", "none");
  await card
    .locator('textarea[name="brief"]')
    .fill("Trocar o fundo por branco liso");
  await card
    .getByRole("button", { name: "Solicitar nova foto comercial" })
    .click();
  await expect(card).toHaveAttribute("data-commercial-photo-request", "pool");

  // O master da agência cria quem faz o trabalho; ele mesmo valida.
  await login(page, "agencia@design.com");
  await page.goto("/app/company-users");
  await expect(page.locator("[data-company-user-validator]")).toHaveCount(0);
  const maker = "designer@agencia-e2e.com";
  const form = page.locator("[data-company-user-form]");
  await form.locator('input[name="name"]').fill("Quem faz");
  await form.locator('input[name="login"]').fill(maker);
  await form.locator('input[name="password"]').fill(PASSWORD);
  await form.locator("[data-company-user-submit]").click();
  await expect(page.locator("[data-company-user-created]")).toHaveText(maker);
  await page.reload();
  // A autorização liga e desliga na linha do usuário.
  await page.locator('[data-company-user-validator="on"]').click();
  await page.locator('[data-company-user-validator="off"]').click();
  await expect(
    page.locator('[data-company-user-validator="on"]'),
  ).toBeVisible();

  await login(page, maker);
  await page.locator("[data-password-skip] button").click();
  await expect(page.locator('[data-password-change="first"]')).toHaveCount(0);
  // O endereço antigo do bolsão leva ao passo Artwork (dono, 23/12/2026).
  await page.goto("/app/orders/agency-pool");
  await expect(page).toHaveURL(/\/app\/flow\/order\/art/);
  const row = page.locator('[data-agency-work-origin="product"]').first();
  await expect(row).toHaveAttribute("data-agency-work", "pool");
  await expect(row).toContainText("Trocar o fundo por branco liso");
  await expect(page.locator("[data-product-work-material]")).toHaveCount(0);
  await row.locator("[data-photo-request-start]").click();
  const screen = page.locator("[data-photo-request]");
  await expect(screen).toHaveAttribute("data-photo-request", "in_progress");
  // Com o trabalho iniciado, os dados e as fotos do produto, que abrem.
  const material = page.locator("[data-product-work-material]");
  await expect(material).toBeVisible();
  for (const img of await material.locator("img").all()) {
    const src = (await img.getAttribute("src"))!;
    expect((await page.request.get(src)).status()).toBe(200);
  }
  const url = page.url();
  await screen
    .locator('input[type="file"]')
    .first()
    .setInputFiles({ name: "nova.png", mimeType: "image/png", buffer: PNG });
  await expect(screen).toHaveAttribute("data-photo-request", "submitted");
  const approve = page.getByRole("button", { name: "Aprovar a foto" });
  await expect(approve).toHaveCount(0);

  await login(page, "agencia@design.com");
  await page.goto(url);
  await approve.click();
  await expect(screen).toHaveAttribute("data-photo-request", "approved");
  await login(page, "admin@wellmix.com");
  await page.goto(url);
  // Sem o Sankhya (modo memória), fica à vista o que falta.
  await expect(page.locator("[data-photo-sankhya]")).toHaveAttribute(
    "data-photo-sankhya",
    "pending",
  );
  // A foto entra na coleção do produto com a etapa de onde veio
  // (docs/PRODUCT_MEDIA.md).
  await page.goto("/app/products/prod-jarra#commercial-photo");
  await expect(
    page.locator(
      '[data-product-media-group="commercial"] [data-product-media="photoRequest"]',
    ),
  ).toBeVisible();
});
