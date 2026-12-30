import { findStep, PARTNER_FLOW_STEPS } from "@/lib/flow";

/*
 * 1º acesso e 1º download do passo (dono, 17/12/2026; docs/STEP_TOUCHES.md).
 *
 * Pedido do dono: "registrarmos dois tipos de interação que os usuários
 * fazem nas atividades dos passos, quaisquer que sejam: baixar pela primeira
 * vez qualquer artefato do passo; acessar pela primeira vez qualquer tela
 * onde seja possível executar uma atividade do passo. Qualquer dessas ações
 * deve sempre entrar como evento no histórico do passo e figurar como 2
 * colunas da tabela vinculada ao passo". Vale para o portal inteiro e para
 * as próximas telas.
 *
 * Como funciona:
 * - Acesso: toda tela de atividade de um passo está em `STEP_SCREENS` (o
 *   endereço, o passo e o assunto da linha da tabela: o pedido, o book, a
 *   consulta…). O portal avisa o servidor quando a tela abre
 *   (`StepTouchBeacon`, no layout) e o servidor grava a 1ª vez do login.
 *   Tela nova de passo entra aqui (o teste `step-touch-rule` reprova a que
 *   não entrar nem estiver em `NOT_STEP_SCREENS` com o motivo).
 * - Download: todo arquivo passa por `/api/files/<id>` e todo artefato
 *   gerado (contrato, memorial, planilhas) pela rota dele; a rota grava a 1ª
 *   vez do login no passo da tela de onde se baixou (o endereço de origem)
 *   ou, sem ele, no passo do próprio arquivo.
 * - As colunas (decisão do dono, 17/12/2026: "Quem é de fora"): para a
 *   Wellmix, a 1ª vez de quem é de fora (fornecedor, agência, despachante…);
 *   para quem é de fora, a 1ª vez da empresa dele. No passo em que só a
 *   Wellmix age (Seleção, Estratégia, Cadastrar produto…), a 1ª vez de
 *   qualquer login. O histórico mostra a 1ª vez de cada login.
 *
 * Regra pura: sem banco (as telas e o navegador importam).
 */

export type StepTouchKind = "access" | "download";

/** O que a linha da tabela do passo é. */
export const STEP_TOUCH_SUBJECTS = [
  // Pedido (Pedido, Produção, Entrega e Vendas); item = o produto do pedido.
  "order",
  // Book; a Seleção é por item do book.
  "booking_lot",
  "booking_item",
  // Encomenda e reposição (o grupo da solicitação; item = cada produto).
  "request",
  // Estratégia: a decisão em andamento e o envio feito.
  "purchase_decision",
  "strategy_send",
  // Consulta e Cadastrar produto (o grupo da consulta; item = cada produto)
  // e a cotação de compra (item = o produto).
  "supplier_request",
  "purchase_quote",
  // Revisão (a fila de itens para revisão), Estoque (a contagem), Carteira
  // (o cliente) e Plano de ação Trade (a ação).
  "review_item",
  "stock_count",
  "customer",
  "trade_activity",
] as const;
export type StepTouchSubject = (typeof STEP_TOUCH_SUBJECTS)[number];

export interface StepTouchContext {
  /** `<bloco>/<passo>`. */
  stepId: string;
  subject: StepTouchSubject;
  subjectId: string;
  /** O produto do pedido (`?item=`), o item do book ou da consulta. */
  itemId: string | null;
  /** A tela (rótulo `stepTouch.screen.<chave>`). */
  screen: string;
}

type ContextPart = Omit<StepTouchContext, "screen">;

export interface StepScreen {
  /** Chave da tela (rótulo `stepTouch.screen.<chave>` e alvo do acesso). */
  screen: string;
  /** O arquivo da página, para o teste da regra. */
  page: string;
  /** O endereço (sem a busca). */
  pattern: RegExp;
  /**
   * O passo e o assunto pelas partes do endereço (vários: a tela que age em
   * vários itens, como a Seleção); nulo = não é do passo. O servidor ainda
   * confere o assunto (`resolveStepContext`: o produto da encomenda vira o
   * grupo dela, o id da Consulta pode ser uma cotação…).
   */
  context: (
    m: RegExpExecArray,
    q: URLSearchParams,
  ) => ContextPart | ContextPart[] | null;
}

