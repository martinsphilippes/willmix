/**
 * Dicionário do quadro das pendências dos pedidos em espera na tela
 * Pendências (`HeldTasks`, src/components/held-tasks.tsx): mesmas chaves em
 * pt, en e zh. A tela "Go-live do histórico do Sankhya" (Configurações), que
 * dava nome ao módulo, saiu em 21/12/2026 (decisão D2 do dono,
 * docs/LIMPEZA_GO_LIVE.md).
 */
export const pt = {
  "goLive.held.title":
    "Histórico do Sankhya: atividade em aberto ({n} pedidos)",
  "goLive.held.hint":
    "Pendências da atividade em aberto dos pedidos do histórico, em espera até o go-live. São trabalhadas como as outras, mas não geram avisos e ficam fora das bolinhas do menu e do SLA.",
  "goLive.held.empty": "Nenhuma pendência sua nesta página do histórico.",
  "goLive.held.page": "Página {page} de {pages}",
  "goLive.held.prev": "Anterior",
  "goLive.held.next": "Próxima",
  "goLive.held.open": "Abrir",
};

export const en: Record<keyof typeof pt, string> = {
  "goLive.held.title": "Sankhya history: open activity ({n} orders)",
  "goLive.held.hint":
    "Tasks of the open activity of the history orders, on hold until go-live. They are worked like the others, but send no alerts and stay out of the menu badges and SLA.",
  "goLive.held.empty": "No tasks of yours on this history page.",
  "goLive.held.page": "Page {page} of {pages}",
  "goLive.held.prev": "Previous",
  "goLive.held.next": "Next",
  "goLive.held.open": "Open",
};

export const zh: Record<keyof typeof pt, string> = {
  "goLive.held.title": "Sankhya 历史订单：进行中的活动（{n} 个订单）",
  "goLive.held.hint":
    "暂缓至上线的历史订单中进行中活动的待办。可像其他订单一样处理，但不发送提醒，也不计入菜单角标和 SLA。",
  "goLive.held.empty": "本页历史订单中没有您的待办。",
  "goLive.held.page": "第 {page} 页，共 {pages} 页",
  "goLive.held.prev": "上一页",
  "goLive.held.next": "下一页",
  "goLive.held.open": "打开",
};
