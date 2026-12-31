/** Dicionário dos Preços das agências por embalagem (docs/AGENCY_RATES.md). */
export const pt = {
  "nav.agencyRates": "Preços das agências",
  "agencyRates.intro":
    "Valor e SLA de cada agência por Situação e Tipo de embalagem do Sankhya, com o melhor de cada combinação no fim da linha.",
  "agencyRates.introAgency":
    "Preencha o valor e o SLA de cada serviço, por Situação e Tipo de embalagem. O que não fizer, deixe em branco.",
  "agencyRates.saved": "Preços gravados.",
  "agencyRates.agencies": "Agências",
  "agencyRates.agency": "Agência",
  "agencyRates.compare": "Comparação",
  "agencyRates.waiting":
    "As listas de Situação e Tipo de embalagem do Sankhya ainda não chegaram ao portal. A tabela aparece quando chegarem.",
  "agencyRates.status": "Serviço (situação da embalagem)",
  "agencyRates.type": "Tipo de embalagem",
  "agencyRates.currency": "Moeda",
  "agencyRates.price": "Valor do serviço",
  "agencyRates.services": "SLA: serviços",
  "agencyRates.minutes": "SLA: minutos",
  "agencyRates.slaHint":
    "O SLA é quantos serviços saem em quantos minutos. Exemplo: 2 serviços em 480 minutos.",
  "agencyRates.save": "Salvar preços",
  "agencyRates.saveHint": "Grava os preços de {status}",
  "agencyRates.empty": "Nenhuma agência preencheu os preços ainda.",
  "agencyRates.fxDay":
    "Valores em outra moeda são comparados em reais, pela cotação de {day}.",
  "agencyRates.fxManual":
    "Valores em outra moeda são comparados em reais, pelo câmbio das Configurações. Sem câmbio da moeda, o valor aparece e não entra no melhor valor.",
  "agencyRates.slaValue": "{services} serviço(s) em {minutes} min",
  "agencyRates.perService": "{n} min por serviço",
  "agencyRates.bestPrice": "Melhor valor",
  "agencyRates.bestSla": "Melhor SLA",
  "agencyRates.summary": "Como compor a melhor oferta",
  "agencyRates.summaryHint":
    "Em quantas combinações cada agência tem o menor valor e o menor tempo por serviço. No empate, conta para todas.",
  "agencyRates.filled": "Combinações preenchidas",
  "agencyRates.winsPrice": "Melhor valor em",
  "agencyRates.winsSla": "Melhor SLA em",
  "agencyRates.inactive": "Inativa",
  "agencyRates.error.invalid_input":
    "Confira o campo marcado: o valor é maior que zero, e o SLA precisa dos serviços e dos minutos, em números inteiros.",
  "agencyRates.error.forbidden":
    "Você só pode gravar os preços da sua agência.",
  "agencyRates.error.schema_outdated":
    "O banco ainda não tem esta tabela. Tente de novo em alguns minutos.",
  "agencyRates.error.unexpected": "Não deu certo ({code}). Tente de novo.",
};