const ID = "([A-Za-z0-9_-]{1,64})";
const SAFE = /^[A-Za-z0-9_-]{1,64}$/;
const safe = (v: string | null | undefined) => (v && SAFE.test(v) ? v : null);

const order = (
  stepId: string,
  orderId: string,
  itemId: string | null = null,
): ContextPart => ({
  stepId,
  subject: "order",
  subjectId: orderId,
  itemId,
});

const ctx = (
  stepId: string,
  subject: StepTouchSubject,
  subjectId: string,
  itemId: string | null = null,
): ContextPart => ({ stepId, subject, subjectId, itemId });

/** Partes do endereço que não são um id (as páginas de lista ao lado). */
const NOT_IDS = new Set(["invites", "new", "batch", "export", "sankhya"]);
const idOf = (v: string) => (NOT_IDS.has(v) ? null : v);

/**
 * Telas onde se faz uma atividade de um passo, com o passo e o assunto da
 * linha da tabela do passo. A ordem importa: a primeira que casa vale.
 */
export const STEP_SCREENS: readonly StepScreen[] = [
  // O pedido no passo (Pedido, Produção, Entrega e Vendas), com o produto
  // aberto (`?item=`) nos passos por produto.
  {
    screen: "step",
    page: "src/app/app/flow/[block]/[step]/[order]/page.tsx",
    pattern: new RegExp(`^/app/flow/([a-z-]{1,40})/([A-Za-z-]{1,40})/${ID}$`),
    context: (m, q) => {
      const step = findStep(m[1], m[2]);
      if (!step || step.badgeOnly || step.href) return null;
      return order(`${m[1]}/${m[2]}`, m[3], safe(q.get("item")));
    },
  },
  // Telas próprias dos itens do pedido (ownScreenOf e os passos do embarque).
  {
    screen: "contract",
    page: "src/app/app/orders/[id]/purchase-order/page.tsx",
    pattern: new RegExp(`^/app/orders/${ID}/purchase-order$`),
    context: (m) => order("order/contract", m[1]),
  },
  // Adiantar a produção (docs/FREIGHT_BOOKING.md): do passo Inspeção.
  {
    screen: "freightAdvance",
    page: "src/app/app/orders/[id]/advance/page.tsx",
    pattern: new RegExp(`^/app/orders/${ID}/advance$`),
    context: (m) => order("production/inspection", m[1]),
  },
  {
    screen: "samples",
    page: "src/app/app/orders/[id]/samples/page.tsx",
    pattern: new RegExp(`^/app/orders/${ID}/samples$`),
    context: (m) => order("order/contract", m[1]),
  },
  {
    screen: "inspectionSheet",
    page: "src/app/app/orders/[id]/inspection-sheet/page.tsx",
    pattern: new RegExp(`^/app/orders/${ID}/inspection-sheet$`),
    // Com o produto aberto (`?item=`), a 1ª vez é a do produto.
    context: (m, q) =>
      order("production/inspection", m[1], safe(q.get("item"))),
  },
  {
    screen: "shippingDocs",
    page: "src/app/app/orders/[id]/shipping-docs/page.tsx",
    pattern: new RegExp(`^/app/orders/${ID}/shipping-docs$`),
    context: (m) => order("production/cargo-docs", m[1]),
  },
  {
    screen: "invoice",
    page: "src/app/app/orders/[id]/invoice/page.tsx",
    pattern: new RegExp(`^/app/orders/${ID}/invoice$`),
    context: (m) => order("production/cargo-docs", m[1]),
  },
  {
    screen: "realMedia",
    page: "src/app/app/orders/[id]/real-media/page.tsx",
    pattern: new RegExp(`^/app/orders/${ID}/real-media$`),
    context: (m) => order("production/sample", m[1]),
  },
  {
    screen: "divergence",
    page: "src/app/app/orders/[id]/lots/[lotId]/page.tsx",
    pattern: new RegExp(`^/app/orders/${ID}/lots/${ID}$`),
    context: (m) => order("delivery/storage", m[1]),
  },
  // Backlog (dono, 17/12/2026: "Aplicar já no Backlog").
  // Book: a tela do book (a Wellmix analisa; o parceiro preenche e envia).
  {
    screen: "book",
    page: "src/app/app/booking/lots/[id]/page.tsx",
    pattern: new RegExp(`^/app/booking/lots/${ID}$`),
    context: (m) => ctx("new-product/books", "booking_lot", m[1]),
  },
  // Book do GP (docs/GP_BOOK.md): o GP acompanha e o Supplier dá o aceite.
  {
    screen: "gpBook",
    page: "src/app/app/booking/gp/[id]/page.tsx",
    pattern: new RegExp(`^/app/booking/gp/${ID}$`),
    context: (m) => ctx("new-product/books", "booking_lot", m[1]),
  },
  // Seleção: a aba Seleção com os itens que se compõem (`ids`), um por item.
  {
    screen: "selection",
    page: "src/app/app/booking/selection/page.tsx",
    pattern: /^\/app\/booking\/selection$/,
    context: (_m, q) => {
      if (q.get("tab") !== "selection") return null;
      const ids = (q.get("ids") ?? "")
        .split(",")
        .map((x) => safe(x.trim()))
        .filter((x): x is string => !!x)
        .slice(0, 60);
      return ids.length
        ? ids.map((id) => ctx("new-product/selection", "booking_item", id))
        : null;
    },
  },
  // Encomendas: a solicitação (o grupo) e o produto dela; o NCM da encomenda.
  {
    screen: "request",
    page: "src/app/app/requests/batch/[groupId]/page.tsx",
    pattern: new RegExp(`^/app/requests/batch/${ID}$`),
    context: (m) => ctx("new-product/demands", "request", m[1]),
  },
  {
    screen: "requestProduct",
    page: "src/app/app/requests/[id]/page.tsx",
    pattern: new RegExp(`^/app/requests/${ID}$`),
    context: (m) => {
      const id = idOf(m[1]);
      return id ? ctx("new-product/demands", "request", id, id) : null;
    },
  },
  {
    screen: "requestNcm",
    page: "src/app/app/requests/[id]/ncm/page.tsx",
    pattern: new RegExp(`^/app/requests/${ID}/ncm$`),
    context: (m) => ctx("new-product/demands", "request", m[1], m[1]),
  },
  // Reposição: as mesmas telas da encomenda, no endereço da Reposição.
  {
    screen: "request",
    page: "src/app/app/replenishment/batch/[groupId]/page.tsx",
    pattern: new RegExp(`^/app/replenishment/batch/${ID}$`),
    context: (m) => ctx("new-product/replenishment", "request", m[1]),
  },
  {
    screen: "requestProduct",
    page: "src/app/app/replenishment/product/[id]/page.tsx",
    pattern: new RegExp(`^/app/replenishment/product/${ID}$`),
    context: (m) => ctx("new-product/replenishment", "request", m[1], m[1]),
  },
  // Estratégia: o resultado de um envio (a fila e as decisões ficam na
  // própria tela da Estratégia, que grava a 1ª vez de cada linha que mostra:
  // `STEP_DESKS`).
  {
    screen: "strategySend",
    page: "src/app/app/purchase-strategy/sends/[id]/page.tsx",
    pattern: new RegExp(`^/app/purchase-strategy/sends/${ID}$`),
    context: (m) => ctx("new-product/strategy", "strategy_send", m[1]),
  },
  // Consulta: a consulta (o grupo, ou o produto com ?view=item) ou a
  // cotação de compra (o produto com ?product=), a criação do pedido, o
  // convite de book e a resposta do fornecedor à cotação.
  {
    screen: "consulta",
    page: "src/app/app/supplier-requests/[id]/page.tsx",
    pattern: new RegExp(`^/app/supplier-requests/${ID}$`),
    context: (m, q) => {
      const id = idOf(m[1]);
      if (!id) return null;
      return ctx(
        "new-product/negotiations",
        "supplier_request",
        id,
        safe(q.get("product")) ?? (q.get("view") === "item" ? id : null),
      );
    },
  },
  {
    screen: "consultaOrder",
    page: "src/app/app/supplier-requests/[id]/order/page.tsx",
    pattern: new RegExp(`^/app/supplier-requests/${ID}/order$`),
    context: (m) => ctx("new-product/negotiations", "supplier_request", m[1]),
  },
  {
    screen: "quote",
    page: "src/app/app/purchase-quotes/[id]/page.tsx",
    pattern: new RegExp(`^/app/purchase-quotes/${ID}$`),
    context: (m, q) =>
      ctx(
        "new-product/negotiations",
        "purchase_quote",
        m[1],
        safe(q.get("item")),
      ),
  },
  // Cadastrar produto: o produto da consulta (a linha da lista é a consulta).
  {
    screen: "registration",
    page: "src/app/app/product-registration/[id]/page.tsx",
    pattern: new RegExp(`^/app/product-registration/${ID}$`),
    context: (m) => {
      const id = idOf(m[1]);
      return id
        ? ctx("new-product/registration", "supplier_request", id, id)
        : null;
    },
  }, // Estoque: a contagem (as listas de saldo, reservas e movimentos são
  // consulta: `NOT_STEP_SCREENS`).
  {
    screen: "stockCount",
    page: "src/app/app/inventory/counts/[id]/page.tsx",
    pattern: new RegExp(`^/app/inventory/counts/${ID}$`),
    context: (m) => ctx("sales/stock", "stock_count", m[1]),
  },
  // Carteira: o atendimento do cliente; Plano de ação Trade: a ação.
  {
    screen: "portfolioCustomer",
    page: "src/app/app/portfolio/[customerId]/page.tsx",
    pattern: new RegExp(`^/app/portfolio/${ID}$`),
    context: (m) => {
      const id = ["plan", "panel", "groups"].includes(m[1]) ? null : m[1];
      return id ? ctx("sales/portfolio", "customer", id) : null;
    },
  },
  {
    screen: "tradeActivity",
    page: "src/app/app/portfolio/plan/[id]/page.tsx",
    pattern: new RegExp(`^/app/portfolio/plan/${ID}$`),
    context: (m) => ctx("sales/tradePlan", "trade_activity", m[1]),
  },
];

