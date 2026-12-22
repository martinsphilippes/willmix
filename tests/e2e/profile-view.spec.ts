import { expect, test } from "./fixtures";
import { login } from "./helpers";

/*
 * Visão por perfil (dono, 03/12/2026; docs/PROFILE_VIEW.md): o
 * administrador escolhe "Fornecedor" na chave da barra vermelha e vê o
 * portal como o fornecedor (a faixa avisa; o menu é o dele), só consulta;
 * "Sair desta visão" devolve o portal do administrador. Quem não é
 * administrador não tem a chave.
 */
test("visão por perfil: o administrador vê o portal como o Fornecedor", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  const header = page.locator("[data-app-header]");
  const switcher = header.locator("[data-profile-view-switcher]");
  await expect(switcher).toHaveAttribute("data-profile-view-switcher", "mine");
  await switcher.locator("select").selectOption("role:supplier");
  const banner = page.locator("[data-profile-view-banner]");
  await expect(banner).toHaveAttribute(
    "data-profile-view-banner",
    "role:supplier",
  );
  await expect(banner).toContainText("Fornecedor");
  // Menu do fornecedor: sem as telas da equipe (Configurações).
  await expect(page.locator('a[href="/app/settings"]')).toHaveCount(0);
  // P4 (dono, 21/12/2026): um Voltar só por tela, o do portal; o botão da
  // faixa diz o que faz.
  await banner.getByRole("button", { name: "Sair desta visão" }).click();
  await expect(page.locator("[data-profile-view-banner]")).toHaveCount(0);
  await expect(header.locator("[data-profile-view-switcher]")).toHaveAttribute(
    "data-profile-view-switcher",
    "mine",
  );
});

test("visão por perfil: só o administrador tem a chave", async ({ page }) => {
  await login(page, "operador@wellmix.com");
  await expect(page.locator("[data-profile-view-switcher]")).toHaveCount(0);
});
