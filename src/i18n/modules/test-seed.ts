/**
 * Dicionário do módulo "testSeed" (Configurações → Carga de teste;
 * docs/CARGA_TESTE.md): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "testSeed.link": "Carga de teste",
  "testSeed.title": "Carga de teste",
  "testSeed.subtitle":
    "Books, Pre-orders, cotações, pedidos e entregas de mentira, parados em cada passo do portal, para exercitar as pendências de todos os perfis. Tudo leva [TESTE] no nome, é apagado e recolocado a cada 2 horas e nunca vai ao Sankhya.",
  "testSeed.on": "Carga ligada.",
  "testSeed.off":
    "Carga desligada: não há nenhum item de teste no portal por aqui.",
  "testSeed.enabled": "Ligar a carga de teste",
  "testSeed.enabled.hint":
    "Ligar grava os itens na hora. Desligar apaga tudo o que é de teste, inclusive o que foi feito em cima deles.",
  "testSeed.external": "Mostrar todos os testes aos perfis de fora",
  "testSeed.external.hint":
    "Vale para a Visão (Fornecedor, Cliente, Agência...). Desmarcado, um perfil de fora só vê o teste depois que alguém agiu nele pelo lado da Wellmix. Os parceiros de verdade nunca veem os testes, com ou sem esta chave.",
  "testSeed.save": "Salvar",
  "testSeed.saved": "Carga de teste salva.",
  "testSeed.restore": "Restaurar agora",
  "testSeed.restoring": "Restaurando...",
  "testSeed.restored": "Testes apagados e recolocados.",
  "testSeed.last":
    "Última restauração: {when} ({rows} registros, {seconds} s).",
  "testSeed.lastError": "A última restauração falhou em {when}: {error}",
  "testSeed.next": "Próxima restauração automática: {when}.",
  "testSeed.running": "Há uma restauração em andamento.",
  "testSeed.how": "Como testar",
  "testSeed.how.1":
    "Como Wellmix: use o seu login; os itens [TESTE] estão nas Pendências e nas telas de sempre.",
  "testSeed.how.2":
    "Como outro perfil: escolha o perfil em Visão, na barra de cima. Nos itens [TESTE] a ação grava como aquele perfil e o item vai para o próximo passo.",
  "testSeed.how.3":
    "Na Visão, com a carga ligada, abrem também as telas que a fase do go-live ainda não liberou.",
  "testSeed.scenarios": "O que a carga coloca ({n} situações)",
  "testSeed.error.running":
    "Já existe uma restauração em andamento. Espere um minuto e tente de novo.",
  "testSeed.error": "Não foi possível concluir ({code}).",
};

export const en: Record<keyof typeof pt, string> = {
  "testSeed.link": "Test load",
  "testSeed.title": "Test load",
  "testSeed.subtitle":
    "Mock books, pre-orders, quotes, orders and deliveries, waiting at every step of the portal, to exercise the pending tasks of all profiles. Everything carries [TESTE] in its name, is deleted and put back every 2 hours and never goes to Sankhya.",
  "testSeed.on": "Load on.",
  "testSeed.off": "Load off: there are no test items in the portal from here.",
  "testSeed.enabled": "Turn on the test load",
  "testSeed.enabled.hint":
    "Turning it on saves the items right away. Turning it off deletes everything that is a test, including what was done on top of it.",
  "testSeed.external": "Show all tests to outside profiles",
  "testSeed.external.hint":
    "Applies to the View (Supplier, Customer, Agency...). Unchecked, an outside profile only sees a test after someone acted on it from the Wellmix side. Real partners never see the tests, with or without this switch.",
  "testSeed.save": "Save",
  "testSeed.saved": "Test load saved.",
  "testSeed.restore": "Restore now",
  "testSeed.restoring": "Restoring...",
  "testSeed.restored": "Tests deleted and put back.",
  "testSeed.last": "Last restore: {when} ({rows} records, {seconds} s).",
  "testSeed.lastError": "The last restore failed at {when}: {error}",
  "testSeed.next": "Next automatic restore: {when}.",
  "testSeed.running": "A restore is in progress.",
  "testSeed.how": "How to test",
  "testSeed.how.1":
    "As Wellmix: use your own login; the [TESTE] items are in Pending tasks and on the usual screens.",
  "testSeed.how.2":
    "As another profile: choose the profile in View, on the top bar. On [TESTE] items the action is saved as that profile and the item moves to the next step.",
  "testSeed.how.3":
    "In the View, with the load on, screens not yet released in the go-live phase also open.",
  "testSeed.scenarios": "What the load includes ({n} situations)",
  "testSeed.error.running":
    "A restore is already in progress. Wait a minute and try again.",
  "testSeed.error": "Could not finish ({code}).",
};

export const zh: Record<keyof typeof pt, string> = {
  "testSeed.link": "测试数据",
  "testSeed.title": "测试数据",
  "testSeed.subtitle":
    "模拟的 Book、Pre-order、报价、订单和交货，停留在门户的每个步骤，用于演练所有角色的待办事项。所有名称均带 [TESTE]，每 2 小时删除并重新放置，且从不发送到 Sankhya。",
  "testSeed.on": "测试数据已开启。",
  "testSeed.off": "测试数据已关闭：门户中没有由此产生的测试项目。",
  "testSeed.enabled": "开启测试数据",
  "testSeed.enabled.hint":
    "开启后立即写入项目。关闭会删除所有测试内容，包括在其上进行的操作。",
  "testSeed.external": "向外部角色显示所有测试",
  "testSeed.external.hint":
    "适用于视图（供应商、客户、代理机构等）。未勾选时，外部角色只有在 Wellmix 一方对测试进行操作后才能看到。无论是否开启，真实合作伙伴都看不到测试。",
  "testSeed.save": "保存",
  "testSeed.saved": "测试数据设置已保存。",
  "testSeed.restore": "立即恢复",
  "testSeed.restoring": "正在恢复...",
  "testSeed.restored": "测试已删除并重新放置。",
  "testSeed.last": "上次恢复：{when}（{rows} 条记录，{seconds} 秒）。",
  "testSeed.lastError": "上次恢复于 {when} 失败：{error}",
  "testSeed.next": "下次自动恢复：{when}。",
  "testSeed.running": "正在进行恢复。",
  "testSeed.how": "如何测试",
  "testSeed.how.1":
    "以 Wellmix 身份：使用您自己的账号；[TESTE] 项目在待办事项和常用页面中。",
  "testSeed.how.2":
    "以其他角色身份：在顶部栏的“视图”中选择角色。在 [TESTE] 项目上，操作会以该角色保存，项目进入下一步。",
  "testSeed.how.3": "开启测试数据后，视图中也会打开上线阶段尚未开放的页面。",
  "testSeed.scenarios": "测试数据包含的内容（{n} 种情况）",
  "testSeed.error.running": "已有恢复正在进行。请稍等一分钟后重试。",
  "testSeed.error": "无法完成（{code}）。",
};
