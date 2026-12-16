"use client";

import { overCartonLimit, weightOf } from "@/lib/carton-weight";
import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useCompositionSource } from "./composition-source";
import { cx, inputDenseClass } from "@/components/ui";
import {
  RequestScheduleFields,
  type FixedSchedulePlan,
  type ScheduleLabels,
} from "@/components/request-schedule";
import type { RequestSchedule } from "@/lib/db/schema";
import {
  MAX_PURCHASE_ROUNDS,
  containersPerRound,
  parseCount,
  piecesFromCartons,
  planPurchaseRounds,
  quantityFields,
  roundLoad,
  roundsShortage,
  scheduleOnItemChange,
  type RoundLoad,
  equivalentPercent,
  scheduleResult,
  type RoundStep,
  type RoundsShortage,
  type TypedQuantity,
} from "@/lib/purchase-rounds";
import { scheduleTotal, splitEvenly } from "@/lib/workflow/request-schedule";
import { shareCartons, splitByColor, spreadCartons } from "@/lib/color-split";
import { CellText } from "@/components/cell-text";

/*
 * Quantidade da escolha do grupo com a programação de compra
 * (docs/PURCHASE_SCHEDULE.md): sem programação, a quantidade digitada (em
 * branco = a da planilha); com ela, rodadas com peças e intervalo, e a
 * quantidade gravada passa a ser a soma das rodadas.
 *
 * "Quantidade (peças)" fica na linha do gerador, logo depois de "Total de
 * caixas", com o mesmo tamanho (pedido do dono, 13/11/2026). Os dois são o
 * mesmo número em duas unidades: o que se digita num aparece no outro, pelas
 * peças por caixa master do item escolhido (`quantityFields`). Sem
 * programação, "Quantidade (peças)" é a quantidade que a escolha grava; com
 * ela, os dois são o total do gerador (vale ao apertar "Gerar programação")
 * e voltam a acompanhar as rodadas quando elas mudam.
 *
 * "Gerar programação" parte da QUANTIDADE (regra do dono, 12/11/2026): o
 * total e o número de rodadas viram rodadas iguais, em caixas master
 * inteiras. O total é digitado em CAIXAS master (decisão do dono,
 * 13/11/2026): a conta multiplica pelas peças por caixa master do item
 * escolhido, e a quantidade e as rodadas continuam em peças. Os containers
 * de cada rodada saem da conta ("Containers por rodada" é só informativo). O cálculo fica sempre escrito na tela (a
 * caixa, o container, caixas, m³ e containers) e cada rodada tem "+ Aumentar"
 * e "− Diminuir" para fechar o container; com 95% ou mais ele conta como
 * cheio.
 *
 * A conta usa só a caixa master e o CBM do item marcado em "Escolher" na
 * tabela (pedido do dono, 13/11/2026; antes, sem item marcado, usava o
 * primeiro item do grupo com esses dados). Sem item marcado nada é calculado
 * nem gerado: o gerador pede para marcar um item, "Gerar programação" e
 * "+ Programação de compra" ficam desligados e os resultados em branco.
 * Trocar ou desmarcar o item desfaz a programação ainda não gravada do item
 * anterior; voltar ao item da escolha gravada traz de volta a programação
 * gravada com ele (`scheduleOnItemChange`).
 */

/**
 * Peso do item (líquido ou bruto) com a base do dado (dono, 15/11/2026): por
 * caixa master, por peça ou total, na unidade gravada; `value` nulo sem o
 * peso.
 */
export interface SelectionWeight {
  value: number | null;
  unit: string;
  basis: "carton" | "piece" | "total";
}

/** Caixa master do item do grupo (o CBM já resolvido das medidas, quando falta). */
export interface SelectionCarton {
  id: string;
  masterCartonQty: number | null;
  cbmPerCarton: number | null;
  /** Peças por caixa inner (nulo sem caixa inner informada). */
  innerQty?: number | null;
  /** Peso líquido e a base dele (nulo quando a tela não sabe). */
  netWeight?: SelectionWeight | null;
  /**
   * Peso bruto e a base dele (dono, 16/11/2026), da mesma fonte que o
   * líquido; nulo quando a tela não sabe.
   */
  grossWeight?: SelectionWeight | null;
  /** Quantidade da planilha (total sugerido). */
  sheetQty: number | null;
  /** Cores do item no Book (duas ou mais = variações). */
  colors?: string[];
}

/** Textos da composição por cor (docs/PURCHASE_SCHEDULE.md, "Cores"). */
export interface ColorPreviewLabels {
  title: string;
  hint: string;
  single: string;
  /** "Programação {n} · {date}". */
  round: string;
  subtotal: string;
  total: string;
  color: string;
  pieces: string;
  cartons: string;
  /** Ajuste: {pieces}, {where}, {carton}, {down}, {up}. */
  adjust: string;
  /** " na programação {n}". */
  adjustWhere: string;
  none: string;
  /** Caixas por cor digitadas: o total é a soma. */
  custom: string;
  /** Voltar à divisão igual. */
  reset: string;
  /**
   * Cubagem e ocupação de cada cor em cada data (dono, 08/12/2026): "m³" e
   * "Ocupação {container}" (a fração de um container que as caixas ocupam).
   */
  cbm?: string;
  /** "Containers ({container})": quantos containers a linha ocupa. */
  containers?: string;
  occupancy?: string;
}

/** Evento do formulário com as cores incluídas do vencedor (card "Variações"). */
export const COLORS_EVENT = "selection:colors";
/** Evento do formulário com as peças de cada cor (o card mostra ao lado da cor). */
export const SPLIT_EVENT = "selection:split";

export interface ColorsEventDetail {
  itemId: string;
  colors: string[];
  /**
   * Embalagens e variações (dono, 26/11/2026): as combinações variação ×
   * embalagem fazem o papel das cores (`all`, as chaves `variação|N`) e
   * `names` dá o nome de cada uma na composição. Sem eles, as cores do Book.
   */
  all?: string[];
  names?: Record<string, string>;
}
/**
 * Evento do card de embalagens: a Qtd/caixa alterada ("Alterar") e o CBM
 * que acompanha; nulos = os do item.
 */
export const PACKING_EVENT = "selection:packing";
export interface PackingEventDetail {
  itemId: string;
  carton: number | null;
  cbm: number | null;
}
/**
 * Evento do card "Variações": caixas digitadas para uma cor (dono,
 * 14/11/2026), ou `reset` para voltar à divisão igual.
 */
export const CARTONS_EVENT = "selection:cartons";
export interface CartonsEventDetail {
  itemId: string;
  color?: string;
  cartons?: number;
  reset?: boolean;
  /**
   * Calculadora do bloco Variações (dono, 10/12/2026): cada variação marcada
   * (as combinações dela, `variação|N`) ocupa `percent`% de um container em
   * cada programação; as outras não mudam.
   */
  share?: { rows: string[][]; percent: number };
}
/**
 * Peças de cada programação vindas de fora do campo (a soma das empresas do
 * grupo econômico; docs/ECONOMIC_GROUPS.md). `prefix` diz a linha.
 */
export const ROUNDS_EVENT = "selection:rounds";
export interface RoundsEventDetail {
  prefix: string;
  quantities: number[];
}
export interface SplitEventDetail {
  itemId: string | null;
  rows: Array<{ color: string; quantity: number }> | null;
}

/** Avisa o card "Variações" das peças de cada cor (só quando mudam). */
function SplitBroadcast({ detail }: { detail: SplitEventDetail }) {
  const ref = useRef<HTMLSpanElement>(null);
  const key = JSON.stringify(detail);
  useEffect(() => {
    ref.current?.closest("form")?.dispatchEvent(
      new CustomEvent<SplitEventDetail>(SPLIT_EVENT, {
        detail: JSON.parse(key) as SplitEventDetail,
      }),
    );
  }, [key]);
  return <span ref={ref} hidden />;
}

