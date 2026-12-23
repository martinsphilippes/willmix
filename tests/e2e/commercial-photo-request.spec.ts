import { expect, test } from "./fixtures";
import { login } from "./helpers";

/*
 * Foto comercial sem pedido (dono, 22/12/2026; docs/AGENCY_POOL.md): pedida
 * na ficha do produto, feita pela agência no bolsão, aprovada pela Wellmix.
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

  await page.context().clearCookies();
  await login(page, "agencia@design.com");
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

  await page.context().clearCookies();
  await login(page, "admin@wellmix.com");
  await page.goto(url);
  await page.getByRole("button", { name: "Aprovar a foto" }).click();
  await expect(screen).toHaveAttribute("data-photo-request", "approved");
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