/**
 * Telas em que a atividade de muitas linhas se faz na própria tabela (sem
 * uma tela por linha): a página grava a 1ª vez de cada linha que mostra
 * (`recordStepDeskAccess`). O teste da regra confere que a página chama.
 */
export const STEP_DESKS: Readonly<Record<string, string>> = {
  "src/app/app/purchase-strategy/page.tsx":
    "Estratégia de compra: a fila, as decisões e os envios, cada linha com o card dela",
  "src/app/app/ncm-items/page.tsx":
    "Mesa do NCM do despachante: o NCM dos itens dos books, linha a linha",
  "src/app/app/reviews/page.tsx":
    "Revisão: cada item para revisão se resolve no próprio cartão da fila",
};

/**
 * Páginas que não são tela de atividade de um passo (ou que só levam a
 * uma), com o motivo. Página nova entra em `STEP_SCREENS` ou aqui (o teste
 * `step-touch-rule` confere).
 */
export const NOT_STEP_SCREENS: Readonly<Record<string, string>> = {
  // Áreas inteiras sem atividade de passo (a pasta toda).
  "settings/": "Configurações do portal",
  "team/": "Equipe interna e acessos",
  "parties/": "Cadastro de parceiros",
  "customers/": "Cadastro e consulta de clientes",
  "suppliers/":
    "Avaliação dos fornecedores e endereços antigos da conta de fornecedores (levam a Parceiros)",
  "registry/": "Cadastros (grupos, linhas, layouts, famílias)",
  "payment-conditions/": "Cadastro das condições de pagamento",
  "materials/": "Cadastro dos materiais",
  "lines/": "Endereço antigo de Linhas (leva às Famílias)",
  "products/":
    "Cadastro de produtos (Cadastros → Produtos é só contador no menu)",
  "supplier-sheets/":
    "Revisão da ficha técnica no cadastro do produto (Cadastros)",
  "dashboards/": "Painéis (só consulta)",
  "partner-dashboards/":
    "Dashboards do parceiro e a tabela de preços dos serviços (só consulta)",
  "sla/": "Painel de SLA (só consulta)",
  "audit/": "Auditoria (só consulta)",
  "history/": "Histórico de compras (só consulta)",
  "training/": "Treinamento",
  "project-management/": "Gestão do projeto",
  "messages/": "Mensagens (a conversa de cada passo fica na tela do passo)",
  "notifications/": "Avisos",
  "account/": "Conta do login",
  "password/": "Troca de senha",
  "company-users/": "Usuários da empresa (conta do master do parceiro)",
  "explore/":
    "Vitrine e carrinho do cliente (cria a encomenda: a linha ainda não existe)",
  "sourcing/": "Sourcing (visitas e itens antes do book)",
  "marketing/": "Marketing (kits e tabela de preço)",
  "import/": "Endereço antigo da importação genérica (leva à de produtos)",
  "commissions/": "Comissões",
  "finance/": "Financeiro (o passo é só contador no menu)",
  "payables/": "Contas a pagar (Financeiro)",
  "penalties/": "Multas (Financeiro)",
  "lots/": "Lotes do estoque (consulta)",
  "tasks/": "Pendências e mesas: atalhos para as telas dos passos",
  "containers/":
    "Containers (vários pedidos): o trabalho de cada pedido fica no pedido no passo",
  "freight/":
    "Cotações e tarifário de frete (o frete do pedido fica no passo Logística)",
  "after-sales/": "Pós-venda (casos do cliente depois da entrega)",
  "sales-orders/":
    "Ordens de venda (o documento de venda; a Venda do passo fica no pedido no passo)",
  "sales-ts/": "Vendas TS: a mesma lista das encomendas (com as duas colunas)",
  // Páginas soltas.
  "page.tsx": "Início do portal",
  "flow/[block]/page.tsx":
    "Overview do bloco (a tabela dos casos tem as duas colunas)",
  "flow/[block]/[step]/page.tsx":
    "Lista do passo (a tabela do passo, com as duas colunas)",
  "production/page.tsx": "Overview da Produção",
  "orders/page.tsx":
    "Lista antiga de pedidos (cliente e parceiros sem o passo Pedidos; a agência vai ao passo Artwork)",
  "orders/calendar/page.tsx": "Calendário das entregas (só consulta)",
  "production/booking-requests/page.tsx":
    "Solicitação de Container: a fila para montar e a lista (o 1º acesso conta no pedido no passo Booking)",
  "production/booking-requests/[id]/page.tsx":
    "Uma Solicitação de Container: os pedidos abrem no passo Booking, onde conta o 1º acesso",
  "orders/agency-pool/page.tsx":
    "Endereço antigo do bolsão: só leva ao passo Artwork",
  "orders/agency-pool/photo/[id]/page.tsx":
    "Foto comercial pedida na ficha do produto: sem pedido, não há 1º acesso para contar",
  "orders/[id]/page.tsx":
    "Página do pedido: só acompanha (as ações ficam nas telas dos passos; dono, 06/12/2026)",
  "orders/[id]/die-cut/page.tsx": "Endereço antigo: só leva ao passo Embalagem",
  // A ficha de compra do pedido saiu (dono, 21/12/2026, D7b).
  "orders/[id]/purchase-sheet/page.tsx": "Endereço antigo: só leva ao pedido",
  "booking/page.tsx":
    "Lista dos books (a tabela do passo, com as duas colunas)",
  "booking/import/page.tsx":
    "Importar book: cria o book (a linha ainda não existe)",
  "booking/batch/page.tsx": "Importar vários books: cria os books",
  "booking/batch/[id]/page.tsx":
    "Plano da carga de vários books (cria os books)",
  "requests/page.tsx":
    "Lista das encomendas (a tabela do passo, com as duas colunas)",
  "requests/new/page.tsx":
    "Nova solicitação: cria a encomenda (a linha ainda não existe)",
  "new-request/ts/page.tsx": "Nova solicitação TS: cria a encomenda",
  "new-request/sale/page.tsx": "Nova solicitação Venda: cria a encomenda",
  "replenishment/page.tsx":
    "Lista da reposição (a tabela do passo, com as duas colunas)",
  "supplier-requests/page.tsx":
    "Lista da Pre-order (a tabela do passo, com as duas colunas)",
  // O convite de book concorrente saiu (dono, 21/12/2026, D6a).
  "supplier-requests/invites/":
    "Endereço antigo dos convites de book (leva à Pre-order)",
  "booking/invite/": "Endereço antigo do convite de book (leva à Seleção)",
  "purchase-quotes/page.tsx": "Lista antiga das cotações (com as duas colunas)",
  "product-registration/page.tsx":
    "Lista do Cadastrar produto (a tabela do passo, com as duas colunas)",
  "product-registration/sankhya/page.tsx":
    "Tabelas do Sankhya do Cadastrar produto (administrador)",
  "inventory/page.tsx": "Estoque: saldo por produto (consulta)",
  "inventory/counts/page.tsx":
    "Lista das contagens (a tabela do passo, com as duas colunas)",
  "inventory/movements/page.tsx": "Movimentos do estoque (consulta)",
  "inventory/reservations/page.tsx":
    "Reservas do estoque (as reservas nascem na ordem de venda)",
  "ncm-items/page.tsx": "Mesa do NCM (STEP_DESKS)",
  "reviews/page.tsx": "Revisão (STEP_DESKS)",
  "purchase-strategy/page.tsx": "Estratégia de compra (STEP_DESKS)",
  "portfolio/page.tsx":
    "Lista da Carteira (a tabela do passo, com as duas colunas)",
  "portfolio/plan/page.tsx":
    "Lista do Plano de ação Trade (com as duas colunas)",
  "portfolio/panel/page.tsx":
    "Painel comercial (análise; a ação criada vai para o Plano)",
  "portfolio/groups/page.tsx": "Grupos econômicos montados à mão (cadastro)",
  "portfolio/groups/[id]/page.tsx": "Grupo econômico montado à mão (cadastro)",
};