export interface GenerateLabels {
  title: string;
  hint: string;
  total: string;
  rounds: string;
  container: string;
  /** "Containers por rodada" (informativo) e a explicação dele. */
  perRound: string;
  perRoundHint: string;
  /** "{min} a {max}" quando as rodadas precisam de containers diferentes. */
  perRoundRange: string;
  /** "Containers no total" (informativo: a soma das rodadas) e a explicação. */
  totalField: string;
  totalFieldHint: string;
  submit: string;
  /** Título do cálculo escrito (antes da faixa de resultados). */
  calc: string;
  /**
   * "Resultado da programação" (dono, 15/11/2026): o título, os três grupos
   * da faixa e os rótulos de cada campo.
   */
  res: {
    title: string;
    carton: string;
    perRound: string;
    total: string;
    piecesPerCarton: string;
    inner: string;
    cbmPerCarton: string;
    /** Peso líquido sem base conhecida e por base. */
    netWeight: string;
    netWeightBasis: Record<SelectionWeight["basis"], string>;
    /** Peso bruto sem base conhecida e por base (dono, 16/11/2026). */
    grossWeight: string;
    grossWeightBasis: Record<SelectionWeight["basis"], string>;
    /**
     * Peso da caixa master e de cada total (dono, 09/12/2026): o bruto
     * quando há, senão o líquido. `weightValue`: "{kg} kg".
     */
    cartonWeight: Record<"gross" | "net", string>;
    totalWeight: Record<"gross" | "net", string>;
    weightKind: Record<"gross" | "net", string>;
    weightValue: string;
    /** "A caixa master pesa {kg} kg ({kind}), acima do limite de {limit} kg…" */
    weightAlert: string;
    weightBlocked: string;
    /** "Capacidade {container}" e "{cartons} caixas · {pieces} peças". */
    capacity: string;
    capacityValue: string;
    cartons: string;
    pieces: string;
    volume: string;
    /** "{cbm} m³". */
    volumeValue: string;
    /** "Ocupação {container}". */
    occupancy: string;
    rounds: string;
    equivalent: string;
    /** "{pct}% de 1 × {container}". */
    equivalentValue: string;
    /** "{min} a {max}". */
    range: string;
  };
  /** "Programações" travado: o número vem da programação do pedido. */
  roundsFixed?: string;
  /** A caixa do item escolhido. */
  item: string;
  /** Nenhum item marcado em "Escolher": nada é calculado nem gerado. */
  selectItem: string;
  /**
   * O item (produto) mudou depois de gerar: a programação saiu e precisa ser
   * gerada de novo. Sem ele, nada é dito (Seleção de itens).
   */
  regenerate?: string;
  /** O item não tem peças por caixa master: caixas não viram peças. */
  noPieces: string;
  noCarton: string;
  /** Faltam os dois (peças por caixa master e CBM): diz os dois de uma vez. */
  noData?: string;
  tooBig: string;
  errorTotal: string;
  errorRounds: string;
  result: string;
  extra: string;
  /**
   * Caixas que não dão uma por data (dono, 14/11/2026): "Faltam {missing}
   * caixa(s)…" ({missing}, {rounds}, {cartons}) e as saídas: aumentar o
   * total para {cartons} caixas, reduzir para {rounds} datas (uma só:
   * `shortDownOne`) ou, no "+ Programação", manter as {rounds} datas.
   */
  short: string;
  shortUp: string;
  shortDown: string;
  shortDownOne: string;
  shortKeep: string;
  /** Rodadas iguais: "Cada rodada: … = {n} container…". */
  each: string;
  eachMany: string;
  /** Rodadas diferentes: "Containers por rodada: {list}." e cada item da lista. */
  list: string;
  listItem: string;
  listItemMany: string;
  totalContainers: string;
  load: string;
  /** Situação do container no cartão da rodada (com a quantidade de containers). */
  cardPartial: string;
  cardPartialMany: string;
  cardFull: string;
  cardFullMany: string;
  cardFullMargin: string;
  cardFullMarginMany: string;
  /** Ajustes da rodada: "+ Aumentar {pieces}" / "fecha {n} container". */
  up: string;
  upTo: string;
  upToMany: string;
  down: string;
  downTo: string;
  downToMany: string;
  /**
   * "− Diminuir" quando não há container cheio abaixo, e o motivo: a rodada
   * tem menos de um container, ou já está no mínimo de um container cheio.
   */
  downOff: string;
  downOffWhy: string;
  downOffMin: string;
}

const fill = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));

const usable = (i: SelectionCarton) => !!(i.masterCartonQty && i.cbmPerCarton);

/**
 * Campos da faixa do "Resultado da programação" em blocos que quebram a
 * linha juntos: o campo com `withNext` leva o seguinte no mesmo bloco (o peso
 * líquido e o bruto, dono 16/11/2026); os demais vão um por bloco.
 */
export function fieldUnits<T extends { withNext?: boolean }>(
  fields: readonly T[],
): T[][] {
  const units: T[][] = [];
  let joined = false;
  for (const f of fields) {
    if (joined) units[units.length - 1].push(f);
    else units.push([f]);
    joined = !!f.withNext;
  }
  return units;
}

/** A carga de um produto para a Composição de containers. */
export interface SelectionLoad {
  pieces: number[];
  /**
   * Data de cada programação (vazia sem programação): a Composição soma os
   * produtos da consulta conjunta pela data (dono, 10/12/2026).
   */
  dates?: string[];
  masterCartonQty: number | null;
  cbmPerCarton: number | null;
  containerCode: string | null;
  capacityCbm: number | null;
}

