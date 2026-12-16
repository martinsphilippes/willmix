import { expect, test, type Page } from "./fixtures";
import { login } from "./helpers";

/*
 * Setas entre os campos (dono, 08/12/2026; src/lib/arrow-nav.ts e
 * src/components/arrow-nav.tsx): em todo formulário, as setas levam de um
 * campo ao vizinho pela posição na tela. Aqui: o login (campos em coluna), a
 * importação de book (campos lado a lado, lista de seleção, campo com
 * sugestões e busca) e uma varredura de formulários de várias telas, em que
 * a → no fim do primeiro campo leva para outro campo do mesmo formulário.
 */

const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    return el
      ? `${el.tagName.toLowerCase()}|${el.getAttribute("name") ?? ""}|${el.id}`
      : "";
  });

test("login: ↓ e ↑ entre o e-mail e a senha; → no fim do e-mail vai para a senha", async ({
  page,
}) => {
  await page.goto("/login");
  const email = page.getByLabel(/e-mail|email|邮箱/i);
  const password = page.getByLabel(/senha|password|密码/i);
  await email.fill("alguem@wellmix.com");
  await page.keyboard.press("ArrowDown");
  await expect(password).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(email).toBeFocused();
  // O cursor no meio do texto: a → anda no texto e não sai.
  await email.evaluate((el: HTMLInputElement) => el.setSelectionRange(2, 2));
  await page.keyboard.press("ArrowRight");
  await expect(email).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowRight");
  await expect(password).toBeFocused();
  // Shift + seta seleciona o texto, como sempre.
  await email.focus();
  await page.keyboard.press("Shift+ArrowDown");
  await expect(email).toBeFocused();
});

test("importação de book: setas pelos campos lado a lado, lista de seleção e campo com sugestões", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, "admin@wellmix.com");
  await page.goto("/app/booking/import");
  const form = page.locator("[data-booking-import-form]");
  const currency = form.locator('select[name="currency"]');
  const store = form.locator("[data-book-store-number]");
  const supplier = form.locator("[data-book-supplier-name]");
  const itemType = form.locator("[data-book-item-type]");
  const incoterm = form.locator("[data-book-incoterm]");

  // Lista de seleção: ← → saem; ↓ sai sem trocar a moeda.
  await currency.focus();
  await expect(currency).toHaveValue("USD");
  await page.keyboard.press("ArrowRight");
  await expect(store).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(currency).toBeFocused();
  await expect(currency).toHaveValue("USD");
  // ↑ sobe para o FOB/EXW, na linha de cima.
  await page.keyboard.press("ArrowUp");
  await expect(incoterm).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(currency).toBeFocused();
  await expect(currency).toHaveValue("USD");
  await page.keyboard.press("ArrowDown");
  await expect(currency).not.toBeFocused();
  await expect(currency).toHaveValue("USD");

  // Texto: → no fim vai para o vizinho; o cursor chega no começo.
  await store.fill("12");
  await page.keyboard.press("ArrowRight");
  await expect(supplier).toBeFocused();
  await supplier.fill("Shenzhen");
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowLeft");
  await expect(store).toBeFocused();
  // Chegando pela ←, o cursor fica no fim: a próxima ← anda no texto.
  await page.keyboard.press("ArrowLeft");
  await expect(store).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowRight");
  await expect(supplier).toBeFocused();
  // Supplier: com parceiros para sugerir é a lista do portal (SuggestInput,
  // ↓ anda nela); sem nenhum, é texto (↓ sai). Dono, 16/12/2026.
  const supplierCombo = (await supplier.getAttribute("role")) === "combobox";
  await page.keyboard.press("ArrowDown");
  if (supplierCombo) await expect(supplier).toBeFocused();
  else await expect(supplier).not.toBeFocused();
  await page.keyboard.press("Escape");
  await supplier.focus();
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowRight");
  await expect(itemType).toBeFocused();
  // Tipo de item: com tipos já usados é uma lista com busca (↓ anda nela);
  // sem nenhum, é texto (↓ sai).
  const combo = (await itemType.getAttribute("role")) === "combobox";
  await page.keyboard.press("ArrowDown");
  if (combo) await expect(itemType).toBeFocused();
  else await expect(itemType).not.toBeFocused();
});

/** Telas com formulários de vários campos para a varredura. */
const SCREENS = [
  "/app/settings",
  "/app/products/new",
  "/app/parties/new",
  "/app/customers/new",
  "/app/booking/import",
];

test("varredura: em cada formulário de várias telas, a → no fim do primeiro campo leva a outro campo", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, "admin@wellmix.com");
  const problems: string[] = [];
  for (const path of SCREENS) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    // Os formulários com pelo menos dois campos à vista; em cada um, o
    // primeiro campo de texto ou lista (sem data, hora nem opção).
    const starts = await page.evaluate(() => {
      const ok = (el: Element) => {
        const f = el as HTMLInputElement;
        if (f.disabled || f.tabIndex < 0 || !f.getClientRects().length)
          return false;
        if (getComputedStyle(f).visibility === "hidden") return false;
        if (f.closest("[inert],[aria-hidden=true]")) return false;
        return !(
          el instanceof HTMLInputElement &&
          ["hidden", "button", "submit", "reset", "image"].includes(f.type)
        );
      };
      const out: string[] = [];
      document.querySelectorAll("form").forEach((form, fi) => {
        const fields = Array.from(
          form.querySelectorAll("input, select, textarea"),
        ).filter(ok);
        if (fields.length < 2) return;
        const first = fields.find(
          (el) =>
            !(
              el instanceof HTMLInputElement &&
              [
                "date",
                "time",
                "datetime-local",
                "month",
                "radio",
                "range",
                "color",
                "file",
              ].includes(el.type)
            ) && !(el instanceof HTMLTextAreaElement),
        );
        if (!first) return;
        const mark = `arrow-${fi}`;
        first.setAttribute("data-arrow-start", mark);
        out.push(mark);
      });
      return out;
    });
    if (!starts.length)
      problems.push(`${path}: nenhum formulário com dois campos`);
    for (const mark of starts) {
      const start = page.locator(`[data-arrow-start="${mark}"]`);
      await start.focus();
      await start.evaluate((el) => {
        if (el instanceof HTMLInputElement) {
          try {
            el.setSelectionRange(el.value.length, el.value.length);
          } catch {
            // e-mail e número sem cursor
          }
        }
      });
      const before = await focused(page);
      const type = await start.evaluate((el) =>
        el instanceof HTMLInputElement ? el.type : el.tagName.toLowerCase(),
      );
      // E-mail e número cheios não dizem onde está o cursor: ↓.
      const filled = await start.evaluate(
        (el) => (el as HTMLInputElement).value?.length > 0,
      );
      const key =
        (type === "email" || type === "number") && filled
          ? "ArrowDown"
          : "ArrowRight";
      await page.keyboard.press(key);
      const after = await focused(page);
      const sameForm = await page.evaluate(
        (m) =>
          !!document.activeElement &&
          document.activeElement.closest("form") ===
            document
              .querySelector(`[data-arrow-start="${m}"]`)
              ?.closest("form"),
        mark,
      );
      if (
        after === before ||
        !/^(input|select|textarea)\|/.test(after) ||
        !sameForm
      )
        problems.push(`${path} (${mark}, ${key}): ${before} → ${after}`);
    }
  }
  expect(problems).toEqual([]);
});