/**
 * Rotas que devolvem um arquivo e não são artefato de uma linha de passo,
 * com o motivo. Rota nova de download grava o 1º download
 * (`recordStepDownloadLater`) ou entra aqui (o teste `step-touch-rule`
 * confere).
 */
export const NOT_STEP_DOWNLOADS: Readonly<Record<string, string>> = {
  "src/app/api/freight-tariff/[id]/sankhya/route.ts":
    "Arquivo do tarifário de frete para o Sankhya (integração)",
  "src/app/api/marketing/price-table/route.ts":
    "Tabela de preços do marketing (todos os produtos)",
  "src/app/app/inventory/export/route.ts": "Planilha do estoque (consulta)",
  "src/app/app/messages/control/export/route.ts":
    "Planilha do controle de mensagens",
  "src/app/app/partner-dashboards/finance/export/route.ts":
    "Planilha dos títulos do dashboard Financeiro (análise)",
  "src/app/app/portfolio/panel/export/route.ts":
    "Planilha do Painel comercial (análise)",
  "src/app/app/portfolio/plan/export/route.ts":
    "Planilha da lista do Plano de ação (todas as ações)",
  "src/app/app/products/export/route.ts": "Planilha dos produtos (Cadastros)",
  "src/app/app/project-management/file/route.ts":
    "Arquivo da Gestão do projeto",
  "src/app/app/requests/export/route.ts":
    "Planilha da lista das encomendas (todas as linhas)",
  "src/app/app/training/panel/export/route.ts":
    "Planilha do painel do treinamento",
  "src/app/imagens/[token]/[doc]/route.ts":
    "Link público das imagens do produto (Link Artwork do contrato): abre sem login, não há login a registrar",
};

