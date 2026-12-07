/**
 * Dicionário do módulo "sankhya-orders": Integração Sankhya → Carga → carga
 * dos pedidos e fases da rodada diária (docs/SANKHYA_INTEGRACAO.md; o ensaio
 * na tela saiu em 03/12/2026): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "sankhyaOrders.daily.phase.idle": "Ainda não rodou.",
  "sankhyaOrders.daily.phase.registry": "Atualizando os cadastros",
  "sankhyaOrders.daily.phase.copy": "Copiando as views do Sankhya",
  "sankhyaOrders.daily.phase.projection": "Refazendo o ensaio no banco",
  "sankhyaOrders.daily.phase.load": "Carregando os pedidos no portal",
  "sankhyaOrders.daily.phase.done": "Concluída",
  "sankhyaOrders.daily.phase.failed": "Parou com erro",
  "sankhyaOrders.daily.failed": 'Parou na fase "{phase}": {error}',
  "sankhyaOrders.daily.notify.subject":
    "A carga diária dos pedidos do Sankhya parou",
  "sankhyaOrders.daily.notify.body":
    'Parou na fase "{phase}": {error}. Os pedidos ficaram como estavam; os marcos não foram atualizados hoje.',
  "sankhyaOrders.load.title": "Carga dos pedidos",
  "sankhyaOrders.load.hint":
    "Grava no portal os pedidos de compra e os embarques montados a partir da cópia das views do Sankhya: um pedido por cadeia 1100 → 1104, sem solicitação de cliente; pendências só nos em andamento; encerrados, interrompidos e aguardando definição sem pendências. A rodada diária faz isto sozinha toda noite; aqui é para rodar à mão. Rodar de novo atualiza, sem duplicar.",
  "sankhyaOrders.load.start": "Carregar os pedidos no portal",
  "sankhyaOrders.load.restart": "Carregar de novo",
  "sankhyaOrders.load.continue": "Continuar",
  "sankhyaOrders.load.stop": "Parar",
  "sankhyaOrders.load.phase.idle": "Ainda não carregado.",
  "sankhyaOrders.load.phase.orders": "Carregando os pedidos",
  "sankhyaOrders.load.phase.shipments": "Carregando os embarques",
  "sankhyaOrders.load.phase.done": "Carga concluída.",
  "sankhyaOrders.load.counts":
    "{created} pedidos criados, {updated} atualizados, {pending} com pendências, {containers} embarques.",
  "sankhyaOrders.load.replenishments":
    "Pre-order (1100): {n} itens viraram reposição; {rejected} reprovadas e {cancelled} pedidos cancelados no meio do processo ficaram fora do portal; {removed} pedidos de cargas anteriores saíram de Pedidos.",
  "sankhyaOrders.load.finished": "Terminou em {at}.",
  "sankhyaOrders.load.skipped": "{n} pedidos pulados (motivo de cada um)",
  "sankhyaOrders.load.error":
    "A carga parou com erro: {detail}. Aperte Continuar para seguir de onde parou.",
  "orders.noRequest.sankhya": "Reposição (Sankhya)",
  "orders.noRequest.hint":
    "Pedido de compra do Sankhya sem solicitação de cliente (compra para a própria Wellmix).",
};

export const en: typeof pt = {
  "sankhyaOrders.daily.phase.idle": "Has not run yet.",
  "sankhyaOrders.daily.phase.registry": "Updating the master data",
  "sankhyaOrders.daily.phase.copy": "Copying the Sankhya views",
  "sankhyaOrders.daily.phase.projection":
    "Rebuilding the trial in the database",
  "sankhyaOrders.daily.phase.load": "Loading the orders into the portal",
  "sankhyaOrders.daily.phase.done": "Finished",
  "sankhyaOrders.daily.phase.failed": "Stopped with an error",
  "sankhyaOrders.daily.failed": 'Stopped at phase "{phase}": {error}',
  "sankhyaOrders.daily.notify.subject": "The daily Sankhya order load stopped",
  "sankhyaOrders.daily.notify.body":
    'It stopped at phase "{phase}": {error}. The orders stayed as they were; the milestones were not updated today.',
  "sankhyaOrders.load.title": "Orders load",
  "sankhyaOrders.load.hint":
    "Writes into the portal the purchase orders and shipments built from the copy of the Sankhya views: one order per 1100 → 1104 chain, with no customer request; tasks only for orders in progress; closed, interrupted and awaiting-definition orders without tasks. The daily round does this every night; this is for running it by hand. Running again updates without duplicating.",
  "sankhyaOrders.load.start": "Load the orders into the portal",
  "sankhyaOrders.load.restart": "Load again",
  "sankhyaOrders.load.continue": "Continue",
  "sankhyaOrders.load.stop": "Stop",
  "sankhyaOrders.load.phase.idle": "Not loaded yet.",
  "sankhyaOrders.load.phase.orders": "Loading orders",
  "sankhyaOrders.load.phase.shipments": "Loading shipments",
  "sankhyaOrders.load.phase.done": "Load finished.",
  "sankhyaOrders.load.counts":
    "{created} orders created, {updated} updated, {pending} with tasks, {containers} shipments.",
  "sankhyaOrders.load.replenishments":
    "Pre-order (1100): {n} items became replenishments; {rejected} rejected ones and {cancelled} orders cancelled midway stayed out of the portal; {removed} orders from earlier loads left Orders.",
  "sankhyaOrders.load.finished": "Finished at {at}.",
  "sankhyaOrders.load.skipped": "{n} orders skipped (reason for each)",
  "sankhyaOrders.load.error":
    "The load stopped with an error: {detail}. Press Continue to resume where it stopped.",
  "orders.noRequest.sankhya": "Replenishment (Sankhya)",
  "orders.noRequest.hint":
    "Sankhya purchase order with no customer request (a purchase for Wellmix itself).",
};

export const zh: typeof pt = {
  "sankhyaOrders.daily.phase.idle": "尚未运行。",
  "sankhyaOrders.daily.phase.registry": "正在更新主数据",
  "sankhyaOrders.daily.phase.copy": "正在复制 Sankhya 视图",
  "sankhyaOrders.daily.phase.projection": "正在数据库中重建试运行",
  "sankhyaOrders.daily.phase.load": "正在加载订单",
  "sankhyaOrders.daily.phase.done": "已完成",
  "sankhyaOrders.daily.phase.failed": "因错误停止",
  "sankhyaOrders.daily.failed": "停在“{phase}”阶段：{error}",
  "sankhyaOrders.daily.notify.subject": "Sankhya 订单每日加载已停止",
  "sankhyaOrders.daily.notify.body":
    "停在“{phase}”阶段：{error}。订单保持原状；今日里程碑未更新。",
  "sankhyaOrders.load.title": "订单载入",
  "sankhyaOrders.load.hint":
    "将根据 Sankhya 视图副本整理出的采购订单和装运写入门户：每条 1100 → 1104 单据链一个订单，无客户申请；只有进行中的订单生成待办；已完成、已中断和待定的订单无待办。每日批次每晚自动执行；此处用于手动运行。再次运行只更新，不重复。",
  "sankhyaOrders.load.start": "将订单载入门户",
  "sankhyaOrders.load.restart": "重新载入",
  "sankhyaOrders.load.continue": "继续",
  "sankhyaOrders.load.stop": "停止",
  "sankhyaOrders.load.phase.idle": "尚未载入。",
  "sankhyaOrders.load.phase.orders": "正在载入订单",
  "sankhyaOrders.load.phase.shipments": "正在载入装运",
  "sankhyaOrders.load.phase.done": "载入完成。",
  "sankhyaOrders.load.counts":
    "已创建 {created} 个订单，更新 {updated} 个，{pending} 个有待办，{containers} 个装运。",
  "sankhyaOrders.load.replenishments":
    "预订单（1100）：{n} 个品项转为补货；{rejected} 个已驳回的和 {cancelled} 个中途取消的订单未进入门户；{removed} 个之前载入的订单已移出订单列表。",
  "sankhyaOrders.load.finished": "完成于 {at}。",
  "sankhyaOrders.load.skipped": "跳过 {n} 个订单（各自原因）",
  "sankhyaOrders.load.error":
    "载入出错停止：{detail}。点击继续从中断处接着载入。",
  "orders.noRequest.sankhya": "补货（Sankhya）",
  "orders.noRequest.hint": "Sankhya 采购单，无客户申请（Wellmix 自用采购）。",
};