export const en: Record<keyof typeof pt, string> = {
  "nav.agencyRates": "Agency prices",
  "agencyRates.intro":
    "Each agency's price and SLA by Sankhya packaging status and type, with the best of each combination at the end of the row.",
  "agencyRates.introAgency":
    "Fill in the price and SLA of each service, by packaging status and type. Leave blank what you do not offer.",
  "agencyRates.saved": "Prices saved.",
  "agencyRates.agencies": "Agencies",
  "agencyRates.agency": "Agency",
  "agencyRates.compare": "Comparison",
  "agencyRates.waiting":
    "The packaging status and type lists from Sankhya have not reached the portal yet. The table shows up when they do.",
  "agencyRates.status": "Service (packaging status)",
  "agencyRates.type": "Packaging type",
  "agencyRates.currency": "Currency",
  "agencyRates.price": "Service price",
  "agencyRates.services": "SLA: services",
  "agencyRates.minutes": "SLA: minutes",
  "agencyRates.slaHint":
    "The SLA is how many services are done in how many minutes. Example: 2 services in 480 minutes.",
  "agencyRates.save": "Save prices",
  "agencyRates.saveHint": "Saves the prices of {status}",
  "agencyRates.empty": "No agency has filled in its prices yet.",
  "agencyRates.fxDay":
    "Prices in other currencies are compared in reais, at the {day} rate.",
  "agencyRates.fxManual":
    "Prices in other currencies are compared in reais, at the rate in Settings. Without a rate, the price is shown but does not count for the best price.",
  "agencyRates.slaValue": "{services} service(s) in {minutes} min",
  "agencyRates.perService": "{n} min per service",
  "agencyRates.bestPrice": "Best price",
  "agencyRates.bestSla": "Best SLA",
  "agencyRates.summary": "How to build the best offer",
  "agencyRates.summaryHint":
    "In how many combinations each agency has the lowest price and the shortest time per service. A tie counts for all of them.",
  "agencyRates.filled": "Combinations filled in",
  "agencyRates.winsPrice": "Best price in",
  "agencyRates.winsSla": "Best SLA in",
  "agencyRates.inactive": "Inactive",
  "agencyRates.error.invalid_input":
    "Check the marked field: the price is above zero, and the SLA needs both services and minutes, as whole numbers.",
  "agencyRates.error.forbidden": "You can only save your own agency's prices.",
  "agencyRates.error.schema_outdated":
    "The database does not have this table yet. Try again in a few minutes.",
  "agencyRates.error.unexpected": "It did not work ({code}). Try again.",
};

export const zh: Record<keyof typeof pt, string> = {
  "nav.agencyRates": "设计公司报价",
  "agencyRates.intro":
    "各设计公司按 Sankhya 包装状态和包装类型的价格与 SLA，每行末尾显示该组合的最优值。",
  "agencyRates.introAgency":
    "请按包装状态和包装类型填写每项服务的价格和 SLA。不提供的服务请留空。",
  "agencyRates.saved": "价格已保存。",
  "agencyRates.agencies": "设计公司",
  "agencyRates.agency": "设计公司",
  "agencyRates.compare": "对比",
  "agencyRates.waiting":
    "Sankhya 的包装状态和包装类型列表尚未同步到门户，同步后将显示表格。",
  "agencyRates.status": "服务（包装状态）",
  "agencyRates.type": "包装类型",
  "agencyRates.currency": "币种",
  "agencyRates.price": "服务价格",
  "agencyRates.services": "SLA：服务数",
  "agencyRates.minutes": "SLA：分钟",
  "agencyRates.slaHint":
    "SLA 指多少分钟内完成多少项服务。例如：480 分钟内完成 2 项服务。",
  "agencyRates.save": "保存价格",
  "agencyRates.saveHint": "保存“{status}”的价格",
  "agencyRates.empty": "还没有设计公司填写价格。",
  "agencyRates.fxDay": "其他币种的价格按 {day} 的汇率折算为雷亚尔后比较。",
  "agencyRates.fxManual":
    "其他币种的价格按设置中的汇率折算为雷亚尔后比较。没有汇率时仅显示价格，不参与最优价格比较。",
  "agencyRates.slaValue": "{minutes} 分钟 {services} 项服务",
  "agencyRates.perService": "每项服务 {n} 分钟",
  "agencyRates.bestPrice": "最优价格",
  "agencyRates.bestSla": "最优 SLA",
  "agencyRates.summary": "如何组成最优方案",
  "agencyRates.summaryHint":
    "每家设计公司在多少个组合中价格最低、单项服务用时最短。并列时均计入。",
  "agencyRates.filled": "已填写组合",
  "agencyRates.winsPrice": "最优价格数",
  "agencyRates.winsSla": "最优 SLA 数",
  "agencyRates.inactive": "已停用",
  "agencyRates.error.invalid_input":
    "请检查标记的字段：价格必须大于零，SLA 需同时填写服务数和分钟（整数）。",
  "agencyRates.error.forbidden": "您只能保存本公司的价格。",
  "agencyRates.error.schema_outdated": "数据库尚无此表，请几分钟后重试。",
  "agencyRates.error.unexpected": "操作失败（{code}），请重试。",
};