export function SelectionQuantity({
  label,
  hint,
  scheduledHint,
  defaultQuantity,
  schedule,
  labels,
  cartonWeightLimit = null,
  gen,
  items,
  chosenItemId,
  containerTypes,
  savedColors = null,
  savedCartons = null,
  colorLabels,
  prefix = "",
  maxRounds = MAX_PURCHASE_ROUNDS,
  controlledItemId,
  quantityValue,
  onQuantityChange,
  unit = "pcs",
  className = "md:col-span-3",
  quantityRequired = false,
  moq = null,
  onQuantityBlur,
  fixedPlan = null,
  onLoadChange,
  scheduleAside,
}: {
  /** Ao lado do texto do quadro da programação (grupo econômico). */
  scheduleAside?: ReactNode;
  label: string;
  hint: string;
  /** Dica do campo quando a programação está ligada. */
  scheduledHint: string;
  defaultQuantity: number | null;
  schedule: RequestSchedule | null;
  labels: ScheduleLabels;
  /**
   * Peso máximo da caixa master das Configurações (dono, 09/12/2026): acima
   * dele, o peso fica em vermelho; com `block`, a escolha não é gravada.
   */
  cartonWeightLimit?: { kg: number | null; block: boolean } | null;
  gen: GenerateLabels;
  items: SelectionCarton[];
  /** Item marcado como escolhido ao abrir (a escolha gravada). */
  chosenItemId: string | null;
  containerTypes: Array<{ code: string; capacityCbm: number }>;
  /** Cores incluídas na escolha gravada (do item `chosenItemId`). */
  savedColors?: string[] | null;
  /** Caixas por cor digitadas na escolha gravada (do `chosenItemId`). */
  savedCartons?: Record<string, number> | null;
  /** Sem ele, nada da composição por cor (Nova solicitação). */
  colorLabels?: ColorPreviewLabels;
  /**
   * Prefixo dos campos da programação no formulário (Nova solicitação:
   * `p<n>.`, um por produto).
   */
  prefix?: string;
  /** Máximo de programações (Seleção: 12; Nova solicitação: as 6 de sempre). */
  maxRounds?: number;
  /**
   * Item dado pela tela (Nova solicitação: o produto escolhido no campo
   * acima), em vez do rádio "Escolher" da tabela. `undefined` = o rádio.
   */
  controlledItemId?: string | null;
  /**
   * Quantidade do formulário (Nova solicitação): o card lê e escreve nela,
   * e o campo de peças do card não vai no formulário (vai o do produto).
   */
  quantityValue?: string;
  onQuantityChange?: (quantity: string) => void;
  /** Unidade mostrada no total das programações. */
  unit?: string;
  className?: string;
  /** Nova solicitação: a quantidade do card é obrigatória (pedido único). */
  quantityRequired?: boolean;
  /**
   * Pedido mínimo do produto (Nova solicitação): a dica abaixo dos campos e,
   * abaixo do mínimo, o aviso; o envio fica bloqueado.
   */
  moq?: { min: number; hint: string; below: string } | null;
  /** Saiu do campo de peças (Nova solicitação: abaixo do mínimo, volta a ele). */
  onQuantityBlur?: () => void;
  /**
   * Programação do pedido (Nova solicitação, dono, 15/11/2026): o número de
   * programações e as datas são do pedido. O gerador só reparte a
   * quantidade deste produto nelas ("Programações" travado); no pedido
   * único, só a quantidade.
   */
  fixedPlan?: FixedSchedulePlan | null;
  /**
   * Composição de containers (Nova solicitação; docs/ORDER_TERMS.md seção
   * 8): as peças de cada programação, a caixa do item e o container
   * escolhido, a cada mudança. Nulo = sem item.
   */
  onLoadChange?: (load: SelectionLoad | null) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const perRoundId = useId();
  const totalFieldId = useId();
  const quantityHintId = useId();
  const moqHintId = useId();
  const selectItemId = useId();
  const piecesRef = useRef<HTMLInputElement>(null);
  const cartonsRef = useRef<HTMLInputElement>(null);
  const [ownQty, setOwnQty] = useState(
    defaultQuantity === null ? "" : String(defaultQuantity),
  );
  const controlledQty = quantityValue !== undefined;
  const qty = controlledQty ? quantityValue : ownQty;
  const setQty = (v: string) => {
    if (onQuantityChange) onQuantityChange(v);
    if (!controlledQty) setOwnQty(v);
  };
  const radioMode = controlledItemId === undefined;
  const [scheduled, setScheduled] = useState(!!schedule?.items.length);
  const [chosen, setChosen] = useState<string | null>(
    radioMode ? chosenItemId : (controlledItemId ?? null),
  );
  // Programação desfeita porque o item (produto) mudou: avisa que é preciso
  // gerar de novo.
  const [regenerate, setRegenerate] = useState(false);
  // A programação gravada é do item da escolha gravada. Ela sai da tela
  // quando outro item é marcado e volta com ele, a não ser que o usuário a
  // desligue ("Sem programação") com esse item marcado.
  const savedItem = schedule?.items.length ? chosenItemId : null;
  const [savedKept, setSavedKept] = useState(true);
  // O bloco da programação é montado de novo quando ela sai da tela ou volta
  // (`initial`: sem rodadas, ou as gravadas).
  const [seed, setSeed] = useState<{
    key: number;
    initial: RequestSchedule | null;
  }>({ key: 0, initial: schedule });
  const [container, setContainer] = useState(
    () =>
      containerTypes.find((c) => c.code === "40HC")?.code ??
      [...containerTypes].sort((a, b) => b.capacityCbm - a.capacityCbm)[0]
        ?.code ??
      "",
  );
  // Os campos do gerador acompanham a tela: o total (em caixas e em peças)
  // é a soma das rodadas e o número de rodadas é o dos cartões. O digitado
  // vale só enquanto as rodadas não mudam (`at` = como estavam ao digitar):
  // mexer numa rodada (Aumentar, Diminuir, digitar, "+ Rodada", "×")
  // atualiza todos na hora. Do total guarda-se o último campo digitado
  // (caixas ou peças); o outro sai da conta.
  const [amountEdit, setAmountEdit] = useState<
    (TypedQuantity & { at: string }) | null
  >(null);
  const [roundsEdit, setRoundsEdit] = useState<{
    text: string;
    at: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Caixas que não dão uma por data (dono, 14/11/2026): nada é gerado e o
  // aviso diz quantas faltam, com as saídas. `add`: veio do "+ Programação".
  const [short, setShort] = useState<
    (RoundsShortage & { kind: "generate" | "add" }) | null
  >(null);
  // Cores incluídas do vencedor, vindas do card "Variações" (evento).
  const [colorsPicked, setColorsPicked] = useState<ColorsEventDetail | null>(
    null,
  );
  // Caixa alterada do vencedor ("Alterar", card de embalagens): a conta usa
  // a Qtd/caixa e o CBM dela.
  const [packOverride, setPackOverride] = useState<PackingEventDetail | null>(
    null,
  );
  // Caixas digitadas por cor (o total do pedido passa a ser a soma). Valem
  // enquanto somam as peças da tela; mexer no total ou nas datas depois
  // volta à divisão igual.
  const [custom, setCustom] = useState<{
    itemId: string;
    cartons: Record<string, number>;
  } | null>(() =>
    chosenItemId && savedCartons
      ? { itemId: chosenItemId, cartons: savedCartons }
      : null,
  );
  // O que a última renderização mostrou: as rodadas da tela, o `apply` da
  // programação e a divisão por cor (para editar a partir dela).
  const liveRef = useRef<number[]>([]);
  const datesRef = useRef<string[]>([]);
  const applyRef = useRef<((q: number[]) => void) | null>(null);
  const shownRef = useRef<{
    itemId: string;
    cartons: Record<string, number>;
  } | null>(null);

  // Marcou outro item (ou nenhum): o que vinha do anterior sai. O aviso e o
  // arredondamento anotados somem; a programação ainda não gravada sai da
  // tela ou, de volta ao item da escolha gravada, a gravada volta.
  const markItem = useEffectEvent((next: string | null) => {
    if (next === chosen) return;
    setChosen(next);
    setError(null);
    setShort(null);
    // Nova solicitação: as caixas digitadas eram da caixa do produto
    // anterior; a quantidade do formulário (em peças) fica e as caixas saem
    // da caixa do novo.
    if (controlledQty) setAmountEdit(null);
    const action = scheduleOnItemChange({
      on: scheduled,
      next,
      savedItem,
      savedKept,
    });
    if (action === "keep") return;
    const rounds =
      ref.current?.querySelectorAll("[data-schedule-item]").length ?? 0;
    setSeed((s) => ({
      key: s.key + 1,
      initial: action === "restore" ? schedule : null,
    }));
    setScheduled(action === "restore");
    if (action === "restore" && schedule) {
      setQty(String(scheduleTotal(schedule)));
      setAmountEdit(null);
      setRoundsEdit(null);
    } else if (rounds) {
      // Sem as rodadas, "Programações" continua com quantas eram.
      setRoundsEdit({ text: String(rounds), at: 0 });
      setRegenerate(true);
    }
  });

  // Nova solicitação: o item é o produto escolhido no campo acima.
  useEffect(() => {
    if (radioMode) return;
    const frame = requestAnimationFrame(() =>
      markItem(controlledItemId ?? null),
    );
    return () => cancelAnimationFrame(frame);
  }, [radioMode, controlledItemId]);

  // O item escolhido é o rádio "chosen" da tabela (no mesmo formulário). Além
  // de ouvir a troca, lê o que está marcado ao abrir e ao voltar para a
  // página: o navegador pode devolver o rádio marcado (ou nenhum) sem avisar.
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const sync = () => {
      if (!radioMode) return;
      const el = form.querySelector<HTMLInputElement>(
        'input[name="chosen"]:checked',
      );
      markItem(el ? el.value : null);
    };
    const onChange = (e: Event) => {
      if (!radioMode) return;
      const el = e.target;
      if (el instanceof HTMLInputElement && el.name === "chosen" && el.checked)
        markItem(el.value);
    };
    const onColors = (e: Event) => {
      const detail = (e as CustomEvent<ColorsEventDetail>).detail;
      colorsChanged(detail);
      setColorsPicked(detail);
    };
    // Variações: com a composição por cor sem fechar caixas inteiras, nada é
    // gravado; a tela já diz o ajuste (o servidor também recusa).
    const onSubmit = (e: SubmitEvent) => {
      const blocked = ref.current?.querySelector<HTMLElement>(
        "[data-colors-error], [data-weight-block]",
      );
      if (!blocked) return;
      e.preventDefault();
      blocked.scrollIntoView({ block: "center", behavior: "smooth" });
    };
    const onCartons = (e: Event) =>
      typeCartons((e as CustomEvent<CartonsEventDetail>).detail);
    const onRounds = (e: Event) =>
      setRounds((e as CustomEvent<RoundsEventDetail>).detail);
    const onPacking = (e: Event) =>
      setPackOverride((e as CustomEvent<PackingEventDetail>).detail);
    const frame = requestAnimationFrame(sync);
    form.addEventListener("change", onChange);
    form.addEventListener(PACKING_EVENT, onPacking);
    form.addEventListener(COLORS_EVENT, onColors);
    form.addEventListener(CARTONS_EVENT, onCartons);
    form.addEventListener(ROUNDS_EVENT, onRounds);
    form.addEventListener("submit", onSubmit);
    window.addEventListener("pageshow", sync);
    return () => {
      cancelAnimationFrame(frame);
      form.removeEventListener("change", onChange);
      form.removeEventListener(PACKING_EVENT, onPacking);
      form.removeEventListener(COLORS_EVENT, onColors);
      form.removeEventListener(CARTONS_EVENT, onCartons);
      form.removeEventListener(ROUNDS_EVENT, onRounds);
      form.removeEventListener("submit", onSubmit);
      window.removeEventListener("pageshow", sync);
    };
  }, [radioMode]);

  const intl = labels.intl;
  const fmt = (n: number, digits = 0) =>
    n.toLocaleString(intl, { maximumFractionDigits: digits });
  /** Fração de container: nunca "0" para o que ocupa pouco. */
  const frac = (n: number) =>
    n > 0 && n < 0.005 ? `<${fmt(0.01, 2)}` : fmt(n, 2);
  /** Ocupação: menos de 1% aparece como "<1". */
  const pctText = (pct: number) => (pct === 0 ? "<1" : String(pct));

  // A caixa da conta: só a do item marcado em "Escolher" (sem item marcado,
  // nenhuma: nada é calculado nem gerado).
  const baseItem = items.find((i) => i.id === chosen) ?? null;
  const item =
    baseItem && packOverride?.itemId === baseItem.id && packOverride.carton
      ? {
          ...baseItem,
          masterCartonQty: packOverride.carton,
          cbmPerCarton: packOverride.cbm ?? baseItem.cbmPerCarton,
        }
      : baseItem;
  const capacity =
    containerTypes.find((c) => c.code === container)?.capacityCbm ?? null;
  // "Total de caixas" e "Quantidade (peças)": o mesmo número em duas
  // unidades, pelas peças por caixa master do item. Sem nada digitado
  // acompanham a tela: as peças de agora e, em caixas inteiras, elas ou (em
  // branco) as da planilha. Sem as peças por caixa não há como converter: o
  // campo que sairia da conta fica como estava.
  const perCarton = item?.masterCartonQty ?? null;
  const typed = amountEdit && amountEdit.at === qty ? amountEdit : null;
  const { cartons: total, pieces } = quantityFields({
    typed,
    base: qty,
    masterCartonQty: perCarton,
    sheetQty: item?.sheetQty,
  });
  /**
   * Total do gerador em peças; NaN sem conversão. Digitado em peças vale
   * como está (a conta arredonda para caixas master inteiras e diz quanto);
   * senão, caixas × peças por caixa.
   */
  const totalPieces = () =>
    typed?.unit === "pieces" && perCarton
      ? parseCount(typed.text)
      : (piecesFromCartons(parseCount(total), perCarton) ?? NaN);
  const typeAmount = (unit: TypedQuantity["unit"], text: string) => {
    const next: TypedQuantity = {
      unit,
      text,
      pieces: unit === "pieces" ? text : pieces,
    };
    // Nova solicitação: sem programação, o que se digita no card (caixas ou
    // peças) é a quantidade do produto no formulário, na hora. O digitado
    // vale enquanto ela for essa; mudou de fora (o pedido mínimo ao sair do
    // campo, por exemplo), o card volta a mostrar a do formulário.
    let at = qty;
    if (controlledQty && !scheduled) {
      const now = quantityFields({
        typed: next,
        base: qty,
        masterCartonQty: perCarton,
        sheetQty: item?.sheetQty,
      }).pieces;
      if (now !== qty) {
        onQuantityChange?.(now);
        at = now;
      }
    }
    setAmountEdit({ ...next, at });
    setError(null);
    setShort(null);
  };
  // Peças travadas (dono, 14/11/2026): com as peças por caixa master do
  // item, só "Total de caixas" se digita; "Quantidade (peças)" é caixas ×
  // peças por caixa. Sem elas não há conversão e as peças seguem editáveis.
  const piecesLocked = !!perCarton;
  // Pedido mínimo (Nova solicitação): a quantidade do formulário abaixo dele
  // bloqueia o envio, com o aviso no campo que se digita (as caixas quando
  // as peças estão travadas; o navegador não valida campo travado).
  const qtyNumber = Number(String(qty).replace(",", ".")) || 0;
  const belowMoq = !!moq && String(qty).trim() !== "" && qtyNumber < moq.min;
  const belowText = moq?.below ?? "";
  useEffect(() => {
    const active = piecesLocked ? cartonsRef.current : piecesRef.current;
    const other = piecesLocked ? piecesRef.current : cartonsRef.current;
    active?.setCustomValidity(belowMoq ? belowText : "");
    other?.setCustomValidity("");
  }, [belowMoq, belowText, piecesLocked]);
  // Composição de containers: a carga deste produto, depois de cada
  // renderização (as rodadas da tela estão em `liveRef`, escritas pelo gerador).
  const lastLoad = useRef<string>("");
  // Fora da Nova solicitação, a Seleção de itens manda a carga para a fonte
  // da Composição da tela (consulta conjunta, dono, 07/12/2026).
  const source = useCompositionSource();
  const emitLoad = useEffectEvent(() => {
    const sink = onLoadChange ?? source?.setLoad;
    if (!sink) return;
    const single = Number(String(qty).replace(",", ".")) || 0;
    const live = liveRef.current.length
      ? liveRef.current
      : single > 0
        ? [single]
        : [];
    const load: SelectionLoad | null = item
      ? {
          pieces: [...live],
          dates: liveRef.current.length ? [...datesRef.current] : [],
          masterCartonQty: item.masterCartonQty ?? null,
          cbmPerCarton: item.cbmPerCarton ?? null,
          containerCode: container || null,
          capacityCbm: capacity,
        }
      : null;
    const text = JSON.stringify(load);
    if (text === lastLoad.current) return;
    lastLoad.current = text;
    sink(load);
  });
  useEffect(() => {
    emitLoad();
  });
  const hasCarton = !!(item && usable(item) && capacity);
  const perContainer =
    hasCarton && item
      ? Math.floor(capacity! / item.cbmPerCarton! + 1e-9)
      : null;
  const loadOf = (pieces: number) =>
    roundLoad(pieces, item?.masterCartonQty, item?.cbmPerCarton, capacity);

  /**
   * Total em N rodadas iguais: com as peças por caixa master do item, em
   * caixas inteiras (a conta de `planPurchaseRounds`); nulo quando não há uma
   * caixa por data (o "+ Programação" mostra o aviso). Sem elas, em peças.
   */
  function divide(amount: number, count: number): number[] | null {
    const n = Math.max(1, Math.min(maxRounds, Math.floor(count)));
    if (perCarton && amount > 0) {
      const boxes = Math.ceil(amount / perCarton - 1e-9);
      if (roundsShortage(boxes, n)) return null;
      return spread(boxes, n).map((b) => b * perCarton);
    }
    return spread(amount, n);
  }

  /**
   * N partes: pelo percentual de cada entrega do pedido (dono, 19/11/2026),
   * ou iguais.
   */
  function spread(amount: number, n: number): number[] {
    const w = fixedPlan?.weights;
    return w && w.length === n && w.some((x) => x > 0)
      ? spreadCartons(amount, w)
      : splitEvenly(amount, n, maxRounds);
  }
  const weighted = (n: number) => {
    const w = fixedPlan?.weights;
    return !!w && w.length === n && w.some((x) => x > 0);
  };

  /**
   * Gera com caixas e datas já resolvidas (as saídas do aviso de caixas que
   * faltam): a mesma conta do "Gerar programação".
   */
  function generateCartons(
    apply: (q: number[]) => void,
    cartons: number,
    count: number,
  ) {
    if (!item || !perCarton || cartons < count || count < 1) return;
    setError(null);
    setShort(null);
    const out = hasCarton
      ? planPurchaseRounds({
          total: cartons * perCarton,
          rounds: count,
          masterCartonQty: item.masterCartonQty,
          cbmPerCarton: item.cbmPerCarton,
          containerCbm: capacity,
          maxRounds,
        })
      : null;
    if (out && "plan" in out && !weighted(count)) {
      apply(out.plan.rounds.map((r) => r.pieces));
    } else {
      apply(spread(cartons, count).map((b) => b * perCarton));
    }
    setAmountEdit(null);
    setRoundsEdit(null);
  }

  function generate(apply: (q: number[]) => void, roundsValue: string) {
    // Sem item marcado não há caixa para a conta: nada é gerado (o botão fica
    // desligado e Enter nos campos também não gera).
    if (!item) return;
    const boxes = parseCount(total);
    if (!Number.isInteger(boxes) || boxes <= 0) {
      setError(gen.errorTotal);
      return;
    }
    const count = parseCount(roundsValue);
    if (!Number.isInteger(count) || count < 1 || count > maxRounds) {
      setError(fill(gen.errorRounds, { max: maxRounds }));
      return;
    }
    // Caixas → peças: sem as peças por caixa master do item não há conversão.
    const n = totalPieces();
    if (!perCarton || !(n > 0)) {
      // Diz o dado que falta; faltando também o CBM, os dois.
      setError(!item.cbmPerCarton && gen.noData ? gen.noData : gen.noPieces);
      return;
    }
    setError(null);
    if (!hasCarton) {
      // Sem o CBM da caixa não há conta de containers: as caixas são
      // divididas igualmente. Sem uma caixa por data, o aviso.
      const missing = roundsShortage(boxes, count);
      if (missing) {
        setShort({ ...missing, kind: "generate" });
        return;
      }
      setShort(null);
      apply(spread(boxes, count).map((b) => b * perCarton));
    } else {
      const out = planPurchaseRounds({
        total: n,
        rounds: count,
        masterCartonQty: item!.masterCartonQty,
        cbmPerCarton: item!.cbmPerCarton,
        containerCbm: capacity,
        maxRounds,
      });
      if ("short" in out) {
        // Faltam caixas para uma por data: nada é gerado (dono, 14/11/2026).
        setShort({ ...out.short, kind: "generate" });
        return;
      }
      setShort(null);
      if ("error" in out) {
        setError(
          out.error === "too_big"
            ? fill(gen.tooBig, {
                cbm: fmt(item!.cbmPerCarton!, 4),
                container,
                cap: fmt(capacity!, 2),
              })
            : out.error === "rounds"
              ? fill(gen.errorRounds, { max: maxRounds })
              : gen.errorTotal,
        );
        return;
      }
      const { plan } = out;
      // Percentual por entrega no pedido: as caixas nessa proporção.
      apply(
        weighted(count)
          ? spread(boxes, count).map((b) => b * perCarton)
          : plan.rounds.map((r) => r.pieces),
      );
    }
    // Gerado: os campos voltam a acompanhar as rodadas da tela.
    setAmountEdit(null);
    setRoundsEdit(null);
  }

  const chip = (on: boolean) =>
    cx(
      "rounded-md border px-2.5 py-1 text-xs font-semibold",
      on
        ? "border-brand-600 bg-brand-600 text-white"
        : "border-zinc-300 bg-white text-zinc-700 hover:bg-brand-50",
    );

  /** O cálculo escrito: a caixa, o container e o que as rodadas ocupam. */
  const calculation = (live: number[], roundsValue: string) => {
    if (!item)
      return (
        <p
          id={selectItemId}
          className="font-medium text-amber-800"
          data-generate-item="none"
          data-generate-select-item
        >
          {gen.selectItem}
        </p>
      );
    if (!hasCarton || perContainer === null) {
      // Com as peças por caixa a conversão vale (só não há containers);
      // sem elas, caixas não viram peças. Faltando os dois, os dois.
      const noCbm = !item.cbmPerCarton;
      return (
        <p
          className="text-amber-800"
          data-generate-item={
            perCarton
              ? "missing"
              : noCbm && gen.noData
                ? "no-data"
                : "no-pieces"
          }
        >
          {perCarton
            ? gen.noCarton
            : noCbm && gen.noData
              ? gen.noData
              : gen.noPieces}
        </p>
      );
    }
    // Rodadas da tela; sem programação, a prévia do que seria gerado.
    const typedTotal = totalPieces();
    const typedRounds = parseCount(roundsValue);
    const planned =
      !live.length &&
      typedTotal > 0 &&
      Number.isInteger(typedRounds) &&
      typedRounds >= 1 &&
      typedRounds <= maxRounds
        ? planPurchaseRounds({
            total: typedTotal,
            rounds: typedRounds,
            masterCartonQty: item.masterCartonQty,
            cbmPerCarton: item.cbmPerCarton,
            containerCbm: capacity,
            maxRounds,
          })
        : null;
    const preview = planned && "plan" in planned ? planned.plan : null;
    const shown = live.length
      ? live
      : preview
        ? preview.rounds.map((r) => r.pieces)
        : [];
    const loads = shown
      .map(loadOf)
      .filter(
        (l): l is RoundLoad & { containers: number; needed: number } =>
          !!l && l.containers !== null && l.needed !== null,
      );
    const complete = loads.length > 0 && loads.length === shown.length;
    // "Resultado da programação" (dono, 15/11/2026): uma faixa só, com os
    // resultados finais (sem fórmulas): a caixa e a capacidade, cada
    // programação e o total. Sem programação ainda, os dois últimos grupos
    // ficam com "—".
    const summary = complete
      ? scheduleResult(shown, loads, perContainer)
      : null;
    const dash = "—";
    const res = gen.res;
    /** "100" ou "100 a 101" (programações diferentes). */
    const span = ([min, max]: [number, number], f: (n: number) => string) =>
      min === max ? f(min) : fill(res.range, { min: f(min), max: f(max) });
    /** Peso em kg (ou na unidade gravada); "—" sem o peso. */
    const weightText = (w: SelectionWeight | null) =>
      w && w.value !== null && w.value > 0
        ? `${fmt(w.value, 3)} ${w.unit}`
        : dash;
    const weight = item.netWeight ?? null;
    const gross = item.grossWeight ?? null;
    // Peso da caixa master (dono, 09/12/2026): o bruto quando o item tem,
    // senão o líquido; por peça × as peças da caixa (ou o da caixa, quando
    // o dado já é por caixa).
    const has = (w: SelectionWeight | null) =>
      !!w && w.value !== null && w.value > 0 && w.unit === "kg";
    const heavy = has(gross)
      ? { w: gross!, kind: "gross" as const }
      : has(weight)
        ? { w: weight!, kind: "net" as const }
        : null;
    const cartonKg = !heavy
      ? null
      : heavy.w.basis === "piece"
        ? weightOf(
            { kg: heavy.w.value!, kind: heavy.kind },
            item.masterCartonQty,
          )
        : heavy.w.basis === "carton"
          ? heavy.w.value
          : null;
    const kind = heavy?.kind ?? "net";
    const kgText = (kg: number) => fill(res.weightValue, { kg: fmt(kg, 2) });
    const cartonsKg = (cartons: number) =>
      kgText(Math.round(cartonKg! * cartons * 1e6) / 1e6);
    const over = overCartonLimit(cartonKg, cartonWeightLimit?.kg);
    const groups: Array<{
      key: "carton" | "per-round" | "total";
      title: string;
      /**
       * `withNext`: o campo e o seguinte ficam juntos quando a faixa quebra
       * a linha (o peso líquido e o bruto, lado a lado).
       */
      fields: Array<{
        key: string;
        label: string;
        value: string;
        withNext?: boolean;
        /** Em vermelho: a caixa acima do peso máximo das Configurações. */
        alert?: boolean;
      }>;
    }> = [
      {
        key: "carton",
        title: res.carton,
        fields: [
          {
            key: "pieces-per-carton",
            label: res.piecesPerCarton,
            value: fmt(item.masterCartonQty!),
          },
          {
            key: "inner",
            label: res.inner,
            value:
              item.innerQty && item.innerQty > 0 ? fmt(item.innerQty) : dash,
          },
          {
            key: "cbm-per-carton",
            label: res.cbmPerCarton,
            value: fill(res.volumeValue, { cbm: fmt(item.cbmPerCarton!, 4) }),
          },
          {
            key: "net-weight",
            // A base do dado no rótulo: por caixa master, por peça ou total.
            label: weight ? res.netWeightBasis[weight.basis] : res.netWeight,
            value: weightText(weight),
            withNext: true,
          },
          {
            // Peso bruto (dono, 16/11/2026): logo depois do líquido, da
            // mesma fonte e no mesmo formato; "—" sem o dado.
            key: "gross-weight",
            label: gross ? res.grossWeightBasis[gross.basis] : res.grossWeight,
            value: weightText(gross),
          },
          {
            key: "carton-weight",
            label: res.cartonWeight[kind],
            value: cartonKg === null ? dash : kgText(cartonKg),
            alert: over,
          },
          {
            key: "capacity",
            label: fill(res.capacity, { container }),
            value: fill(res.capacityValue, {
              cartons: fmt(perContainer),
              pieces: fmt(perContainer * item.masterCartonQty!),
            }),
          },
        ],
      },
      {
        key: "per-round",
        title: res.perRound,
        fields: summary
          ? [
              {
                key: "cartons",
                label: res.cartons,
                value: span(summary.perRound.cartons, (n) => fmt(n)),
              },
              {
                key: "pieces",
                label: res.pieces,
                value: span(summary.perRound.pieces, (n) => fmt(n)),
              },
              {
                key: "volume",
                label: res.volume,
                value: fill(res.volumeValue, {
                  cbm: span(summary.perRound.cbm, (n) => fmt(n, 2)),
                }),
              },
              {
                key: "weight",
                label: res.totalWeight[kind],
                value:
                  cartonKg === null
                    ? dash
                    : span(summary.perRound.cartons, cartonsKg),
              },
              {
                key: "occupancy",
                label: fill(res.occupancy, { container }),
                value: span(summary.perRound.pct, (n) => `${pctText(n)}%`),
              },
            ]
          : [
              { key: "cartons", label: res.cartons, value: dash },
              { key: "pieces", label: res.pieces, value: dash },
              { key: "volume", label: res.volume, value: dash },
              { key: "weight", label: res.totalWeight[kind], value: dash },
              {
                key: "occupancy",
                label: fill(res.occupancy, { container }),
                value: dash,
              },
            ],
      },
      {
        key: "total",
        title: res.total,
        fields: [
          {
            key: "rounds",
            label: res.rounds,
            value: summary ? fmt(summary.rounds) : dash,
          },
          {
            key: "cartons",
            label: res.cartons,
            value: summary ? fmt(summary.total.cartons) : dash,
          },
          {
            key: "pieces",
            label: res.pieces,
            value: summary ? fmt(summary.total.pieces) : dash,
          },
          {
            key: "volume",
            label: res.volume,
            value: summary
              ? fill(res.volumeValue, { cbm: fmt(summary.total.cbm, 2) })
              : dash,
          },
          {
            key: "weight",
            label: res.totalWeight[kind],
            value:
              summary && cartonKg !== null
                ? cartonsKg(summary.total.cartons)
                : dash,
          },
          {
            // O total em containers do tipo escolhido, em %: arredondado só
            // aqui, e acima de 100% quando passa de um container.
            key: "equivalent",
            label: res.equivalent,
            value: summary
              ? fill(res.equivalentValue, {
                  pct: equivalentPercent(summary.total.equivalent),
                  container,
                })
              : dash,
          },
        ],
      },
    ];
    return (
      <div
        className="min-w-0 space-y-1.5 text-zinc-700"
        data-generate-calc
        data-generate-item="ok"
      >
        <p className="text-sm font-semibold text-zinc-900">{res.title}</p>
        {/* Tudo à vista, sem rolagem para o lado (dono, 16/11/2026; até
            então a faixa rolava no card estreito): os grupos e os campos
            quebram a linha quando não cabem. Os grupos de uma linha se
            esticam até a borda; a divisória à esquerda e em cima de cada
            grupo some na borda da faixa (margem de -1 px, cortada pelo
            quadro). O peso líquido e o bruto quebram juntos. Cada campo
            pode quebrar o próprio texto só se sozinho não couber. */}
        <div
          className="overflow-hidden rounded-lg bg-zinc-100"
          role="group"
          aria-label={res.title}
          data-generate-strip
        >
          <div className="-ml-px -mt-px flex flex-wrap">
            {groups.map((g) => (
              <section
                key={g.key}
                className="min-w-0 flex-auto border-l border-t border-zinc-300 px-2 py-2"
                data-generate-group={g.key}
                {...(g.key === "total" ? { "data-generate-result": "" } : {})}
              >
                <h4 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                  {g.title}
                </h4>
                <div className="flex flex-wrap gap-x-2.5 gap-y-1.5">
                  {fieldUnits(g.fields).map((unit) => (
                    <dl key={unit[0].key} className="flex min-w-0 gap-x-2.5">
                      {unit.map((f) => (
                        <div
                          key={f.key}
                          className="min-w-0"
                          data-generate-field={f.key}
                        >
                          <dt className="text-[11px] leading-4 text-zinc-500">
                            {f.label}
                          </dt>
                          <dd
                            className={cx(
                              "text-[13px] font-semibold leading-5 tabular-nums",
                              f.alert ? "text-red-700" : "text-zinc-900",
                            )}
                            data-weight-over={f.alert || undefined}
                          >
                            {f.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
        {over && cartonKg !== null ? (
          <p
            className="text-xs font-medium text-red-700"
            role="alert"
            data-weight-alert
            {...(cartonWeightLimit?.block ? { "data-weight-block": "" } : {})}
          >
            {fill(
              cartonWeightLimit?.block ? res.weightBlocked : res.weightAlert,
              {
                kg: fmt(cartonKg, 2),
                kind: res.weightKind[kind],
                limit: fmt(cartonWeightLimit?.kg ?? 0, 2),
              },
            )}
          </p>
        ) : null}
      </div>
    );
  };

  /**
   * Caixas de uma cor digitadas no card (dono, 14/11/2026): as outras cores
   * ficam como estão e o total do pedido vira a soma das cores. Com a
   * programação, o novo total é espalhado pelas datas na proporção de cada
   * uma (caixas inteiras); sem ela, vira a quantidade.
   */
  /** As peças de cada programação de fora (empresas do grupo econômico). */
  const setRounds = useEffectEvent((d: RoundsEventDetail) => {
    if (d.prefix !== prefix || !d.quantities.length) return;
    const total = d.quantities.reduce((a, b) => a + b, 0);
    if (fixedPlan && fixedPlan.count >= 2) {
      if (d.quantities.length === fixedPlan.count)
        applyRef.current?.(d.quantities);
      return;
    }
    setQty(String(total));
    setAmountEdit(null);
  });
  const typeCartons = useEffectEvent((d: CartonsEventDetail) => {
    if (!item || item.id !== d.itemId) return;
    if (d.reset) {
      setCustom(null);
      return;
    }
    const per = item.masterCartonQty;
    if (!per || per < 1) return;
    const base =
      shownRef.current?.itemId === item.id ? shownRef.current.cartons : {};
    if (d.share) {
      shareColors(item.id, per, d.share, base);
      return;
    }
    if (!d.color || d.cartons === undefined) return;
    retotal(
      item.id,
      per,
      {
        ...(custom?.itemId === item.id ? custom.cartons : {}),
        ...base,
        [d.color]: Math.max(0, Math.round(d.cartons)),
      },
      Object.keys(base),
    );
  });

  /**
   * Calculadora do bloco Variações (dono, 10/12/2026): cada variação marcada
   * ocupa o % pedido de um container em cada programação (`shareCartons`);
   * as não marcadas ficam com as caixas que tinham, repartidas igualmente
   * pelas programações. Cada programação passa a ter as caixas das marcadas
   * mais a parte das outras.
   */
  function shareColors(
    itemId: string,
    per: number,
    share: { rows: string[][]; percent: number },
    base: Record<string, number>,
  ) {
    if (!perContainer) return;
    const rows = share.rows
      .map((r) => r.filter((k) => k in base))
      .filter((r) => r.length);
    if (!rows.length || !(share.percent > 0)) return;
    // Só a programação já gerada conta; sem ela, o pedido único (dono,
    // 10/12/2026: "o número digitado em Programações não entra").
    const live = liveRef.current;
    const useRounds = scheduled && live.length > 0 && !!applyRef.current;
    const count = useRounds ? live.length : 1;
    const { perRound, totals } = shareCartons({
      perContainer,
      percent: share.percent,
      rounds: count,
      rows,
    });
    const picked = Object.values(perRound).reduce((s, n) => s + n, 0);
    const others = Object.keys(base)
      .filter((k) => !(k in totals))
      .reduce((s, k) => s + (base[k] ?? 0), 0);
    setCustom({ itemId, cartons: { ...base, ...totals } });
    setError(null);
    if (useRounds)
      applyRef.current!(
        spreadCartons(others, Array<number>(count).fill(1)).map(
          (o) => (o + picked) * per,
        ),
      );
    else {
      setQty(String((others + picked) * per));
      setAmountEdit(null);
    }
  }

  /** Grava as caixas por cor e faz do total a soma das cores incluídas. */
  function retotal(
    itemId: string,
    per: number,
    map: Record<string, number>,
    included: string[],
  ) {
    const total = included.reduce((s, c) => s + (map[c] ?? 0), 0);
    setCustom({ itemId, cartons: map });
    setError(null);
    const live = liveRef.current;
    if (scheduled && live.length && applyRef.current)
      applyRef.current(spreadCartons(total, live).map((n) => n * per));
    else {
      setQty(String(total * per));
      setAmountEdit(null);
    }
  }

  /**
   * Com caixas digitadas, tirar uma cor tira as caixas dela do total; pôr de
   * volta devolve as que ela tinha (ou a média das outras).
   */
  const colorsChanged = useEffectEvent((d: ColorsEventDetail) => {
    const before = shownRef.current;
    if (!item || item.id !== d.itemId || custom?.itemId !== item.id) return;
    if (!before || before.itemId !== item.id) return;
    const was = Object.keys(before.cartons);
    if (
      was.length === d.colors.length &&
      d.colors.every((c) => was.includes(c))
    )
      return;
    const per = item.masterCartonQty;
    if (!per || per < 1 || !d.colors.length) return;
    const known = d.colors.filter((c) => c in before.cartons);
    const avg = known.length
      ? Math.round(
          known.reduce((s, c) => s + before.cartons[c], 0) / known.length,
        )
      : 0;
    const map = { ...custom.cartons, ...before.cartons };
    for (const c of d.colors) if (!(c in map)) map[c] = avg;
    retotal(item.id, per, map, d.colors);
  });

  /**
   * Caixas que não dão uma por data (dono, 14/11/2026): quantas faltam e as
   * saídas. Aumentar o total para uma caixa por data ou, ao gerar, reduzir as
   * datas às caixas que há; no "+ Programação", manter as datas da tela.
   */
  const shortNotice = (
    apply: (q: number[]) => void,
    s: RoundsShortage & { kind: "generate" | "add" },
  ) => {
    const button =
      "rounded-md border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100";
    return (
      <div
        role="alert"
        className="space-y-1.5 rounded-md bg-amber-50 px-2.5 py-2 text-amber-900"
        data-generate-short={s.missing}
      >
        <p className="font-medium">
          {fill(gen.short, {
            missing: fmt(s.missing),
            rounds: fmt(s.rounds),
            cartons: fmt(s.cartons),
          })}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => generateCartons(apply, s.rounds, s.rounds)}
            data-generate-short-up={s.rounds}
            className={button}
          >
            {fill(gen.shortUp, { cartons: fmt(s.rounds) })}
          </button>
          {fixedPlan ? null : s.kind === "add" ? (
            <button
              type="button"
              onClick={() => setShort(null)}
              data-generate-short-keep
              className={button}
            >
              {fill(gen.shortKeep, { rounds: fmt(s.rounds - 1) })}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => generateCartons(apply, s.cartons, s.cartons)}
              data-generate-short-down={s.cartons}
              className={button}
            >
              {s.cartons === 1
                ? gen.shortDownOne
                : fill(gen.shortDown, { rounds: fmt(s.cartons) })}
            </button>
          )}
        </div>
      </div>
    );
  };

  const generator = (apply: (q: number[]) => void, live: number[]) => {
    applyRef.current = apply;
    liveRef.current = live;
    const roundsValue = fixedPlan
      ? String(Math.max(1, fixedPlan.count))
      : roundsEdit && roundsEdit.at === live.length
        ? roundsEdit.text
        : String(live.length || 2);
    // Pedido único do pedido inteiro: nada a gerar, só a quantidade.
    const single = !!fixedPlan && fixedPlan.count < 2;
    // Nova solicitação (dono, 19/11/2026): os campos dividem a largura toda
    // do cartão, numa linha ou mais, sem colunas vazias à direita.
    const fillWidth = !!fixedPlan;
    // "Containers por rodada": o que as rodadas da tela precisam; sem
    // programação, o que a prévia (total ÷ rodadas) precisaria.
    const typedTotal = totalPieces();
    const typedRounds = parseCount(roundsValue);
    const shown = live.length
      ? live
      : hasCarton &&
          typedTotal > 0 &&
          Number.isInteger(typedRounds) &&
          typedRounds >= 1 &&
          typedRounds <= maxRounds
        ? (divide(typedTotal, typedRounds) ?? [])
        : [];
    const range = hasCarton
      ? containersPerRound(
          shown,
          item!.masterCartonQty,
          item!.cbmPerCarton,
          capacity,
        )
      : null;
    const perRoundText = !range
      ? "—"
      : range.needed.min === range.needed.max
        ? fmt(range.needed.max)
        : fill(gen.perRoundRange, {
            min: fmt(range.needed.min),
            max: fmt(range.needed.max),
          });
    return (
      <div
        className="@container mt-1 space-y-2 rounded-lg border border-brand-200 bg-white p-2.5 text-xs"
        data-rounds-generator
        role="group"
        aria-label={gen.title}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement))
            return;
          // Sem programação, "Quantidade (peças)" é a quantidade da escolha:
          // Enter grava, como antes de o campo vir para esta linha.
          if (!scheduled && e.target.hasAttribute("data-selection-quantity"))
            return;
          e.preventDefault();
          generate(apply, roundsValue);
        }}
      >
        <p className="font-semibold text-zinc-900">{gen.title}</p>
        <p className="text-zinc-600">{gen.hint}</p>
        {/* Os campos numa linha só quando o cartão tem largura (ele ocupa a
            área de conteúdo inteira): os números dividem o espaço, o
            container e o botão ficam do tamanho deles. "Total de caixas" e
            "Quantidade (peças)" ficam lado a lado em colunas iguais (mesma
            largura), nunca menores que o rótulo mais comprido. Com menos
            largura (tablet deitado com o menu aberto), os campos seguem numa
            linha e o botão desce; em cartão estreito, em 3 ou 2 colunas. A
            medida é a do bloco (@container), que é a mesma com a programação
            ligada ou desligada. */}
        {/* Nova solicitação (dono, 19/11/2026): os campos dividem a largura
            toda, em uma linha ou mais (antes, com "Entregas" e o botão
            escondidos na entrega única, as colunas vazias da grade deixavam
            os campos espremidos à esquerda e espaço em branco à direita). */}
        <div
          className={cx(
            "items-end gap-x-2.5 gap-y-2",
            fillWidth
              ? // Cada campo cresce até fechar a linha (também a de baixo,
                // quando quebra), do tamanho do rótulo para cima.
                "flex flex-wrap [&>div]:flex-[1_1_9rem] [&>label]:flex-[1_1_9rem] [&>p]:basis-full"
              : "grid grid-cols-2 @md:grid-cols-3 @[47.5rem]:grid-cols-[minmax(7rem,1fr)_minmax(7rem,1fr)_minmax(5rem,1fr)_auto_minmax(max-content,1fr)_minmax(max-content,1fr)] @[57rem]:grid-cols-[minmax(7rem,1fr)_minmax(7rem,1fr)_minmax(5rem,1fr)_auto_minmax(max-content,1fr)_minmax(max-content,1fr)_auto]",
          )}
          data-generate-fields
          data-generate-fill={fillWidth || undefined}
        >
          <label className="min-w-0 space-y-1">
            <span className="block font-medium text-zinc-700">{gen.total}</span>
            <input
              ref={cartonsRef}
              type="text"
              inputMode="numeric"
              value={total}
              onChange={(e) => typeAmount("cartons", e.target.value)}
              // Peças travadas: as caixas são a quantidade que se digita
              // (obrigatória no pedido único; abaixo do mínimo, sobe a ele).
              required={quantityRequired && !scheduled && piecesLocked}
              // Só no pedido único: com a programação, a quantidade é a soma
              // das datas (abaixo do mínimo, o aviso bloqueia o envio).
              onBlur={piecesLocked && !scheduled ? onQuantityBlur : undefined}
              aria-describedby={moq && piecesLocked ? moqHintId : undefined}
              aria-invalid={(piecesLocked && belowMoq) || undefined}
              data-generate-total
              className={cx(
                inputDenseClass,
                "w-full tabular-nums",
                piecesLocked && belowMoq && "border-red-400",
              )}
            />
          </label>
          {/* A quantidade da escolha, em peças: só vai no formulário sem
              programação (com ela, a quantidade é a soma das rodadas). */}
          <label className="min-w-0 space-y-1">
            <span className="block font-medium text-zinc-700">{label}</span>
            {/* Nova solicitação: o pedido único também se digita aqui (a
                linha de quantidade saiu da tela), com o pedido mínimo. */}
            <input
              ref={piecesRef}
              type="text"
              name={scheduled || controlledQty ? undefined : "quantity"}
              inputMode="numeric"
              autoComplete="off"
              required={quantityRequired && !scheduled && !piecesLocked}
              readOnly={piecesLocked}
              tabIndex={piecesLocked ? -1 : undefined}
              aria-readonly={piecesLocked || undefined}
              title={piecesLocked ? labels.piecesLocked : undefined}
              value={pieces}
              onChange={(e) => typeAmount("pieces", e.target.value)}
              onBlur={!piecesLocked && !scheduled ? onQuantityBlur : undefined}
              aria-describedby={
                moq ? `${quantityHintId} ${moqHintId}` : quantityHintId
              }
              aria-invalid={(!piecesLocked && belowMoq) || undefined}
              data-selection-quantity
              data-selection-quantity-locked={piecesLocked || undefined}
              className={cx(
                inputDenseClass,
                "w-full tabular-nums",
                piecesLocked && "cursor-not-allowed bg-zinc-100 text-zinc-600",
                !piecesLocked && belowMoq && "border-red-400",
              )}
            />
          </label>
          <label className={single ? "hidden" : "min-w-0 space-y-1"}>
            <span className="block font-medium text-zinc-700">
              {gen.rounds}
            </span>
            <input
              type="number"
              min="1"
              max={maxRounds}
              value={roundsValue}
              readOnly={!!fixedPlan}
              aria-readonly={!!fixedPlan || undefined}
              tabIndex={fixedPlan ? -1 : undefined}
              title={fixedPlan ? gen.roundsFixed : undefined}
              onChange={(e) => {
                if (fixedPlan) return;
                setRoundsEdit({ text: e.target.value, at: live.length });
                setError(null);
                setShort(null);
              }}
              data-generate-rounds
              className={cx(
                inputDenseClass,
                "w-full tabular-nums",
                fixedPlan && "cursor-not-allowed bg-zinc-100 text-zinc-600",
              )}
            />
          </label>
          <div
            className={cx(
              "min-w-0 space-y-1",
              // Os botões do container numa linha só.
              fillWidth && "!flex-none",
            )}
          >
            <span className="block font-medium text-zinc-700">
              {gen.container}
            </span>
            <div
              className="flex min-h-8 flex-wrap items-center gap-1"
              role="group"
              aria-label={gen.container}
            >
              {containerTypes.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  aria-pressed={container === c.code}
                  onClick={() => setContainer(c.code)}
                  data-generate-container={c.code}
                  className={chip(container === c.code)}
                  title={`${fmt(c.capacityCbm, 2)} m³`}
                >
                  {c.code}
                </button>
              ))}
            </div>
          </div>
          <div className="min-w-0 space-y-1">
            <span className="block font-medium text-zinc-700" id={perRoundId}>
              {gen.perRound}
            </span>
            {/* Informativo: sai das peças de cada rodada, ninguém digita. */}
            <output
              aria-labelledby={perRoundId}
              title={gen.perRoundHint}
              data-generate-per-round
              className="flex min-h-8 w-full min-w-20 cursor-default items-center rounded-md border border-dashed border-zinc-300 bg-zinc-100 px-2.5 py-1 text-[13px] font-semibold tabular-nums text-zinc-700"
            >
              {perRoundText}
            </output>
          </div>
          <div className="min-w-0 space-y-1">
            <span className="block font-medium text-zinc-700" id={totalFieldId}>
              {gen.totalField}
            </span>
            {/* Informativo: a soma dos containers de todas as rodadas. */}
            <output
              aria-labelledby={totalFieldId}
              title={gen.totalFieldHint}
              data-generate-total-containers
              className="flex min-h-8 w-full min-w-20 cursor-default items-center rounded-md border border-dashed border-zinc-300 bg-zinc-100 px-2.5 py-1 text-[13px] font-semibold tabular-nums text-zinc-700"
            >
              {range ? fmt(range.needed.total) : "—"}
            </output>
          </div>
          <button
            type="button"
            onClick={() => generate(apply, roundsValue)}
            disabled={!item || !total}
            aria-describedby={item ? undefined : selectItemId}
            data-generate-submit
            hidden={single}
            className={cx(
              "min-h-8 justify-self-start whitespace-nowrap rounded-md bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800 disabled:opacity-50",
              fillWidth ? "flex-none" : "order-1 @[57rem]:order-none",
            )}
          >
            {gen.submit}
          </button>
          {/* A dica da quantidade fica logo abaixo dos campos: quando o
              botão não cabe na linha deles, ele vem depois dela. */}
          <p
            id={quantityHintId}
            className="col-span-full text-zinc-500"
            data-selection-quantity-hint
          >
            {scheduled ? scheduledHint : hint}
          </p>
          {moq ? (
            <p
              id={moqHintId}
              className={cx(
                "col-span-full",
                belowMoq ? "font-medium text-red-700" : "text-zinc-500",
              )}
              data-request-moq={moq.min}
              data-request-moq-hint={belowMoq ? "below" : "ok"}
            >
              {belowMoq ? moq.below : moq.hint}
            </p>
          ) : null}
        </div>
        {calculation(live, roundsValue)}
        {short ? shortNotice(apply, short) : null}
        {error ? (
          <p
            role="alert"
            className="font-medium text-red-700"
            data-generate-error
          >
            {error}
          </p>
        ) : null}
      </div>
    );
  };

  const stepClass =
    "block w-full rounded-md border px-1.5 py-1 text-left text-[11px] leading-tight";

  /** Um ajuste da rodada: o quanto muda e com quantos containers fica. */
  const stepButton = (
    kind: "up" | "down",
    step: RoundStep,
    set: (quantity: number) => void,
  ) => {
    const main = fill(kind === "up" ? gen.up : gen.down, {
      pieces: fmt(step.pieces),
    });
    const many = step.containers > 1;
    const to = fill(
      kind === "up"
        ? many
          ? gen.upToMany
          : gen.upTo
        : many
          ? gen.downToMany
          : gen.downTo,
      { n: fmt(step.containers), container },
    );
    return (
      <button
        type="button"
        onClick={() => set(step.target)}
        aria-label={`${main}: ${to}`}
        {...(kind === "up"
          ? { "data-round-up": step.target }
          : { "data-round-down": step.target })}
        className={cx(
          stepClass,
          "border-brand-200 bg-white hover:border-brand-400 hover:bg-brand-50",
        )}
      >
        <span className="block font-semibold text-brand-700">{main}</span>
        <span className="block text-zinc-500">{to}</span>
      </button>
    );
  };

  // Variações de cor do vencedor: as incluídas no card (padrão: todas; na
  // escolha gravada, as gravadas).
  const itemColors =
    (colorsPicked?.itemId === item?.id ? colorsPicked?.all : undefined) ??
    item?.colors ??
    [];
  const variants = itemColors.length > 1;
  const nameOf = (key: string) =>
    (colorsPicked?.itemId === item?.id ? colorsPicked?.names?.[key] : null) ??
    key;
  const included = !variants
    ? []
    : colorsPicked?.itemId === item!.id
      ? colorsPicked.colors
      : item!.id === chosenItemId && savedColors
        ? itemColors.filter((c) => savedColors.includes(c))
        : itemColors;

  /**
   * Composição por cor (dono, 14/11/2026): o total dividido entre as cores
   * incluídas, em caixas master inteiras, e por data com a programação. A
   * mesma conta do servidor (`splitByColor`); sem fechar caixas, diz o ajuste.
   */
  const colorPreview = (live: number[], dates: string[]) => {
    if (!item || !variants || !colorLabels) return null;
    const single = !live.length;
    const typedPieces = parseCount(pieces);
    const rounds = single
      ? [typedPieces > 0 ? typedPieces : (item.sheetQty ?? 0)]
      : live;
    const cl = colorLabels!;
    if (!included.length)
      return (
        <div data-color-preview="none">
          <SplitBroadcast detail={{ itemId: item.id, rows: null }} />
          <p
            className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800"
            data-colors-error="none"
          >
            {cl.none}
          </p>
        </div>
      );
    if (!(rounds.reduce((s, q) => s + q, 0) > 0)) return null;
    // Caixas digitadas por cor: valem enquanto somam as peças da tela.
    const per = item.masterCartonQty ?? 0;
    const typed =
      custom?.itemId === item.id && per > 0
        ? Object.fromEntries(
            included.map((c) => [c, custom.cartons[c] ?? 0] as const),
          )
        : null;
    const active =
      !!typed &&
      Object.values(typed).reduce((s, n) => s + n, 0) * per ===
        rounds.reduce((s, q) => s + q, 0);
    const out = splitByColor({
      rounds,
      colors: included,
      carton: item.masterCartonQty,
      cartons: active ? typed : null,
    });
    shownRef.current =
      out.ok && per > 0
        ? {
            itemId: item.id,
            cartons: Object.fromEntries(
              out.rows.map((r) => [r.color, Math.round(r.quantity / per)]),
            ),
          }
        : null;
    const where = (i: number) =>
      single ? "" : fill(cl.adjustWhere, { n: i + 1 });
    if (!out.ok)
      return (
        <div data-color-preview="error">
          <SplitBroadcast detail={{ itemId: item.id, rows: null }} />
          <p
            className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800"
            data-colors-error="cartons"
            role="alert"
          >
            {out.error === "colors_none"
              ? cl.none
              : out.error === "colors_total"
                ? cl.none
                : fill(cl.adjust, {
                    pieces: fmt(out.pieces),
                    where: where(out.round),
                    carton: fmt(out.carton),
                    down: fmt(out.down),
                    up: fmt(out.up),
                  })}
          </p>
        </div>
      );
    const carton = item.masterCartonQty;
    const boxes = (q: number) =>
      carton && carton > 0 && included.length > 1
        ? fmt(Math.round(q / carton))
        : "—";
    const grand = out.rows.reduce((s, r) => s + r.quantity, 0);
    const dateText = (iso: string) => {
      if (!iso) return "—";
      const [y, m, d] = iso.split("-").map(Number);
      return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(intl, {
        timeZone: "UTC",
      });
    };
    const cellClass = "px-2 py-1 text-right tabular-nums";
    // Cubagem e ocupação por cor e por data (dono, 08/12/2026): as caixas
    // master × o CBM da caixa, e a parte de um container que elas ocupam
    // (pelas caixas que cabem nele, a mesma conta da programação).
    const cbmPer = item.cbmPerCarton ?? null;
    const showLoad = !!(cl.cbm && carton && carton > 0 && cbmPer);
    const cartonsOf = (q: number) => Math.ceil(q / carton! - 1e-9);
    const cbmText = (q: number) => fmt(cartonsOf(q) * cbmPer!, 2);
    const occText = (q: number) =>
      perContainer
        ? `${pctText(Math.round((cartonsOf(q) * 100) / perContainer))}%`
        : "—";
    // Containers ocupados em número (dono, 10/12/2026): as caixas ÷ as que
    // cabem num container, com duas casas.
    const showCount = showLoad && !!cl.containers;
    const countText = (q: number) =>
      perContainer ? frac(cartonsOf(q) / perContainer) : "—";
    const span = showLoad ? (showCount ? 6 : 5) : 3;
    const loadCells = (q: number) =>
      showLoad ? (
        <>
          <td className={cx(cellClass, "text-zinc-500")} data-color-cbm>
            <CellText>{cbmText(q)}</CellText>
          </td>
          {showCount ? (
            <td
              className={cx(cellClass, "text-zinc-500")}
              data-color-containers
            >
              <CellText>{countText(q)}</CellText>
            </td>
          ) : null}
          <td className={cx(cellClass, "text-zinc-500")} data-color-occupancy>
            <CellText>{occText(q)}</CellText>
          </td>
        </>
      ) : null;
    return (
      <div
        className="space-y-1.5 rounded-lg border border-zinc-200 bg-white p-2.5"
        data-color-preview="ok"
      >
        <SplitBroadcast
          detail={{
            itemId: item.id,
            rows: out.rows.map((r) => ({
              color: r.color,
              quantity: r.quantity,
            })),
          }}
        />
        <p className="text-xs font-semibold text-zinc-800">{cl.title}</p>
        {active ? (
          <p
            className="flex flex-wrap items-center gap-x-2 text-[11px] text-zinc-600"
            data-color-custom
          >
            <input
              type="hidden"
              name={`colorCartons.${item.id}`}
              value={JSON.stringify(typed)}
            />
            <span>{cl.custom}</span>
            <button
              type="button"
              onClick={() => setCustom(null)}
              className="font-medium text-brand-700 underline underline-offset-2"
              data-color-reset
            >
              {cl.reset}
            </button>
          </p>
        ) : (
          <p className="text-[11px] text-zinc-500">{cl.hint}</p>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-72 text-xs">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-zinc-500">
                <th className="px-2 py-1 font-semibold">
                  <CellText max="">{cl.color}</CellText>
                </th>
                <th className="px-2 py-1 text-right font-semibold">
                  <CellText max="">{cl.pieces}</CellText>
                </th>
                <th className="px-2 py-1 text-right font-semibold">
                  <CellText max="">{cl.cartons}</CellText>
                </th>
                {showLoad ? (
                  <>
                    <th className="px-2 py-1 text-right font-semibold">
                      <CellText max="">{cl.cbm}</CellText>
                    </th>
                    {showCount ? (
                      <th className="px-2 py-1 text-right font-semibold">
                        <CellText max="">
                          {fill(cl.containers ?? "", { container })}
                        </CellText>
                      </th>
                    ) : null}
                    <th className="px-2 py-1 text-right font-semibold">
                      <CellText max="">
                        {fill(cl.occupancy ?? "", { container })}
                      </CellText>
                    </th>
                  </>
                ) : null}
              </tr>
            </thead>
            {rounds.map((q, i) => (
              <tbody
                key={i}
                className="border-t border-zinc-200"
                data-color-round={i + 1}
              >
                <tr>
                  <th
                    colSpan={span}
                    className="px-2 pt-1.5 text-left font-semibold text-zinc-700"
                  >
                    {single
                      ? cl.single
                      : fill(cl.round, { n: i + 1, date: dateText(dates[i]) })}
                  </th>
                </tr>
                {out.rows.map((r) => (
                  <tr key={r.color} data-color-line={nameOf(r.color)}>
                    <td className="px-2 py-1 text-zinc-700">
                      <CellText>{nameOf(r.color)}</CellText>
                    </td>
                    <td className={cellClass} data-color-pieces>
                      <CellText>{fmt(r.rounds[i])}</CellText>
                    </td>
                    <td className={cx(cellClass, "text-zinc-500")}>
                      <CellText>{boxes(r.rounds[i])}</CellText>
                    </td>
                    {loadCells(r.rounds[i])}
                  </tr>
                ))}
                <tr className="font-semibold text-zinc-800">
                  <td className="px-2 py-1">
                    <CellText>{cl.subtotal}</CellText>
                  </td>
                  <td className={cellClass} data-color-subtotal>
                    <CellText>{fmt(q)}</CellText>
                  </td>
                  <td className={cx(cellClass, "text-zinc-500")}>
                    <CellText>{boxes(q)}</CellText>
                  </td>
                  {loadCells(q)}
                </tr>
              </tbody>
            ))}
            <tbody className="border-t-2 border-zinc-300">
              {single
                ? null
                : out.rows.map((r) => (
                    <tr key={r.color} data-color-total={nameOf(r.color)}>
                      <td className="px-2 py-1 text-zinc-700">
                        <CellText>{nameOf(r.color)}</CellText>
                      </td>
                      <td className={cellClass}>
                        <CellText>{fmt(r.quantity)}</CellText>
                      </td>
                      <td className={cx(cellClass, "text-zinc-500")}>
                        <CellText>{boxes(r.quantity)}</CellText>
                      </td>
                      {loadCells(r.quantity)}
                    </tr>
                  ))}
              <tr className="font-semibold text-zinc-900">
                <td className="px-2 py-1">
                  <CellText>{cl.total}</CellText>
                </td>
                <td className={cellClass} data-color-grand>
                  <CellText>{fmt(grand)}</CellText>
                </td>
                <td className={cx(cellClass, "text-zinc-500")}>
                  <CellText>{boxes(grand)}</CellText>
                </td>
                {loadCells(grand)}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const roundInfo = (pieces: number, set: (quantity: number) => void) => {
    const load = loadOf(pieces);
    if (!load) return null;
    const many = (load.needed ?? 1) > 1;
    return (
      <div
        className="space-y-1"
        data-round-fill={
          load.containers === null ? "none" : load.full ? "full" : "partial"
        }
      >
        <p className="text-[11px] text-zinc-500" data-schedule-load>
          {fill(gen.load, {
            cartons: fmt(load.cartons),
            cbm: fmt(load.cbm, 2),
            containers: load.containers === null ? "—" : frac(load.containers),
            container,
          })}
        </p>
        {load.containers !== null &&
        load.needed !== null &&
        load.lastPct !== null ? (
          <>
            <p
              className={cx(
                "text-[11px] font-semibold",
                load.full ? "text-emerald-700" : "text-amber-800",
              )}
              data-round-status
            >
              {fill(
                load.full
                  ? load.lastPct === 100
                    ? many
                      ? gen.cardFullMany
                      : gen.cardFull
                    : many
                      ? gen.cardFullMarginMany
                      : gen.cardFullMargin
                  : many
                    ? gen.cardPartialMany
                    : gen.cardPartial,
                { n: fmt(load.needed), pct: pctText(load.lastPct), container },
              )}
            </p>
            {load.up ? stepButton("up", load.up, set) : null}
            {load.down ? (
              stepButton("down", load.down, set)
            ) : (
              // Os dois botões ficam sempre no cartão: sem container cheio
              // abaixo, o de diminuir aparece desligado, com o motivo.
              <button
                type="button"
                disabled
                data-round-down-off
                className={cx(
                  stepClass,
                  "cursor-not-allowed border-zinc-200 bg-zinc-50",
                )}
              >
                <span className="block font-semibold text-zinc-400">
                  {gen.downOff}
                </span>
                <span className="block text-zinc-400">
                  {load.full ? gen.downOffMin : gen.downOffWhy}
                </span>
              </button>
            )}
          </>
        ) : null}
      </div>
    );
  };

  return (
    <div
      ref={ref}
      className={cx("space-y-3", className)}
      data-selection-quantity-block
    >
      {/* De qual produto é a programação: o servidor recusa a programação
          gerada para outro produto (Nova solicitação). */}
      {scheduled && chosen && !radioMode ? (
        <input type="hidden" name={`${prefix}schedule.for`} value={chosen} />
      ) : null}
      {/* O container escolhido, para o servidor refazer a conta da ocupação
          mínima (dono, 07/12/2026), também no pedido único. */}
      {!radioMode ? (
        <input type="hidden" name={`${prefix}container`} value={container} />
      ) : null}
      {regenerate && gen.regenerate && !scheduled ? (
        <p
          className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800"
          role="status"
          data-schedule-regenerate
        >
          {gen.regenerate}
        </p>
      ) : null}
      <div>
        <RequestScheduleFields
          key={seed.key}
          prefix={prefix}
          total={pieces}
          unit={unit}
          onTotalChange={(t) => {
            // As rodadas mudaram: a quantidade é a soma e os campos do
            // gerador voltam a acompanhar a tela (o digitado neles caduca).
            setQty(t);
            setAmountEdit(null);
            setRoundsEdit(null);
            setShort(null);
          }}
          labels={labels}
          max={maxRounds}
          initial={seed.initial}
          onToggle={(on) => {
            setScheduled(on);
            setShort(null);
            if (on) {
              setRegenerate(false);
              return;
            }
            // "Sem programação" com o item da escolha gravada: a gravada
            // não volta mais ao remarcar o item.
            if (chosen !== null && chosen === savedItem) setSavedKept(false);
          }}
          blocked={!item}
          generator={generator}
          roundInfo={roundInfo}
          split={divide}
          carton={perCarton}
          onShort={(amount, count) => {
            // "+ Programação de compra" ou "+ Programação" sem uma caixa por
            // data: o aviso, com as saídas (dono, 14/11/2026).
            if (!perCarton) return;
            const missing = roundsShortage(
              Math.ceil(amount / perCarton - 1e-9),
              count,
            );
            if (missing)
              setShort({
                ...missing,
                kind: liveRef.current.length ? "add" : "generate",
              });
          }}
          after={(live, dates) => {
            // As datas da programação na tela, para a Composição.
            datesRef.current = dates;
            return colorPreview(live, dates);
          }}
          fixed={fixedPlan}
          aside={scheduleAside}
        />
      </div>
    </div>
  );
}
