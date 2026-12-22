/**
 * Dicionário do módulo "pricing" (preço ao cliente: custo importado + margem,
 * câmbio PTAX, frete por CBM): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "pricing.fx.source.ecb": "Banco Central Europeu (referência)",
  "pricing.fx.lastError": "Última busca falhou: {reason}",
  "pricing.fx.fetchNow": "Buscar cotações",
  "pricing.fx.fetching": "Buscando...",
  "pricing.fx.fetchedFrom":
    "Cotações de {source} ({when}). Já valem para os cálculos; salve para guardar também nos campos.",
  "pricing.fx.source.ptax": "PTAX Banco Central",
  "pricing.fx.source.awesomeapi": "AwesomeAPI (comercial)",
  "pricing.fx.fetchError":
    "Não foi possível buscar agora: nenhuma fonte respondeu. Informe o valor manualmente.",
  "pricing.error.proof_already_sent":
    "O cliente já enviou o comprovante do sinal: a proposta não pode mudar.",
  "pricing.error.no_pricing":
    "Esta proposta não tem cálculo automático para atualizar.",
  "pricing.error.not_brl":
    "A atualização pelo câmbio vale só para propostas em Real.",
  "pricing.settings.title": "Preço ao cliente",
  "pricing.settings.hint":
    "Ao selecionar o fornecedor, o valor ao cliente vem calculado: preço da ficha × quantidade convertido pela PTAX do dia + frete + imposto de importação + IPI da ficha, mais a margem. O operador ainda pode ajustar.",
  "pricing.settings.margin": "Margem geral (%)",
  "pricing.settings.marginHint":
    "Vale quando o cliente e o grupo do produto não têm margem própria.",
  "pricing.settings.freight": "Frete marítimo estimado por CBM",
  "pricing.settings.freightHint":
    "Vazio: sem estimativa (o operador informa o frete da companhia marítima).",
  "pricing.settings.freightCurrency": "Moeda do frete marítimo",
  "pricing.settings.fx": "Câmbio do dia",
  "pricing.settings.fxManualHint":
    'Câmbio manual de reserva: só é usado se nenhuma cotação tiver sido obtida. "Buscar cotações" consulta a do dia e preenche os três campos.',
  "pricing.settings.byLine": "Margem por grupo de produto (facultativa)",
  "pricing.settings.byOptionalHint":
    "Vazio: usa a margem geral. Vale quando o cliente não tem margem própria.",
  "pricing.settings.byCustomer": "Margem por cliente (facultativa)",
  "pricing.settings.byCustomerHint":
    "Vazio: usa a do grupo ou a geral. Tem prioridade sobre as demais.",
  "pricing.settings.inherit": "grupo/geral",
  "pricing.settings.byCustomerFew":
    "Aparecem os clientes com margem própria. Para dar margem a outro, busque abaixo.",
  "pricing.settings.addCustomer": "Incluir cliente",
  "pricing.fx.status.today": "Cotação de hoje",
  "pricing.fx.status.stale":
    "Busca falhou: usando a última PTAX ({day}) como sugestão",
  "pricing.fx.status.manual": "Sem PTAX: usando câmbio manual",
  "pricing.fx.status.none": "Sem câmbio: informe o manual",
  "settings.error.margin_invalid":
    "Margem inválida: use um número de 0 a 1000.",
  "settings.error.freight_invalid": "Frete por CBM inválido.",
  "settings.error.fx_invalid": "Câmbio manual inválido.",
};

export const en: Record<keyof typeof pt, string> = {
  "pricing.fx.source.ecb": "European Central Bank (reference)",
  "pricing.fx.lastError": "Last fetch failed: {reason}",
  "pricing.fx.fetchNow": "Fetch rates",
  "pricing.fx.fetching": "Fetching...",
  "pricing.fx.fetchedFrom":
    "Rates from {source} ({when}). They already apply to calculations; save to keep them in the fields too.",
  "pricing.fx.source.ptax": "Central Bank PTAX",
  "pricing.fx.source.awesomeapi": "AwesomeAPI (commercial)",
  "pricing.fx.fetchError":
    "Could not fetch now: no source responded. Enter the value manually.",
  "pricing.error.proof_already_sent":
    "The customer already sent the deposit proof: the proposal cannot change.",
  "pricing.error.no_pricing":
    "This proposal has no automatic calculation to update.",
  "pricing.error.not_brl":
    "Exchange-rate update only applies to proposals in Real.",
  "pricing.settings.title": "Price to customer",
  "pricing.settings.hint":
    "When the supplier is selected, the customer value is calculated: sheet price × quantity converted at today's PTAX + freight + import duty + IPI from the sheet, plus the margin. The operator can still adjust it.",
  "pricing.settings.margin": "Default margin (%)",
  "pricing.settings.marginHint":
    "Used when neither the customer nor the product group has its own margin.",
  "pricing.settings.freight": "Estimated freight per CBM",
  "pricing.settings.freightHint":
    "Empty: no estimate (the operator enters the shipping line's freight).",
  "pricing.settings.freightCurrency": "Freight currency",
  "pricing.settings.fx": "Today's exchange rate",
  "pricing.settings.fxManualHint":
    'Manual fallback rate: only used if no rate has ever been obtained. "Fetch rates" gets today\'s rates and fills all three fields.',
  "pricing.settings.byLine": "Margin per product group (optional)",
  "pricing.settings.byOptionalHint":
    "Empty: uses the default margin. Applies when the customer has no margin of its own.",
  "pricing.settings.byCustomer": "Margin per customer (optional)",
  "pricing.settings.byCustomerHint":
    "Empty: uses the group or default margin. Takes priority over the others.",
  "pricing.settings.inherit": "group/default",
  "pricing.settings.byCustomerFew":
    "Customers with their own margin are listed. To set a margin for another one, search below.",
  "pricing.settings.addCustomer": "Add customer",
  "pricing.fx.status.today": "Today's rate",
  "pricing.fx.status.stale":
    "Fetch failed: using the last PTAX ({day}) as a suggestion",
  "pricing.fx.status.manual": "No PTAX: using the manual rate",
  "pricing.fx.status.none": "No exchange rate: enter the manual one",
  "settings.error.margin_invalid":
    "Invalid margin: use a number from 0 to 1000.",
  "settings.error.freight_invalid": "Invalid freight per CBM.",
  "settings.error.fx_invalid": "Invalid manual exchange rate.",
};

export const zh: Record<keyof typeof pt, string> = {
  "pricing.fx.source.ecb": "欧洲央行（参考汇率）",
  "pricing.fx.lastError": "上次获取失败：{reason}",
  "pricing.fx.fetchNow": "获取汇率",
  "pricing.fx.fetching": "获取中...",
  "pricing.fx.fetchedFrom":
    "汇率来源：{source}（{when}）。已用于计算；保存后也会写入字段。",
  "pricing.fx.source.ptax": "巴西央行 PTAX",
  "pricing.fx.source.awesomeapi": "AwesomeAPI（商业汇率）",
  "pricing.fx.fetchError": "暂时无法获取：没有任何来源响应。请手动填写。",
  "pricing.error.proof_already_sent": "客户已提交定金凭证：报价不能更改。",
  "pricing.error.no_pricing": "此报价没有可更新的自动计算。",
  "pricing.error.not_brl": "按汇率更新仅适用于雷亚尔报价。",
  "pricing.settings.title": "客户价格",
  "pricing.settings.hint":
    "选择供应商时自动计算客户价格：采购单价格 × 数量，按当日 PTAX 汇率换算，加运费、进口税和 IPI，再加利润率。操作员仍可调整。",
  "pricing.settings.margin": "默认利润率（%）",
  "pricing.settings.marginHint": "客户和产品分组都没有单独利润率时使用。",
  "pricing.settings.freight": "每立方米预估运费",
  "pricing.settings.freightHint": "留空：不预估（由操作员填写船公司运费）。",
  "pricing.settings.freightCurrency": "运费币种",
  "pricing.settings.fx": "当日汇率",
  "pricing.settings.fxManualHint":
    "手动备用汇率：仅在从未获取任何汇率时使用。“获取汇率”可查询当日汇率并填入三个字段。",
  "pricing.settings.byLine": "按产品分组利润率（可选）",
  "pricing.settings.byOptionalHint":
    "留空：使用默认利润率。客户无单独利润率时适用。",
  "pricing.settings.byCustomer": "按客户利润率（可选）",
  "pricing.settings.byCustomerHint":
    "留空：使用分组或默认利润率。优先于其他设置。",
  "pricing.settings.inherit": "分组/默认",
  "pricing.settings.byCustomerFew":
    "列出已有单独利润率的客户。要为其他客户设置，请在下方搜索。",
  "pricing.settings.addCustomer": "添加客户",
  "pricing.fx.status.today": "今日汇率",
  "pricing.fx.status.stale": "获取失败：使用最近的 PTAX（{day}）作为建议",
  "pricing.fx.status.manual": "无 PTAX：使用手动汇率",
  "pricing.fx.status.none": "无汇率：请填写手动汇率",
  "settings.error.margin_invalid": "利润率无效：请输入 0 到 1000 之间的数字。",
  "settings.error.freight_invalid": "每立方米运费无效。",
  "settings.error.fx_invalid": "手动汇率无效。",
};
