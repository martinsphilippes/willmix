import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";

/*
 * E-mail dos avisos (dono, 21/12/2026, D11; docs/SETTINGS.md, "E-mail dos
 * avisos"): sem as cópias simuladas, a chave nasce desligada, ligar exige o
 * provedor completo, a senha é cifrada e nunca volta para a tela, e com a
 * chave ligada o aviso sai no modelo do tipo, no idioma de quem recebe.
 * O SMTP é trocado por um transporte que só guarda o que sairia.
 */
withTempStore();

type Sent = {
  config: import("@/lib/integrations/email-transport").SmtpConfig;
  message: import("@/lib/integrations/email-transport").MailMessage;
};
const sent: Sent[] = [];
let failWith: string | null = null;
vi.mock("@/lib/integrations/email-transport", () => ({
  openSmtpTransport: vi.fn(
    async (
      config: import("@/lib/integrations/email-transport").SmtpConfig,
    ) => ({
      async send(
        message: import("@/lib/integrations/email-transport").MailMessage,
      ) {
        if (failWith) throw new Error(failWith);
        sent.push({ config, message });
      },
      close() {},
    }),
  ),
}));

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { DEFAULT_SETTINGS, getSettings } = await import("@/lib/settings");
const { notify } = await import("@/lib/services/notifications");
const email = await import("@/lib/services/email-notices");
const { openSmtpTransport } =
  await import("@/lib/integrations/email-transport");
const { translator } = await import("@/i18n");
const { EMAIL_PROVIDER_KEY } = await import("@/lib/email-notices");
type User = import("@/lib/db").User;
type Input = import("@/lib/services/email-notices").EmailSettingsInput;

let admin: User;
let joao: User;
let supplierA: User;

const PASSWORD = "senha-smtp-Secreta-9876";

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  joao = users.find((u) => u.email === "joao@lojista.com")!;
  supplierA = users.find((u) => u.email === "supplier.a@china.com")!;
});

beforeEach(() => {
  sent.length = 0;
  failWith = null;
  vi.mocked(openSmtpTransport).mockClear();
  email.forgetEmailFailureMark();
});

const input = (over: Partial<Input> = {}): Input => ({
  enabled: false,
  host: "smtp.provedor.com",
  port: "587",
  security: "starttls",
  user: "avisos@wellmix.com.br",
  password: "",
  passwordClear: false,
  fromName: "Wellmix",
  fromAddress: "avisos@wellmix.com.br",
  portalUrl: "https://portal.exemplo.com",
  templates: {},
  ...over,
});

async function save(over: Partial<Input> = {}) {
  const plan = await email.planEmailSettings(input(over));
  await email.saveEmailSettings(plan, admin);
  return plan;
}

const copies = (userId: string) =>
  getStore().list("notifications", {
    filter: { userId, channel: ["email", "whatsapp"] },
  });

describe("desligado (como nasce)", () => {
  it("a chave nasce desligada e o aviso só grava o sino: nada sai, nada a mais é gravado", async () => {
    expect(DEFAULT_SETTINGS.emailEnabled).toBe(false);
    expect((await getSettings()).emailEnabled).toBe(false);
    const before = await getStore().list("settings", {});
    await notify(
      { userIds: [joao.id, supplierA.id] },
      { kind: "action", subject: "Desligado", body: "x", link: "/app/tasks" },
    );
    const inapp = await getStore().list("notifications", {
      filter: { userId: joao.id, channel: "inapp", subject: "Desligado" },
    });
    expect(inapp).toHaveLength(1);
    expect(await copies(joao.id)).toHaveLength(0);
    expect(await copies(supplierA.id)).toHaveLength(0);
    expect(openSmtpTransport).not.toHaveBeenCalled();
    const after = await getStore().list("settings", {});
    expect(after.length).toBe(before.length);
  });

  it("ligar sem o provedor completo é recusado", async () => {
    await expect(
      email.planEmailSettings(
        input({ enabled: true, host: "", fromAddress: "" }),
      ),
    ).rejects.toThrow("email_incomplete");
    // Com usuário e sem senha também falta a senha.
    await expect(
      email.planEmailSettings(input({ enabled: true })),
    ).rejects.toThrow("email_incomplete");
  });

  it("valida os campos e as variáveis dos modelos", async () => {
    await expect(
      email.planEmailSettings(input({ port: "70000" })),
    ).rejects.toThrow("email_port_invalid");
    await expect(
      email.planEmailSettings(input({ fromAddress: "não é e-mail" })),
    ).rejects.toThrow("email_address_invalid");
    await expect(
      email.planEmailSettings(input({ host: "smtp exemplo" })),
    ).rejects.toThrow("email_host_invalid");
    await expect(
      email.planEmailSettings(
        input({ templates: { info: { pt: { subject: "Oi {cliente}" } } } }),
      ),
    ).rejects.toThrow("email_template_invalid");
  });
});

