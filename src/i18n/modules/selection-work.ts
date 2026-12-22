/**
 * Dicionário do módulo "selection-work": ajustes da Seleção de itens e do
 * book (dono, 26/11/2026; docs/SUPPLIER_REQUESTS.md, "Trabalho na Seleção"):
 * só os itens não trabalhados dos books fechados, o filtro do nº do book, o
 * rascunho e a trava da seleção em andamento e a Família do produto na capa
 * do book. Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "supplierRequests.selection.filter.book": "Book nº",
  "supplierRequests.selection.filter.bookOption":
    "nº {n} · {supplier} · {pending} a trabalhar",
  "supplierRequests.selection.filter.pendingOnly":
    "Só os itens ainda não trabalhados dos books fechados.",
  "selectionDraft.banner":
    'Seleção em andamento ({n} itens): conclua com "Salvar" ou cancele antes de começar outra.',
  "selectionDraft.blocked":
    "Você já tem uma seleção em andamento ({n} itens). Conclua ou cancele aquela antes de abrir outra.",
  "selectionDraft.continue": "Continuar a seleção em andamento",
  "selectionDraft.cancel": "Cancelar a seleção em andamento",
  "selectionDraft.cancelThis": "Cancelar esta seleção",
  "selectionDraft.cancelHint":
    "Descarta o rascunho (nada é gravado) e libera para começar outra seleção.",
  "selectionDraft.saved": "Rascunho salvo às {time}",
  "selectionDraft.restored":
    "Rascunho restaurado: a seleção voltou como você deixou.",
  "selectionDraft.cancelled": "Seleção cancelada: o rascunho foi descartado.",
  "supplierRequests.error.selection_draft_other":
    "Você tem outra seleção em andamento: conclua ou cancele aquela antes.",
  "bookFamily.label": "Família do produto",
  "bookFamily.hint":
    "Grupo de produto (família) dos itens do book. Obrigatória para fechar; na Pre-order, sugere os fornecedores da família.",
  "bookFamily.choose": "Escolha a família",
  "bookFamily.save": "Gravar família e linha",
  "bookFamily.option": "{name} · código {code}",
  "bookFamily.pending": "a Família do produto (na capa do book)",
  "bookFamily.saved": "Família do produto gravada.",
  "bookLine.label": "Linha de produto",
  "bookLine.hint":
    "Cód. Linha do Sankhya dos itens do book. Obrigatória para fechar; o Cadastrar produto usa esta.",
  "bookLine.pending": "a Linha de produto (na capa do book)",
  "bookLine.none": "Lista de linhas do Sankhya indisponível.",
  "bookLine.code": "Código",
  "bookLine.name": "Nome da linha",
  "bookingLots.error.booking_line_required":
    "Escolha a Linha de produto na capa do book antes de fechar.",
  "bookingLots.error.line_unknown":
    "Linha de produto não encontrada na lista do Sankhya.",
  "bookingLots.error.booking_family_required":
    "Escolha a Família do produto na capa do book antes de fechar.",
  "bookingLots.error.family_unknown":
    "Família não encontrada no cadastro de famílias.",
  // Recusar na Seleção e aba Recusados (dono, 08/12/2026).
  "supplierRequests.selection.tab.refused": "Recusados",
  "selectionRefuse.action": "Recusar",
  "selectionRefuse.pending": "Recusando…",
  "selectionRefuse.ask":
    "Recusar os {n} itens marcados? Eles saem da lista sem entrar numa escolha, contam como trabalhados no book e ficam na aba Recusados, de onde podem voltar para a seleção.",
  "selectionRefuse.empty": "Nenhum item recusado nos books fechados.",
  "selectionRefuse.hint":
    'Itens recusados na Seleção ou na tela do book e os que não foram o escolhido numa comparação. "Devolver à seleção" leva o item de volta para a aba Itens.',
  "selectionRefuse.filterHint":
    "Só os itens recusados ou não escolhidos dos books fechados, de todos os analistas.",
  "selectionRefuse.bookOption":
    "nº {n} · {supplier} · {pending} recusados ou não escolhidos",
  "selectionRefuse.col.reason": "Motivo",
  "selectionRefuse.reason.refused": "Recusado",
  "selectionRefuse.reason.notChosen": "Não escolhido na comparação",
  "selectionRefuse.col.at": "Em",
  "selectionRefuse.col.by": "Por",
  "selectionRefuse.book": "Book nº {n}",
};

export const en: Record<keyof typeof pt, string> = {
  "supplierRequests.selection.filter.book": "Book no.",
  "supplierRequests.selection.filter.bookOption":
    "no. {n} · {supplier} · {pending} to work",
  "supplierRequests.selection.filter.pendingOnly":
    "Only the items not yet worked from closed books.",
  "selectionDraft.banner":
    'Selection in progress ({n} items): finish with "Save" or cancel before starting another.',
  "selectionDraft.blocked":
    "You already have a selection in progress ({n} items). Finish or cancel it before opening another.",
  "selectionDraft.continue": "Continue the selection in progress",
  "selectionDraft.cancel": "Cancel the selection in progress",
  "selectionDraft.cancelThis": "Cancel this selection",
  "selectionDraft.cancelHint":
    "Discards the draft (nothing is saved) and lets you start another selection.",
  "selectionDraft.saved": "Draft saved at {time}",
  "selectionDraft.restored":
    "Draft restored: the selection is back as you left it.",
  "selectionDraft.cancelled": "Selection cancelled: the draft was discarded.",
  "supplierRequests.error.selection_draft_other":
    "You have another selection in progress: finish or cancel it first.",
  "bookFamily.label": "Product family",
  "bookFamily.hint":
    "Product group (family) of the book items. Required to close; in the Pre-order, it suggests the family's suppliers.",
  "bookFamily.choose": "Choose the family",
  "bookFamily.save": "Save family and line",
  "bookFamily.option": "{name} · code {code}",
  "bookFamily.pending": "the Product family (on the book cover)",
  "bookFamily.saved": "Product family saved.",
  "bookLine.label": "Product line",
  "bookLine.hint":
    "Sankhya line code of the book items. Required to close; Register product uses this one.",
  "bookLine.pending": "the Product line (on the book cover)",
  "bookLine.none": "Sankhya line list unavailable.",
  "bookLine.code": "Code",
  "bookLine.name": "Line name",
  "bookingLots.error.booking_line_required":
    "Choose the Product line on the book cover before closing.",
  "bookingLots.error.line_unknown":
    "Product line not found in the Sankhya list.",
  "bookingLots.error.booking_family_required":
    "Choose the Product family on the book cover before closing.",
  "bookingLots.error.family_unknown":
    "Family not found in the families registry.",
  "supplierRequests.selection.tab.refused": "Refused",
  "selectionRefuse.action": "Refuse",
  "selectionRefuse.pending": "Refusing…",
  "selectionRefuse.ask":
    "Refuse the {n} ticked items? They leave the list without entering a choice, count as worked in the book and stay in the Refused tab, from where they can go back to the selection.",
  "selectionRefuse.empty": "No refused items in the closed books.",
  "selectionRefuse.hint":
    'Items refused in the Selection or on the book screen, and the ones not chosen in a comparison. "Send back to the selection" returns the item to the Items tab.',
  "selectionRefuse.filterHint":
    "Only the refused or not chosen items of the closed books, from every analyst.",
  "selectionRefuse.bookOption":
    "no. {n} · {supplier} · {pending} refused or not chosen",
  "selectionRefuse.col.reason": "Reason",
  "selectionRefuse.reason.refused": "Refused",
  "selectionRefuse.reason.notChosen": "Not chosen in the comparison",
  "selectionRefuse.col.at": "On",
  "selectionRefuse.col.by": "By",
  "selectionRefuse.book": "Book no. {n}",
};

export const zh: Record<keyof typeof pt, string> = {
  "supplierRequests.selection.filter.book": "Book 编号",
  "supplierRequests.selection.filter.bookOption":
    "第 {n} 号 · {supplier} · 待处理 {pending}",
  "supplierRequests.selection.filter.pendingOnly":
    "只显示已关闭 Book 中尚未处理的产品。",
  "selectionDraft.banner":
    "选择进行中（{n} 个产品）：请用“保存”完成，或取消后再开始新的选择。",
  "selectionDraft.blocked":
    "您已有一个进行中的选择（{n} 个产品）。请先完成或取消它，再打开新的选择。",
  "selectionDraft.continue": "继续进行中的选择",
  "selectionDraft.cancel": "取消进行中的选择",
  "selectionDraft.cancelThis": "取消此选择",
  "selectionDraft.cancelHint": "放弃草稿（不保存任何内容），以便开始新的选择。",
  "selectionDraft.saved": "草稿已于 {time} 保存",
  "selectionDraft.restored": "草稿已恢复：选择已回到您离开时的状态。",
  "selectionDraft.cancelled": "选择已取消：草稿已放弃。",
  "supplierRequests.error.selection_draft_other":
    "您有另一个进行中的选择：请先完成或取消它。",
  "bookFamily.label": "产品系列",
  "bookFamily.hint":
    "Book 中产品的产品组（系列）。关闭前必须填写；Pre-order 时会推荐该系列的供应商。",
  "bookFamily.choose": "选择系列",
  "bookFamily.save": "保存系列和产品线",
  "bookFamily.option": "{name} · 代码 {code}",
  "bookFamily.pending": "产品系列（在 Book 封面）",
  "bookFamily.saved": "产品系列已保存。",
  "bookLine.label": "产品线",
  "bookLine.hint":
    "Book 物品的 Sankhya 产品线代码。关闭前必填；登记产品使用此项。",
  "bookLine.pending": "产品线（在 Book 封面）",
  "bookLine.none": "Sankhya 产品线列表不可用。",
  "bookLine.code": "代码",
  "bookLine.name": "产品线名称",
  "bookingLots.error.booking_line_required": "关闭前请在 Book 封面选择产品线。",
  "bookingLots.error.line_unknown": "在 Sankhya 列表中未找到该产品线。",
  "bookingLots.error.booking_family_required":
    "关闭前请在 Book 封面选择产品系列。",
  "bookingLots.error.family_unknown": "系列登记中找不到该系列。",
  "supplierRequests.selection.tab.refused": "已拒绝",
  "selectionRefuse.action": "拒绝",
  "selectionRefuse.pending": "正在拒绝…",
  "selectionRefuse.ask":
    "拒绝已勾选的 {n} 个项目？它们将离开列表而不进入任何选择，在 book 中计为已处理，并保留在“已拒绝”标签页，之后可退回选品。",
  "selectionRefuse.empty": "已关闭的 book 中没有被拒绝的项目。",
  "selectionRefuse.hint":
    "在选品或 book 页面被拒绝的项目，以及比较中未被选中的项目。“退回选品”会把项目放回“项目”标签页。",
  "selectionRefuse.filterHint":
    "仅显示已关闭 book 中被拒绝或未选中的项目（所有分析员）。",
  "selectionRefuse.bookOption":
    "编号 {n} · {supplier} · {pending} 个已拒绝或未选中",
  "selectionRefuse.col.reason": "原因",
  "selectionRefuse.reason.refused": "已拒绝",
  "selectionRefuse.reason.notChosen": "比较中未被选中",
  "selectionRefuse.col.at": "时间",
  "selectionRefuse.col.by": "操作人",
  "selectionRefuse.book": "Book 编号 {n}",
};
