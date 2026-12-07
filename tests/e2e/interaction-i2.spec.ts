import { expect, test } from "@playwright/test";
import {
  bookingSheet,
  createTeamLogin,
  importAndClose,
  testFamily,
  login,
  selectAndOpenSupplierRequest,
  setManualFx,
} from "./helpers";

/*
 * Interação I2 (quadro do projeto, H03 "Consulta e criar pedido"; roteiro em
 * docs/INTERACOES.md, "I2"): Analista Wellmix → Supplier/Trading na consulta,
 * oferta, contraproposta, amostragem e conversa, com os logins de cada lado
 * e SEM atalho de administrador. O administrador só prepara o book (a I1) e
 * cria o login do Comprador; daí em diante, quem age do lado da Wellmix é o
 * Comprador, e o fornecedor é o Supplier do book.
 */

const TAG = `I2${Date.now().toString(36).toUpperCase()}`;
const SUPPLIER = "supplier.a@china.com";

test("I2: Comprador ↔ Supplier na consulta, sem administrador", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const buyerEmail = `comprador.${TAG.toLowerCase()}@wellmix.com`;
  const buyerName = `Comprador ${TAG}`;

  // 0. Preparação (fora da passagem): o book fechado do Supplier A, com um
  // parecido do B, e o login do Comprador só com a função dele.
  await login(page, "admin@wellmix.com");
  await setManualFx(page);
  const lots: string[] = [];
  for (const [supplier, code, name] of [
    ["Shenzhen Supplier A", `${TAG}-A`, `Bowl ${TAG} 500ml`],
    ["Guangzhou Supplier B", `${TAG}-B`, `Bowl ${TAG} lid`],
  ]) {
    await importAndClose(page, bookingSheet(supplier, code, name), supplier, {
      family: testFamily(),
    });
    lots.push(new URL(page.url()).pathname);
  }
  await createTeamLogin(page, buyerName, buyerEmail, ["buyer"]);

  // 1. Consulta: o Comprador escolhe o item na Seleção e a consulta abre
  // direto com o Supplier do book. Ele é o responsável: é para ele que o
  // fornecedor escreve.
  await login(page, buyerEmail);
  // O analista só trabalha na Seleção os books travados para ele (dono,
  // 25/11/2026; docs/BOOKING.md, "Travar books"): trava os dois.
  for (const lot of lots) {
    await page.goto(lot);
    await page.locator("[data-booking-lock]").click();
    await page.waitForURL(/locked=1/);
    await expect(page.locator("[data-booking-lot-held]")).toContainText(
      buyerName,
    );
  }
  const requestUrl = await selectAndOpenSupplierRequest(
    page,
    TAG,
    `${TAG}-A`,
    `${TAG}-B`,
    "Caixa com a marca",
    { cartons: 20 },
  );
  const requestId = requestUrl.split("/").pop()!;
  const itemUrl = `${requestUrl}?view=item`;
  // Antes da oferta, a Wellmix não responde pelo fornecedor.
  await page.goto(itemUrl);
  await expect(page.locator("[data-supplier-answer-form]")).toHaveCount(0);
  await expect(page.locator("[data-supplier-decide-waiting]")).toBeVisible();

  // 2. O que chega ao fornecedor: a consulta está nas Consultas dele e, na
  // tabela, a vez é dele. Ele oferta por cima do preço do book.
  await login(page, SUPPLIER);
  await page.goto("/app/supplier-requests");
  await expect(page.locator(`a[href*="${requestId}"]`).first()).toBeVisible();
  await page.goto(requestUrl);
  await expect(page.locator("[data-supplier-table-row]")).toHaveCount(1);
  await expect(page.locator("[data-supplier-request-alternative]")).toHaveCount(
    0,
  );
  await page.locator("[data-supplier-table-answer-open]").click();
  await page.fill("[data-supplier-table-answer-price-input]", "1,40");
  await page.fill("[data-supplier-table-answer-moq]", "2000");
  await page.selectOption("[data-supplier-table-answer-incoterm]", "FOB");
  await page.click("[data-supplier-table-answer=yes]");
  await page.waitForURL(/[?&]answered=1/);

  // O outro fornecedor não abre a consulta.
  await login(page, "supplier.b@china.com");
  expect((await page.goto(requestUrl))?.status()).toBe(404);

  // 3. Oferta respondida: o Comprador vê a resposta e devolve com
  // contraproposta; sem a resposta do fornecedor, não aprova.
  await login(page, buyerEmail);
  await page.goto(requestUrl);
  await expect(
    page.locator("td[data-supplier-table-pin=status]"),
  ).toHaveAttribute("data-supplier-table-status", "answered");
  await page.goto(itemUrl);
  const propose = page.locator("[data-negotiation-propose-form]");
  await propose.locator("[data-negotiation-price]").fill("1,30");
  await propose.locator("[data-negotiation-lead-time]").fill("35");
  await propose.locator("[data-negotiation-incoterm]").selectOption("FOB");
  await propose.locator("[data-negotiation-text]").fill("Fechamos a 1,30?");
  await page.click("[data-negotiation-propose-submit]");
  await page.waitForURL(/[?&]countered=1/);
  await expect(page.locator("[data-supplier-decide=approved]")).toHaveCount(0);
  await expect(page.locator("[data-supplier-decide-blocked]")).toBeVisible();

  // 4. Conversa: o fornecedor vê a contraproposta, escreve e a mensagem vai
  // para o Comprador (não para o administrador). Depois aceita.
  await login(page, SUPPLIER);
  await page.goto(requestUrl);
  await expect(page.locator("[data-supplier-table-pending]")).toBeVisible();
  await expect(
    page.locator("[data-supplier-table-confirm]"),
  ).toHaveAccessibleName(/1[.,]3 USD/);
  await page.locator("[data-supplier-table-open]").click();
  await page.waitForURL(/[?&]view=item/);
  await expect(page.locator('[data-timeline-entry="proposal"]')).toContainText(
    "Fechamos a 1,30?",
  );
  const chat = page.locator("[data-negotiation-aside] [data-request-chat]");
  await expect(chat.locator("[data-request-chat-sending-as]")).toContainText(
    SUPPLIER,
  );
  await expect(chat.locator("[data-request-chat-sending-to]")).toContainText(
    buyerEmail,
  );
  await chat
    .locator("[data-negotiation-message-text]")
    .fill(`Amostra sai amanhã ${TAG}`);
  await chat.locator("[data-negotiation-message-submit]").click();
  await page.waitForURL(/[?&]negotiation=message/);
  await expect(chat.locator("[data-request-chat-message]")).toHaveCount(1);
  await page.click("[data-negotiation-respond=accept]");
  await page.waitForURL(/[?&]negotiation=accept/);
  await expect(page.locator('[data-timeline-entry="accept"]')).toBeVisible();

  // 5. O Comprador lê a mensagem na conversa (de quem e para quem), responde
  // e aprova com a amostragem pedida.
  await login(page, buyerEmail);
  await page.goto(itemUrl);
  const buyerChat = page.locator(
    "[data-negotiation-aside] [data-request-chat]",
  );
  await expect(buyerChat).toContainText(`Amostra sai amanhã ${TAG}`);
  await expect(
    buyerChat.locator("[data-request-chat-sending-as]"),
  ).toContainText(buyerEmail);
  await expect(
    buyerChat.locator("[data-request-chat-sending-to]"),
  ).toContainText(SUPPLIER);
  await buyerChat
    .locator("[data-negotiation-message-text]")
    .fill("Combinado, aguardo a amostra.");
  await buyerChat.locator("[data-negotiation-message-submit]").click();
  await page.waitForURL(/[?&]negotiation=message/);
  await expect(buyerChat.locator("[data-request-chat-message]")).toHaveCount(2);
  await page.click("[data-supplier-decide=approved]");
  await page.waitForURL(/[?&]decided=approved/);
  const linked = page.locator(
    "[data-linked-asked] [data-linked-resolve=decline]",
  );
  if (await linked.count()) {
    await linked.click();
    await page.waitForURL(/[?&]linked=decline/);
  }
  await page.goto(itemUrl);
  await page.click("[data-sampling-need-toggle=yes]");
  await page.waitForURL(/[?&]samplingNeed=yes/);
  await expect(page.locator("[data-sampling=pending]")).toBeVisible();
  // A vez passa ao fornecedor: carregar a amostragem.
  await page.goto(requestUrl);
  const turnCell = page.locator(
    `[data-supplier-table-row="${requestId}"] [data-supplier-table-turn]`,
  );
  await expect(turnCell).toHaveAttribute(
    "data-supplier-table-turn-step",
    "sampling_send",
  );
  // Fora o administrador, quem age aparece sem o login (privacidade).
  await expect(turnCell.locator("[data-responsible-logins]")).toHaveCount(0);

  // 6. Amostragem: o fornecedor vê a mensagem do Comprador e sobe a amostra.
  await login(page, SUPPLIER);
  await page.goto(itemUrl);
  await expect(
    page.locator("[data-negotiation-aside] [data-request-chat]"),
  ).toContainText("Combinado, aguardo a amostra.");
  await page.setInputFiles("[data-sampling-upload] input[type=file]", {
    name: "amostra.png",
    mimeType: "image/png",
    buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  });
  await page.waitForURL(/[?&]sampling=file/);
  await page.click("[data-sampling-submit]");
  await page.waitForURL(/[?&]sampling=submitted/);

  // 7. A vez volta ao Comprador: valida a amostra, e a consulta não espera
  // mais ninguém.
  await login(page, buyerEmail);
  await page.goto(requestUrl);
  await expect(turnCell).toHaveAttribute("data-supplier-table-turn", "wellmix");
  await page
    .locator(
      `[data-supplier-table-row="${requestId}"] [data-supplier-table-turn-action]`,
    )
    .click();
  await page.waitForURL(/\?view=item#amostragem$/);
  await page.click("[data-sampling-review=approve]");
  await page.waitForURL(/[?&]sampling=approved/);
  await expect(page.locator("[data-sampling=approved]")).toBeVisible();
  await page.goto(requestUrl);
  await expect(turnCell).toHaveAttribute("data-supplier-table-turn", "none");

  // 8. O fornecedor vê a amostra aprovada e nada mais a fazer.
  await login(page, SUPPLIER);
  await page.goto(itemUrl);
  await expect(page.locator("[data-sampling=approved]")).toBeVisible();
  await expect(page.locator("[data-sampling-upload]")).toHaveCount(0);
});