/** O endereço é de uma tela de passo? (o navegador pergunta antes de avisar). */
export function isStepScreenPath(pathname: string): boolean {
  return STEP_SCREENS.some((s) => s.pattern.test(pathname));
}

/**
 * O passo, o assunto e a tela de um endereço (o da tela aberta ou o de
 * onde o arquivo foi baixado); vazio fora das telas de passo.
 */
export function stepContextsOfPath(
  pathname: string,
  search: string | URLSearchParams = "",
): StepTouchContext[] {
  const path = pathname.replace(/\/+$/, "") || "/";
  const q =
    typeof search === "string"
      ? new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
      : search;
  for (const screen of STEP_SCREENS) {
    const m = screen.pattern.exec(path);
    if (!m) continue;
    const found = screen.context(m, q);
    const list = !found ? [] : Array.isArray(found) ? found : [found];
    return list.map((c) => ({ ...c, screen: screen.screen }));
  }
  return [];
}

/** O mesmo, quando o endereço é de uma linha só (nulo nas de vários itens). */
export function stepContextOfPath(
  pathname: string,
  search: string | URLSearchParams = "",
): StepTouchContext | null {
  const list = stepContextsOfPath(pathname, search);
  return list.length === 1 ? list[0] : null;
}

/**
 * O endereço de origem (cabeçalho Referer). De outro site o navegador manda
 * só o domínio (sem o caminho), então o caminho é sempre do portal.
 */
