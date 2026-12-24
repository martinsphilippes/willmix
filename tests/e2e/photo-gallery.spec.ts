import { expect, test } from "./fixtures";
import { login } from "./helpers";

/*
 * Foto igual em todo lugar (padrão P8) e campo de arquivo com câmera (P9):
 * tocar em qualquer foto abre a galeria com as da mesma linha, a foto do
 * cartão que leva a uma página segue levando, e o campo que aceita foto
 * oferece a câmera só no celular e no tablet.
 */

const PHOTO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

test("tocar na foto abre a galeria da linha; na opção de cartão, segue o link", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.route("**/api/files/e2e-*", (route) =>
    route.fulfill({ contentType: "image/png", body: PHOTO }),
  );
  await page.goto("/app");
  // Antes de a tela terminar de carregar, tocar na foto segue o link dela.
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => {
    const box = document.createElement("section");
    box.id = "fotos";
    box.style.cssText =
      "position:fixed;inset:80px auto auto 300px;z-index:30;background:#fff";
    const img = (id: string) =>
      `<img src="/api/files/e2e-${id}" alt="${id}" width="40" height="40">`;
    box.innerHTML = `
      <table><tbody>
        <tr><td><a href="/app/products">${img("a")}</a></td>
            <td><a href="/api/files/e2e-b" target="_blank">${img("b")}</a></td>
            <td data-item-name>Produto da linha</td></tr>
        <tr><td>${img("c")}</td></tr>
      </tbody></table>
      <a href="/app/products" id="cartao">${img("d")}</a>`;
    document.body.append(box);
  });
  const gallery = page.locator("dialog[data-gallery]");
  await page.locator("#fotos img[alt=b]").click();
  await expect(gallery).toBeVisible();
  await expect(gallery.locator("h2")).toHaveText("Produto da linha");
  await expect(gallery.locator("[data-gallery-item]")).toHaveCount(2);
  await expect(gallery.locator('a[href="/api/files/e2e-b"]')).toBeVisible();
  await gallery.locator("[data-gallery-item]").first().click();
  await expect(gallery.locator('a[href="/api/files/e2e-a"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(gallery).toHaveCount(0);

  await page.locator("#fotos img[alt=c]").click();
  await expect(gallery.locator("[data-gallery-item]")).toHaveCount(1);
  await page.keyboard.press("Escape");
  expect(new URL(page.url()).pathname).toBe("/app");

  await page.locator("#fotos #cartao img").click();
  await page.waitForURL("**/app/products");
});

test("Tirar foto só no celular e no tablet", async ({ browser, page }) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/new-request/ts");
  const camera = "[data-camera-button]";
  await expect(page.locator("main form").first()).toBeVisible();
  await expect(page.locator(camera)).toHaveCount(0);

  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const mobile = await phone.newPage();
  await login(mobile, "admin@wellmix.com");
  await mobile.goto("/app/sourcing/items/new");
  const button = mobile.locator(camera).first();
  await expect(button).toBeVisible();
  await expect(button.locator("input")).toHaveAttribute(
    "capture",
    "environment",
  );
  await button.locator("input").setInputFiles({
    name: "camera.png",
    mimeType: "image/png",
    buffer: PHOTO,
  });
  // A foto da câmera entra no campo de sempre, com a miniatura.
  await expect(mobile.locator('main img[src^="blob:"]')).toHaveCount(1);
  await expect
    .poll(() =>
      mobile
        .locator('input[name="photos"]')
        .evaluate((el: HTMLInputElement) => el.files?.length ?? 0),
    )
    .toBe(1);
  await phone.close();
});