describe("a senha é só escrita", () => {
  it("fica cifrada e nunca volta para a tela, para as Configurações nem para a Auditoria", async () => {
    await save({ password: PASSWORD });
    const [row] = await getStore().list("settings", {
      filter: { key: EMAIL_PROVIDER_KEY },
    });
    const stored = row.value as { password: string };
    expect(stored.password.startsWith("v1:")).toBe(true);
    expect(JSON.stringify(row.value)).not.toContain(PASSWORD);

    const view = await email.emailSettingsView();
    const page = JSON.stringify(view);
    expect(page).not.toContain(PASSWORD);
    expect(page).not.toContain(stored.password);
    expect("password" in view.provider).toBe(false);
    expect(view.passwordSet).toBe(true);
    expect(view.provider.passwordSetAt).toBeTruthy();
    expect(view.missing).toEqual([]);

    const settings = JSON.stringify(await getSettings());
    expect(settings).not.toContain(PASSWORD);
    expect(settings).not.toContain(stored.password);

    const log = await getStore().list("audit_log", {
      filter: { action: "settings.email_provider" },
    });
    expect(log.length).toBeGreaterThan(0);
    const logText = JSON.stringify(log);
    expect(logText).not.toContain(PASSWORD);
    expect(logText).not.toContain(stored.password);
    expect(log.at(-1)!.summary).toContain("password");

    // Em branco mantém a gravada (salvar outro campo não apaga a senha).
    await save({ fromName: "Wellmix Avisos" });
    const again = await email.emailSettingsView();
    expect(again.passwordSet).toBe(true);
    expect(again.provider.fromName).toBe("Wellmix Avisos");
  });
});