export function refererPath(
  referer: string | null | undefined,
): { pathname: string; search: string } | null {
  if (!referer) return null;
  try {
    const url = new URL(referer);
    return { pathname: url.pathname, search: url.search };
  } catch {
    return null;
  }
}

/**
 * Pedido do navegador que é um download de verdade: abrir ou baixar o
 * arquivo (clique no link), nunca a foto mostrada na tela (`<img>`), a
 * miniatura nem o vídeo que toca (esses o navegador busca sozinho).
 */
export function isDownloadRequest(headers: {
  get(name: string): string | null;
}): boolean {
  const dest = (headers.get("sec-fetch-dest") ?? "").toLowerCase();
  if (
    [
      "image",
      "video",
      "audio",
      "track",
      "style",
      "script",
      "font",
      "object",
      "embed",
    ].includes(dest)
  )
    return false;
  if (dest) return true;
  // Navegador sem o cabeçalho: a foto pede "image/…" primeiro.
  const accept = (headers.get("accept") ?? "").toLowerCase();
  return !accept.startsWith("image/") && !accept.startsWith("video/");
}

/**
 * Passos em que só a Wellmix age (ninguém de fora tem o passo): a coluna
 * mostra a 1ª vez de qualquer login. Nos outros, a Wellmix vê a de quem é
 * de fora.
 */
