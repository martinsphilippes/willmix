/**
 * Dicionário do módulo "table-tools" (busca, ordenação e paginação de todas
 * as tabelas, em src/components/table-tools.tsx, e o filtro de período, em
 * src/components/period-field.tsx): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "tableTools.search": "Buscar na tabela",
  "tableTools.perPage": "Linhas por página",
  "tableTools.range": "{from}–{to} de {total}",
  "tableTools.none": "Nenhuma linha encontrada.",
  "tableTools.prev": "Página anterior",
  "tableTools.next": "Próxima página",
  "tableTools.sortHint": "Clique para ordenar",
  "period.label": "Período",
  "period.any": "Qualquer data",
  "period.apply": "Aplicar",
  "period.clear": "Limpar datas",
  "period.last7": "Últimos 7 dias",
  "period.last30": "Últimos 30 dias",
  "period.thisMonth": "Este mês",
  "period.lastMonth": "Mês passado",
  "period.previous": "Mês anterior",
  "period.next": "Próximo mês",
};

export const en: Record<keyof typeof pt, string> = {
  "tableTools.search": "Search table",
  "tableTools.perPage": "Rows per page",
  "tableTools.range": "{from}–{to} of {total}",
  "tableTools.none": "No rows found.",
  "tableTools.prev": "Previous page",
  "tableTools.next": "Next page",
  "tableTools.sortHint": "Click to sort",
  "period.label": "Period",
  "period.any": "Any date",
  "period.apply": "Apply",
  "period.clear": "Clear dates",
  "period.last7": "Last 7 days",
  "period.last30": "Last 30 days",
  "period.thisMonth": "This month",
  "period.lastMonth": "Last month",
  "period.previous": "Previous month",
  "period.next": "Next month",
};

export const zh: Record<keyof typeof pt, string> = {
  "tableTools.search": "搜索表格",
  "tableTools.perPage": "每页行数",
  "tableTools.range": "第 {from}–{to} 行，共 {total} 行",
  "tableTools.none": "没有找到匹配的行。",
  "tableTools.prev": "上一页",
  "tableTools.next": "下一页",
  "tableTools.sortHint": "点击排序",
  "period.label": "期间",
  "period.any": "任意日期",
  "period.apply": "应用",
  "period.clear": "清除日期",
  "period.last7": "最近 7 天",
  "period.last30": "最近 30 天",
  "period.thisMonth": "本月",
  "period.lastMonth": "上月",
  "period.previous": "上个月",
  "period.next": "下个月",
};
