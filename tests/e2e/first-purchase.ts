import { expect, type Page } from "./fixtures";
import {
  bookingSheet,
  clickPastOccupancyGate,
  fillInquiryOrderContainer,
  importAndClose,
  testFamily,
  login,
  selectAndOpenSupplierRequest,
} from "./helpers";

/**
 * A primeira compra de um produto novo, pelo caminho de sempre (book, Pre-order,
 * cadastro e criação do pedido): pedido de compra do fornecedor A a USD 1,40.
 * Devolve o endereço do pedido. Serve a todo teste que precisa de um pedido e
 * não pode contar com o de outro teste (a suíte roda também em partes).
 */
export async function firstPurchase(
  page: Page,
  tag: string,
  productName: string,
): Promise<string> {
  const codeA = `${tag}-A`;
  const codeB = `${tag}-B`;
  await login(page, "admin@wellmix.com");
  await importAndClose(
    page,
    bookingSheet("Shenzhen Supplier A", codeA, `Bottle ${tag} 500ml`),
    "Shenzhen Supplier A",
    { family: testFamily() },
  );
  await importAndClose(
    page,
    bookingSheet("Guangzhou Supplier B", codeB, `Bottle ${tag} with lid`),
    "Guangzhou Supplier B",
    { family: testFamily() },
  );
  const requestUrl = await selectAndOpenSupplierRequest(
    page,
    tag,
    codeA,
    codeB,
    "Caixa com a marca",
  );
  const requestId = requestUrl.split("/").pop()!;
  const itemUrl = `${requestUrl}?view=item`;
  await login(page, "supplier.a@china.com");
  await page.goto(requestUrl);
  await page.locator("[data-supplier-table-answer-open]").click();
  await page.fill("[data-supplier-table-answer-price-input]", "1,40");
  await page.fill("[data-supplier-table-answer-moq]", "1000");
  await page.selectOption("[data-supplier-table-answer-incoterm]", "FOB");
  await page.click("[data-supplier-table-answer=yes]");
  await page.waitForURL(/[?&]answered=1/);
  await login(page, "admin@wellmix.com");
  await page.goto(itemUrl);
  await page.click("[data-supplier-decide=approved]");
  await page.waitForURL(/[?&]decided=approved/);
  // Sem "Necessita amostragem" (o padrão desde 27/11/2026), o produto não
  // espera a amostra: o cadastro já sai.
  // Cadastrar produto (docs/PRODUCT_REGISTRATION.md): tela própria.
  const registrationUrl = `/app/product-registration/${requestId}`;
  // A lista (dono, 27/11/2026): os cards do passo, a linha do produto com a
  // completude e o prazo, e o buscador que acha em qualquer coluna.
  await page.goto("/app/product-registration");
  await expect(page.locator("[data-registration-kpis]")).toBeVisible();
  // Nível da consulta (dono, 06/12/2026): uma linha por consulta; ela abre
  // os produtos dela.
  const inquiryRow = page.locator(
    `[data-registration-inquiry-requests~="${requestId}"]`,
  );
  await expect(inquiryRow).toBeVisible();
  await expect(inquiryRow.locator("[data-row-completion]")).toBeVisible();
  await inquiryRow.locator("[data-registration-inquiry-open]").click();
  await page.waitForURL(/[?&]consulta=/);
  await expect(page.locator("[data-registration-inquiry-head]")).toBeVisible();
  const row = page.locator(`[data-registration-row="${requestId}"]`);
  await expect(row).toBeVisible();
  await expect(row.locator("[data-row-completion]")).toBeVisible();
  await expect(row).toHaveAttribute("data-registration-row", requestId);
  await expect(row.locator("[data-registration-sla]")).toHaveAttribute(
    "data-registration-sla",
    "ok",
  );
  const search = page.locator("[data-table-search]");
  await search.fill(codeA);
  await expect(row).toBeVisible();
  await search.fill(`${tag}-nada-assim`);
  await expect(row).toBeHidden();
  await search.fill("");
  // Trava da Pre-order no cadastro (dono, 16/12/2026): livre, o Comprador
  // já edita, e o primeiro cadastro trava para ele (sem o "Iniciar"); ele
  // cria o pedido depois.
  await login(page, "operador@wellmix.com");
  await page.goto(registrationUrl);
  await expect(page.locator("[data-registration-lock]")).toHaveAttribute(
    "data-registration-lock",
    "free",
  );
  await page.fill("[data-request-product-name]", productName);
  await page.selectOption("[data-request-product-line]", "linha-utilidades");
  await page.click("[data-request-product-create]");
  await page.waitForURL(/[?&]product=created/);
  await login(page, "admin@wellmix.com");
  // Liberado na vitrine: o cliente encomenda pela tela dele.
  await page.goto(registrationUrl);
  await page.click("[data-request-product-release]");
  await page.waitForURL(/[?&]product=released/);
  await page.goto("/app/supplier-requests");
  // O pedido só nasce pela tela de criação do pedido (dono, 01/12/2026;
  // docs/INQUIRY_ORDER.md, seção 8): o botão da linha leva até ela.
  await page.locator(`[data-request-to-order="${requestId}"]`).click();
  await page.waitForURL(/\/app\/supplier-requests\/[^/?]+\/order$/);
  await expect(
    page.locator(
      `[data-inquiry-order-line="${requestId}"] input[type=checkbox]`,
    ),
  ).toBeChecked();
  // Só um Comprador cria o pedido (dono, 16/12/2026; docs/INQUIRY_ORDER.md,
  // seção 18): o administrador não; o Comprador abre a mesma tela.
  const orderPageUrl = page.url();
  await login(page, "operador@wellmix.com");
  await page.goto(orderPageUrl);
  // Ocupação mínima para criar o pedido (docs/INQUIRY_ORDER.md, seção 14).
  await fillInquiryOrderContainer(page, requestId);
  await clickPastOccupancyGate(
    page,
    page.locator("[data-inquiry-order-submit]"),
  );
  await page.waitForURL(/[?&]created=/);
  const createdHref = await page
    .locator("[data-inquiry-order-created]")
    .getByRole("link", { name: "Abrir o pedido" })
    .getAttribute("href");
  // De volta ao administrador para o resto do caminho.
  await login(page, "admin@wellmix.com");
  await page.goto(createdHref!);
  await page.waitForURL(/\/app\/orders\/[^/?]+$/);
  return page.url().split("?")[0];
}