const EXTERNAL_BACKLOG_STEPS = [
  // O Supplier importa e preenche o book dele.
  "new-product/books",
  // O cliente abre a encomenda e confirma.
  "new-product/demands",
  // O fornecedor responde a consulta e a cotação.
  "new-product/negotiations",
];

export function stepHasExternalParties(stepId: string): boolean {
  if (EXTERNAL_BACKLOG_STEPS.includes(stepId)) return true;
  return Object.values(PARTNER_FLOW_STEPS).some((ids) => ids.includes(stepId));
}

export interface StepTouchRowLike {
  kind: StepTouchKind;
  stepId: string;
  subjectId: string;
  itemId: string | null;
  userId: string;
  partyId: string | null;
  wellmix: boolean;
  at: string;
}

export interface StepTouchViewer {
  wellmix: boolean;
  /** "É da empresa de quem vê?" (`ownsParty`, que vale também na visão por perfil). */
  ownsParty: (partyId: string | null) => boolean;
}

/**
 * A linha conta para as colunas de quem vê? A Wellmix: a de quem é de fora
 * (no passo só da Wellmix, qualquer uma); quem é de fora: a da empresa dele.
 */
export function countsForViewer(
  row: Pick<StepTouchRowLike, "stepId" | "wellmix" | "partyId">,
  viewer: StepTouchViewer,
): boolean {
  if (viewer.wellmix)
    return !row.wellmix || !stepHasExternalParties(row.stepId);
  return !row.wellmix && viewer.ownsParty(row.partyId);
}

export interface StepTouchFirst {
  at: string;
  userId: string;
}

export interface StepTouchCell {
  access: StepTouchFirst | null;
  download: StepTouchFirst | null;
}

/**
 * A 1ª vez de cada tipo (acesso e download) por chave da linha (o assunto
 * ou o produto), só com as linhas que contam para quem vê.
 */
export function firstTouches<T extends StepTouchRowLike>(
  rows: readonly T[],
  viewer: StepTouchViewer,
  keyOf: (row: T) => string | null,
): Map<string, StepTouchCell> {
  const out = new Map<string, StepTouchCell>();
  for (const row of rows) {
    if (!countsForViewer(row, viewer)) continue;
    const key = keyOf(row);
    if (!key) continue;
    const cell = out.get(key) ?? { access: null, download: null };
    const current = cell[row.kind];
    if (!current || row.at < current.at)
      cell[row.kind] = { at: row.at, userId: row.userId };
    out.set(key, cell);
  }
  return out;
}

/** A chave natural da 1ª vez (o id da linha sai dela). */
export function stepTouchKey(input: {
  kind: StepTouchKind;
  stepId: string;
  subject: string;
  subjectId: string;
  itemId: string | null;
  userId: string;
  target: string;
}): string {
  return [
    input.kind,
    input.stepId,
    input.subject,
    input.subjectId,
    input.itemId ?? "",
    input.userId,
    input.target,
  ].join("|");
}
