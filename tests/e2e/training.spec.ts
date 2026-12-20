import { expect, test, type Page } from "./fixtures";
import { login, openSettingsTab, PASSWORD } from "./helpers";

/*
 * Treinamento do Portal (dono, 16/11/2026; docs/TRAINING.md): o capelo na
 * barra vermelha, entre o seletor de idiomas e as mensagens, abre a página
 * (só o título, área de conteúdo em branco) para todo login, da equipe e de
 * fora, pelo ícone e pelo endereço. A barra continua alinhada no notebook, no
 * iPad e no celular.
 */

const TITLE = "Treinamento do Portal";

/** O título e o texto do ícone em cada idioma do portal. */
const TEXT = {
  pt: TITLE,
  en: "Portal Training",
  zh: "门户培训",
} as const;
type Lang = keyof typeof TEXT;

/**
 * O idioma em que o login vê o portal (o `lang` da página). O seletor da
 * barra só aparece para quem pode trocar (regra do país, dono, 19/12/2026).
 */
async function langOf(page: Page): Promise<Lang> {
  const tag = await page.locator("html").getAttribute("lang");
  const value = tag?.slice(0, 2);
  expect(value && value in TEXT, `idioma ${value}`).toBeTruthy();
  return value as Lang;
}

/**
 * Todas as contas de demonstração: a equipe Wellmix e cada tipo de parceiro,
 * cada uma no idioma do próprio login (fornecedores e a agência da China em
 * chinês, o fornecedor B e o armador em inglês, os demais em português).
 */
const ACCOUNTS = [
  { email: "admin@wellmix.com", who: "administrador" },
  { email: "operador@wellmix.com", who: "comprador e planner" },
  { email: "vendas@wellmix.com", who: "vendas" },
  { email: "diretoria@wellmix.com", who: "diretoria de compras" },
  { email: "juridico@wellmix.com", who: "jurídico" },
  { email: "joao@lojista.com", who: "cliente" },
  { email: "supplier.a@china.com", who: "fornecedor" },
  { email: "supplier.b@china.com", who: "fornecedor (inglês)" },
  { email: "agencia@design.com", who: "agência de design" },
  { email: "despachante@comex.com", who: "despachante" },
  { email: "armador@maritima.com", who: "armador" },
  { email: "transportadora@rodo.com", who: "transportadora" },
  { email: "comex@assessoria.com", who: "assessoria de comex" },
  { email: "agente@cargo.com", who: "agente de carga" },
  { email: "ocp@certifica.com", who: "certificadora" },
  { email: "agencia@marketing.cn", who: "agência de marketing" },
];

/** O capelo da barra vermelha. */
const icon = (page: Page) =>
  page.locator("[data-app-header] [data-training-link]");

/** Logins que veem os cursos antes da liberação (administradores e o Well). */
const PREVIEW = new Set(["admin@wellmix.com"]);

/**
 * A página: o título e a área de conteúdo, em branco antes da liberação
 * (seção 7, 15/12/2026); o administrador vê os cinco cursos em prévia
 * (as boas-vindas ao portal e os quatro por papel).
 */
async function expectTrainingPage(page: Page, title = TITLE, email = "") {
  await expect(page).toHaveURL(/\/app\/training$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  if (PREVIEW.has(email))
    await expect(page.locator("[data-training-course]")).toHaveCount(6);
  else await expect(page.locator("[data-training-content]")).toBeEmpty();
}

/** Configurações → Acesso e manutenção: "Treinamento liberado para os usuários". */
async function setTrainingReleased(page: Page, on: boolean) {
  await openSettingsTab(page, "acesso");
  const select = page.locator("[data-setting-training-released]");
  await select.selectOption(on ? "true" : "false");
  await select.evaluate((el) =>
    (el as HTMLSelectElement).form!.requestSubmit(),
  );
  await page.waitForURL(/\/app\/settings\?ok=1/);
}

/** Configurações → Acesso e manutenção: "Telas liberadas pelo treinamento" (seção 8). */
async function setTrainingGate(page: Page, on: boolean) {
  await openSettingsTab(page, "acesso");
  const select = page.locator("[data-setting-training-gate]");
  await select.selectOption(on ? "true" : "false");
  await select.evaluate((el) =>
    (el as HTMLSelectElement).form!.requestSubmit(),
  );
  await page.waitForURL(/\/app\/settings\?ok=1/);
}

/** Posição (na tela) do primeiro elemento à vista do seletor, ou null. */
async function header(page: Page) {
  return page.evaluate(() => {
    const box = (selector: string) => {
      for (const el of document.querySelectorAll(selector)) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0)
          return {
            left: r.left,
            right: r.right,
            width: r.width,
            height: r.height,
            cy: r.top + r.height / 2,
          };
      }
      return null;
    };
    const bar = document.querySelector("[data-app-header]")!;
    const b = bar.getBoundingClientRect();
    return {
      viewport: window.innerWidth,
      pageWidth: document.documentElement.scrollWidth,
      bar: { height: b.height, cy: b.top + b.height / 2 },
      logo: box('[data-app-header] a[href="/app"]'),
      locale: box("[data-app-header] [data-locale-switcher]"),
      training: box("[data-app-header] [data-training-link]"),
      messages: box("[data-app-header] [data-messages-link]"),
      bell: box("[data-app-header] [data-notifications-bell]"),
    };
  });
}

