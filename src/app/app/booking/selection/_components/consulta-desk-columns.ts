/** Colunas e textos da tabela de gestão da consulta (servidor e tela). */
export const DESK_COLUMNS = [
  "consulta",
  "supplier",
  "product",
  "status",
  "quantity",
  "cartons",
  "cbm",
  "containers",
  "rounds",
  "firstDate",
  "interval",
  "lastDate",
  "price",
  "total",
  "order",
] as const;
export type DeskColumn = (typeof DESK_COLUMNS)[number];

export interface ConsultaDeskLabels {
  col: Record<DeskColumn, string>;
  filter: string;
  all: string;
  /** "Consulta nº {n}" */
  consultaN: string;
  columns: string;
  /** "{n} item(ns) · {cartons} cx · {cbm} m³" */
  summary: string;
  /** "Containers por data" */
  byDate: string;
  /** "Entrega única" */
  single: string;
  /** "{n} × {code}" */
  containersOf: string;
  open: string;
  review: string;
  /** "Escolha uma consulta para mudar a data e o intervalo de todos os itens." */
  pickToAdjust: string;
  days: string;
  empty: string;
  intl: string;
}