describe("ligado e completo", () => {
  it("envia no modelo do tipo, no idioma de quem recebe, com as variáveis trocadas", async () => {
    await save({
      enabled: true,
      templates: {
        action: {
          pt: {
            subject: "[{pedido}] {assunto}",
            body: "Oi, {nome}.\n{mensagem}\nAbra: {link}",
          },
        },
      },
    });
    expect(await email.emailSwitchOn()).toBe(true);
    const log = await getStore().list("audit_log", {
      filter: {
        action: ["settings.email_enabled", "settings.email_templates"],
      },
    });
    expect(log.map((l) => l.action).sort()).toEqual([
      "settings.email_enabled",
      "settings.email_templates",
    ]);

    const order = await getStore().create("orders", {
      number: 4321,
      requestId: "req-x",
      customerId: "cliente-joao",
      supplierId: "fornecedor-a",
      status: "PACKAGING",
      currentStageId: null,
      agencyId: null,
      brokerId: null,
      ocpId: null,
      flow: "supplier_request",
    } as never);
    const link = `/app/orders/${order.id}`;
    await notify(
      { userIds: [joao.id, supplierA.id] },
      {
        kind: "action",
        link,
        text: (t) => ({
          subject: t("notif.stage.subject", {
            n: 4321,
            stage: t("stage.PREPARATION"),
          }),
          body: t("notif.stage.body", { items: "A" }),
        }),
      },
    );
    expect(sent).toHaveLength(2);
    const pt = translator("pt");
    const toJoao = sent.find((s) => s.message.to === joao.email)!;
    expect(toJoao.message.subject).toBe(
      `[4321] ${pt("notif.stage.subject", { n: 4321, stage: pt("stage.PREPARATION") })}`,
    );
    expect(toJoao.message.text).toBe(
      `Oi, ${joao.name}.\n${pt("notif.stage.body", { items: "A" })}\nAbra: https://portal.exemplo.com${link}`,
    );
    expect(toJoao.message.html).toContain(
      `<a href="https://portal.exemplo.com${link}">`,
    );
    // A senha só chega decifrada ao transporte.
    expect(toJoao.config).toMatchObject({
      host: "smtp.provedor.com",
      port: 587,
      security: "starttls",
      password: PASSWORD,
      fromAddress: "avisos@wellmix.com.br",
    });
    // O fornecedor em chinês recebe o modelo padrão em chinês.
    const zh = translator("zh");
    const toSupplier = sent.find((s) => s.message.to === supplierA.email)!;
    expect(toSupplier.message.subject).toBe(
      zh("emailNotice.tpl.action.subject").replace(
        "{assunto}",
        zh("notif.stage.subject", { n: 4321, stage: zh("stage.PREPARATION") }),
      ),
    );
    expect(toSupplier.message.text).toContain(supplierA.name);
    // E nenhuma linha a mais na tabela de avisos.
    expect(await copies(joao.id)).toHaveLength(0);
  });

  it("aviso só do sino (chat) e login sem e-mail ficam de fora", async () => {
    await notify(
      { userIds: [joao.id] },
      { subject: "Mensagem", body: "chat", inAppOnly: true },
    );
    expect(sent).toHaveLength(0);
    const named = await getStore().create("users", {
      ...joao,
      id: undefined,
      email: "fornecedor.x@login.wellmix.invalid",
      name: "Fornecedor X",
    } as never);
    expect(
      await notify(
        { userIds: [named.id] },
        { subject: "Sem caixa", body: "x" },
      ),
    ).toBe(1);
    expect(sent).toHaveLength(0);
  });

  it("falha do provedor não derruba o aviso do sino e fica registrada", async () => {
    failWith = `535 Authentication failed for ${PASSWORD}`;
    await expect(
      notify({ userIds: [joao.id] }, { subject: "Falhou", body: "x" }),
    ).resolves.toBe(1);
    const inapp = await getStore().list("notifications", {
      filter: { userId: joao.id, channel: "inapp", subject: "Falhou" },
    });
    expect(inapp).toHaveLength(1);
    const view = await email.emailSettingsView();
    expect(view.lastFailure?.error).toContain("535 Authentication failed");
    expect(view.lastFailure?.error).not.toContain(PASSWORD);
  });

  it("e-mail de teste: para o administrador; a falha traz a resposta do provedor", async () => {
    const ok = await email.sendTestEmail(admin);
    expect(ok.code).toBe("ok");
    expect(sent.map((s) => s.message.to)).toEqual([admin.email]);
    expect(sent[0].message.subject).toContain(
      translator("pt")("emailNotice.test.subject"),
    );
    failWith = "Connection timeout";
    const bad = await email.sendTestEmail(admin);
    expect(bad).toMatchObject({ code: "failed", error: "Connection timeout" });
    expect((await email.emailSettingsView()).lastTest?.code).toBe("failed");
  });

  it("desligar: nada mais sai, e o teste diz que está desligado", async () => {
    await save({ enabled: false });
    await notify({ userIds: [joao.id] }, { subject: "Depois", body: "x" });
    expect(sent).toHaveLength(0);
    expect((await email.sendTestEmail(admin)).code).toBe("off");
    expect(sent).toHaveLength(0);
    const log = await getStore().list("audit_log", {
      filter: { action: "settings.email_disabled" },
    });
    expect(log).toHaveLength(1);
  });

  it("modelo igual ao padrão ou em branco não é guardado", async () => {
    const pt = translator("pt");
    const plan = await email.planEmailSettings(
      input({
        templates: {
          action: { pt: { subject: "", body: "" } },
          info: {
            pt: {
              subject: pt("emailNotice.tpl.info.subject"),
              body: pt("emailNotice.tpl.info.body"),
            },
          },
        },
      }),
    );
    expect(plan.templates.action?.pt).toBeUndefined();
    expect(plan.templates.info).toBeUndefined();
    expect(plan.templatesChanged).toEqual([
      "action.pt.subject",
      "action.pt.body",
    ]);
  });
});
