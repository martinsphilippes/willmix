import { expect, test, type Page } from "./fixtures";
import { login } from "./helpers";

/*
 * Minhas pendências do fornecedor e da Trading (dono, 16/11/2026): a faixa
 * "Etapas que chegam até você" segue, depois do Die Cut, Assinar o pedido →
 * Confirmar sinal → Inspeção → Amostra → Transportadora → Carregamento →
 * Invoice, onde o serviço da Trading termina. O visual e os filtros são os
 * de antes (o login de demonstração do fornecedor A usa o chinês). "Ficha de
 * compra" e "Aprovar a arte" saíram (dono, 17/12/2026): não são passos dele
 * no mapa, e o link antigo abre a lista inteira.
 */

const steps = (page: Page) =>
  page.locator("[data-supplier-flow] [data-supplier-step]");

test("fornecedor e Trading: a linha do tempo vai do Book à Invoice", async ({
  page,
}) => {
  await login(page, "supplier.a@china.com");
  await page.goto("/app/tasks");

  // As 11 etapas, na ordem do mapa, numeradas de 1 a 11.
  expect(
    await steps(page).evaluateAll((els) =>
      els.map((el) => el.getAttribute("data-supplier-step")),
    ),
  ).toEqual([
    "booking",
    "request",
    "sampling",
    // Contrato antes da Embalagem (dono, 17/12/2026).
    "sign",
    "dieline",
    "deposit",
    "inspection",
    "sample",
    "carrier",
    "loading",
    "invoice",
  ]);
  const labels = (
    await steps(page).locator("[data-supplier-step-label]").allInnerTexts()
  ).map((x) => x.trim());
  expect(labels.slice(3)).toEqual([
    "签署订单",
    "刀模 (Die Cut)",
    "确认定金",
    "验货",
    "样品",
    "拖车公司",
    "装柜",
    "发票",
  ]);
  await expect(steps(page).last()).toContainText("11");
  // A nota: o serviço termina na Invoice.
  await expect(page.locator("[data-supplier-steps]")).toContainText(
    "您的服务到发票为止",
  );

  // Tocar na Invoice filtra a lista e mostra o que fazer nela.
  await steps(page).last().click();
  await page.waitForURL(/type=supplier\.invoice/);
  await expect(steps(page).last()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-supplier-step-help]")).toContainText(
    "您的服务到此结束",
  );

  // Link antigo da etapa Embarque: a tela abre, com a faixa nova.
  const res = await page.goto("/app/tasks?type=supplier.shipping");
  expect(res?.status()).toBe(200);
  await expect(steps(page)).toHaveCount(11);

  // Links antigos de Ficha de compra e Aprovar a arte: a lista inteira, com
  // "Todas as etapas" marcado e nenhuma etapa escolhida.
  for (const old of ["supplier.sheet", "supplier.art"]) {
    const back = await page.goto(`/app/tasks?type=${old}`);
    expect(back?.status()).toBe(200);
    await expect(steps(page)).toHaveCount(11);
    await expect(
      page.locator('[data-task-filter="type:all"]').first(),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.locator("[data-supplier-flow] [aria-pressed=true]"),
    ).toHaveCount(0);
  }
});