test.describe("Treinamento do Portal", () => {
  test("o capelo abre a tela para a equipe e para quem é de fora, também pelo endereço", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const seen = new Set<Lang>();
    for (const account of ACCOUNTS) {
      await test.step(account.who, async () => {
        await login(page, account.email);
        const lang = await langOf(page);
        seen.add(lang);
        const text = TEXT[lang];
        // Texto de ajuda e nome acessível do botão, no idioma do login.
        await expect(icon(page)).toBeVisible();
        await expect(icon(page)).toHaveAttribute("title", text);
        await expect(icon(page)).toHaveAttribute("aria-label", text);
        // Entre o seletor de idiomas e as mensagens.
        const bar = await header(page);
        // O seletor só existe para quem pode trocar de idioma: o
        // administrador (os três) e a empresa da China (chinês e inglês).
        const choices = await page
          .locator("[data-app-header] [data-locale-switcher] button")
          .count();
        expect(choices, account.who).toBe(
          account.email === "admin@wellmix.com" ? 3 : lang === "pt" ? 0 : 2,
        );
        if (bar.locale)
          expect(bar.training!.left).toBeGreaterThanOrEqual(bar.locale.right);
        if (bar.messages)
          expect(bar.training!.right).toBeLessThanOrEqual(bar.messages.left);
        // O clique abre a tela dentro do layout do portal (barra e menu).
        await page
          .locator("[data-app-header]")
          .getByRole("link", { name: text })
          .click();
        await expectTrainingPage(page, text, account.email);
        await expect(page.locator("[data-app-header]")).toBeVisible();
        // O endereço direto também abre.
        await page.goto("/app/training");
        await expectTrainingPage(page, text, account.email);
      });
    }
    // Os três idiomas passaram pelos logins de verdade.
    expect([...seen].sort()).toEqual(["en", "pt", "zh"]);
  });

  test("Portal de treinamento em prévia: só o administrador vê os cursos", async ({
    page,
  }) => {
    // docs/TRAINING.md, seção 5 (dono, 07/12/2026): administradores e os
    // logins do Well. Desde 10/12/2026 (seção 6), o quadro abre a entrada
    // com todos os cursos; desde 15/12/2026 (seção 7), os cursos aparecem
    // em cards e o painel de acompanhamento fica no alto.
    await login(page, "admin@wellmix.com");
    await page.goto("/app/training?lang=pt");
    const preview = page.locator("[data-training-preview='inicio']");
    await expect(preview).toBeVisible();
    await expect(page.locator("[data-training-course]")).toHaveCount(6);
    await expect(page.locator("[data-training-panel-link]")).toBeVisible();
    await expect(page.locator("[data-training-player]")).toHaveAttribute(
      "src",
      "/app/training/inicio/pt/index.html",
    );
    await preview.locator("[data-training-lang='zh']").click();
    await expect(page).toHaveURL(/\/app\/training\?lang=zh$/);
    await expect(page.locator("[data-training-player]")).toHaveAttribute(
      "src",
      "/app/training/inicio/zh/index.html",
    );
    for (const email of ["operador@wellmix.com", "supplier.a@china.com"]) {
      await login(page, email);
      await page.goto("/app/training");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("[data-training-preview]")).toHaveCount(0);
      for (const path of ["inicio/pt/index.html", "equipe/pt/index.html"]) {
        const res = await page.request.get(`/app/training/${path}`);
        expect(res.status(), `${email} ${path}`).toBe(404);
      }
    }
  });

  test("endereço direto sem login: entra e volta ao Treinamento", async ({
    page,
  }) => {
    await page.context().clearCookies();
    await page.goto("/app/training");
    await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Ftraining$/);
    await page.getByLabel(/e-mail|email|邮箱/i).fill("joao@lojista.com");
    await page.getByLabel(/senha|password|密码/i).fill(PASSWORD);
    await page.getByRole("button", { name: /entrar|sign in|登录/i }).click();
    await page.waitForURL(/\/app\/training$/);
    await expectTrainingPage(page);
  });

  test("PT, EN e ZH: o título e o texto do ícone", async ({ page }) => {
    // O fornecedor da China entra em chinês e só troca para o inglês (regra
    // do país); a troca termina no idioma dele, para não mudar o login dos
    // outros testes. O português, pelo administrador (os três idiomas).
    await login(page, "supplier.a@china.com");
    await page.goto("/app/training");
    await expectTrainingPage(page, TEXT.zh);
    const switcher = page.locator("[data-app-header] [data-locale-switcher]");
    await expect(switcher.locator('button[data-locale="pt"]')).toHaveCount(0);
    for (const lang of ["en", "zh"] as const) {
      await switcher.locator(`button[data-locale="${lang}"]`).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        TEXT[lang],
      );
    }
    await login(page, "admin@wellmix.com");
    await page.goto("/app/training");
    for (const lang of ["en", "zh", "pt"] as const) {
      await switcher.locator(`button[data-locale="${lang}"]`).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        TEXT[lang],
      );
      await expect(icon(page)).toHaveAttribute("title", TEXT[lang]);
      await expect(icon(page)).toHaveAttribute("aria-label", TEXT[lang]);
    }
  });

  test("a barra vermelha continua alinhada no notebook, no iPad e no celular", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const SIZES = [
      { name: "desktop", width: 1920, height: 1080 },
      { name: "desktop médio", width: 1440, height: 900 },
      { name: "notebook", width: 1280, height: 800 },
      { name: "iPad Pro em pé", width: 1024, height: 1366 },
      { name: "iPad deitado", width: 1180, height: 820 },
      { name: "iPad em pé", width: 820, height: 1180 },
      { name: "iPad mini em pé", width: 768, height: 1024 },
      { name: "celular deitado", width: 844, height: 390 },
      { name: "celular", width: 390, height: 844 },
      { name: "celular Android", width: 360, height: 800 },
      { name: "celular pequeno", width: 320, height: 568 },
    ];
    for (const email of ["admin@wellmix.com", "joao@lojista.com"]) {
      await login(page, email);
      for (const size of SIZES) {
        await test.step(`${email} · ${size.name}`, async () => {
          await page.setViewportSize({
            width: size.width,
            height: size.height,
          });
          await page.goto("/app/training");
          await expectTrainingPage(page, TITLE, email);
          const bar = await header(page);
          const where = `${email} · ${size.name}`;
          // Uma faixa só, da mesma altura (h-14).
          expect(Math.round(bar.bar.height), where).toBe(56);
          // Nada passa da largura da tela.
          expect(bar.pageWidth, where).toBeLessThanOrEqual(bar.viewport);
          const { training, messages, bell, locale, logo } = bar;
          expect(training, where).not.toBeNull();
          expect(messages, where).not.toBeNull();
          expect(bell, where).not.toBeNull();
          // Mesmo tamanho dos ícones de mensagens e do sino.
          for (const other of [messages!, bell!]) {
            expect(training!.width, where).toBe(other.width);
            expect(training!.height, where).toBe(other.height);
          }
          expect(Math.round(training!.width), where).toBe(36);
          // Centrados na altura da barra, na mesma linha.
          for (const item of [training!, messages!, bell!, locale, logo])
            if (item)
              expect(Math.abs(item.cy - bar.bar.cy), where).toBeLessThanOrEqual(
                1,
              );
          // Ordem e espaçamento: [idiomas] capelo · mensagens · sino.
          expect(training!.right, where).toBeLessThanOrEqual(messages!.left);
          expect(messages!.right, where).toBeLessThanOrEqual(bell!.left);
          expect(
            Math.abs(
              messages!.left - training!.right - (bell!.left - messages!.right),
            ),
            where,
          ).toBeLessThanOrEqual(0.5);
          // O sino fica na margem direita da barra, dentro da tela.
          expect(bell!.right, where).toBeLessThanOrEqual(bar.viewport - 15);
          // Do celular (abaixo de 768 px) o idioma fica no menu; do iPad
          // para cima, na barra, logo antes do capelo.
          // O cliente do Brasil só vê português: sem seletor (regra do país).
          if (size.width < 768 || email !== "admin@wellmix.com")
            expect(locale, where).toBeNull();
          else {
            expect(locale, where).not.toBeNull();
            expect(locale!.right, where).toBeLessThanOrEqual(training!.left);
          }
          // A marca não encosta no grupo da direita.
          const first = locale ?? training!;
          expect(logo!.right, where).toBeLessThan(first.left);
        });
      }
    }
  });

  test("telas pelo treinamento: o menu mostra o cadeado e o endereço leva ao curso que falta", async ({
    page,
  }) => {
    // docs/TRAINING.md, seção 8 (dono, 20/12/2026).
    test.setTimeout(180_000);
    await login(page, "admin@wellmix.com");
    await setTrainingReleased(page, true);
    await setTrainingGate(page, true);
    try {
      // O administrador nunca é travado.
      await page.goto("/app/ncm-items");
      await expect(page).toHaveURL(/\/app\/ncm-items/);
      await expect(page.locator("[data-nav-locked]")).toHaveCount(0);

      await login(page, "despachante@comex.com");
      // O grupo com a Mesa do NCM abre pelo nome (fechado por padrão).
      const ncm = page.locator(
        '[data-sidebar] [data-nav-link="/app/ncm-items"]',
      );
      if (!(await ncm.count()))
        await page
          .locator("[data-sidebar] [data-nav-group]", {
            has: page.locator("button"),
          })
          .filter({ hasText: /Meus|pedidos|books/i })
          .first()
          .locator("button")
          .first()
          .click();
      await expect(ncm).toHaveAttribute("data-nav-locked", "1");
      await expect(ncm.locator("[data-nav-lock]")).toBeVisible();
      await expect(ncm).toHaveAttribute("href", /\/app\/training\?locked=/);
      // Os passos soltos do menu (fora dos grupos) também.
      await expect(
        page.locator(
          '[data-sidebar] [data-nav-link="/app/flow/delivery/cargo-presence"]',
        ),
      ).toHaveAttribute("data-nav-locked", "1");
      // O início (as Pendências do parceiro) fica sempre aberto.
      await expect(
        page.locator('[data-sidebar] [data-nav-link="/app"]'),
      ).not.toHaveAttribute("data-nav-locked", "1");
      // Endereço direto: o Treinamento explica e abre o curso (as boas-vindas primeiro).
      await page.goto("/app/ncm-items");
      await expect(page).toHaveURL(/\/app\/training\?locked=boas-vindas/);
      await expect(page.locator("[data-training-locked]")).toBeVisible();
    } finally {
      await login(page, "admin@wellmix.com");
      await setTrainingGate(page, false);
      await setTrainingReleased(page, false);
    }
    // Desligada a chave, o despachante volta a abrir a tela.
    await login(page, "despachante@comex.com");
    await page.goto("/app/ncm-items");
    await expect(page).toHaveURL(/\/app\/ncm-items/);
  });

  test("liberado: cada login vê só o curso dele, o painel acompanha e o administrador libera a mais", async ({
    page,
  }) => {
    // docs/TRAINING.md, seção 7 (dono, 15/12/2026).
    test.setTimeout(240_000);
    await login(page, "admin@wellmix.com");
    await page.goto("/app/training/panel");
    await expect(page.locator("[data-training-released]")).toHaveAttribute(
      "data-training-released",
      "false",
    );
    await setTrainingReleased(page, true);

    // Fornecedor (master da empresa): as boas-vindas, Usuários da empresa e
    // o curso do Fornecedor.
    await login(page, "supplier.a@china.com");
    await page.goto("/app/training");
    await expect(page.locator("[data-training-course]")).toHaveCount(3);
    await expect(
      page.locator("[data-training-course]").first(),
    ).toHaveAttribute("data-training-course", "boas-vindas");
    await expect(
      page.locator("[data-training-course='fornecedor']"),
    ).toBeVisible();
    // Ele é o usuário master da empresa (o primeiro login): vê também o
    // curso "Usuários da empresa" (dono, 19/12/2026; seção 7.13).
    await expect(
      page.locator("[data-training-course='usuarios-empresa']"),
    ).toBeVisible();
    // O fornecedor acompanha o time da empresa dele (dono, 18/12/2026): o painel
    // abre só com os logins da empresa e sem liberar cursos.
    await expect(page.locator("[data-training-panel-link]")).toBeVisible();
    expect((await page.request.get("/app/training/panel")).status()).toBe(200);
    expect(
      (await page.request.get("/api/training/progress?course=equipe")).status(),
    ).toBe(403);
    // O player grava: abriu, passou no quiz do módulo e na prova final.
    const post = (data: Record<string, unknown>) =>
      page.request.post("/api/training/progress", {
        data: { course: "fornecedor", lang: "zh", ...data },
      });
    const outline = [
      { id: "1", title: "M1", duration: 100, practices: 1 },
      { id: "F", title: "Final", final: true },
    ];
    expect((await post({ module: "1", type: "open", outline })).ok()).toBe(
      true,
    );
    expect((await post({ module: "1", type: "quiz", score: 80 })).ok()).toBe(
      true,
    );
    const done = await post({
      module: "F",
      type: "final",
      attempt: 1,
      score: 80,
      correct: 4,
      total: 5,
    });
    expect((await done.json()).recorded).toBe(true);
    const state = await (
      await page.request.get("/api/training/progress?course=fornecedor")
    ).json();
    expect(state.final.attempts).toHaveLength(1);
    await page.goto("/app/training");
    await expect(
      page.locator(
        "[data-training-course='fornecedor'] [data-training-progress]",
      ),
    ).toHaveAttribute("data-training-progress", "100");
    // O painel do time: só a empresa dele, sem liberar cursos.
    await page.goto("/app/training/panel");
    await expect(
      page.locator("[data-training-row='supplier.a@china.com:fornecedor']"),
    ).toBeVisible();
    await expect(
      page.locator("[data-training-row^='supplier.b@china.com:']"),
    ).toHaveCount(0);
    await expect(page.locator("[data-training-grants]")).toHaveCount(0);
    expect(
      (await page.request.get("/app/training/panel/export")).status(),
    ).toBe(200);

    // Despachante (master da empresa): as boas-vindas, Usuários da empresa e
    // o curso dele; cliente: só as boas-vindas.
    await login(page, "despachante@comex.com");
    await page.goto("/app/training");
    await expect(page.locator("[data-training-course]")).toHaveCount(3);
    await expect(
      page.locator("[data-training-course='despachante']"),
    ).toBeVisible();
    await login(page, "joao@lojista.com");
    await page.goto("/app/training");
    await expect(page.locator("[data-training-course]")).toHaveCount(1);
    await expect(
      page.locator("[data-training-course='boas-vindas']"),
    ).toBeVisible();
    await expect(page.locator("[data-training-content]")).not.toBeEmpty();

    // Painel: o fornecedor concluiu; o administrador libera o Despachante a ele.
    await login(page, "admin@wellmix.com");
    await page.goto("/app/training/panel?course=fornecedor&status=passed");
    await expect(
      page.locator("[data-training-row='supplier.a@china.com:fornecedor']"),
    ).toBeVisible();
    const form = page.locator("[data-training-grant-form='user']");
    const select = form.locator("select[name='key']");
    const value = await select.evaluate(
      (el) =>
        [...(el as HTMLSelectElement).options].find((o) =>
          o.text.includes("supplier.a@china.com"),
        )?.value ?? "",
    );
    expect(value).not.toBe("");
    await select.selectOption(value);
    // O curso do master não entra na liberação a mais.
    await expect(
      form.locator("input[name='course'][value='usuarios-empresa']"),
    ).toHaveCount(0);
    await form.locator("input[name='course'][value='despachante']").check();
    await form.getByRole("button").last().click();
    await page.waitForURL(/[?&]saved=1/);
    await expect(
      page.locator(`[data-training-grant='${value}']`),
    ).toBeVisible();

    await login(page, "supplier.a@china.com");
    await page.goto("/app/training");
    await expect(page.locator("[data-training-course]")).toHaveCount(4);

    // Volta como estava: sem o liberado a mais e sem a liberação.
    await login(page, "admin@wellmix.com");
    await page.goto("/app/training/panel");
    const grant = page.locator(`[data-training-grant='${value}']`);
    await grant.locator("input[value='despachante']").uncheck();
    await grant.getByRole("button").click();
    await page.waitForURL(/[?&]saved=1/);
    await expect(page.locator(`[data-training-grant='${value}']`)).toHaveCount(
      0,
    );
    await setTrainingReleased(page, false);
  });
});
