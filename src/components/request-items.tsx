"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ProductBrowserHost } from "./product-browser";
import { cx, inputClass } from "@/components/ui";
import {
  DEFAULT_SCHEDULE_INTERVAL,
  MAX_SCHEDULE_ROUNDS,
  SCHEDULE_INTERVALS,
  minFirstDate,
  outOfOrderDates,
  planDates,
  type RequestSchedule,
} from "@/lib/workflow/request-schedule";
import type { FixedSchedulePlan } from "@/components/request-schedule";
import type {
  RequestCompanyAllocation,
  RequestInnerRequirement,
} from "@/lib/db/schema";
import {
  RequestInnerField,
  type RequestInnerLabels,
} from "@/components/request-inner-field";
import {
  PriceForecast,
  type PriceForecastLabels,
} from "@/components/price-forecast";
import { isPieceUnit } from "@/lib/moq";
import {
  RequestProductFields,
  type ProductFill,
} from "@/components/request-product-fields";
import type { ScheduleLabels } from "@/components/request-schedule";
import {
  RoundSharesControl,
  RowGroupAllocation,
  matrixFromAllocations,
} from "@/components/economic-group-ui";
import type { EconomicGroupLabels } from "@/components/economic-group-labels";
import { useRequestCustomer } from "@/components/request-customer-context";
import {
  SelectionQuantity,
  type GenerateLabels,
} from "@/components/selection-quantity";
import { CellText } from "@/components/cell-text";

/** Uma linha de produto já preenchida (rascunho). */
export interface InitialRequestRow {
  productId: string;
  variantId: string;
  notInCatalog: boolean;
  quantity: string;
  texts: { productName: string; description: string; specification: string };
  schedule: RequestSchedule | null;
  /** Peças de cada empresa do grupo econômico (rascunho reaberto). */
  companyAllocations?: RequestCompanyAllocation[] | null;
  /** Caixa inner exigida pelo cliente (rascunho reaberto; dono, 21/11/2026). */
  innerRequirement?: RequestInnerRequirement | null;
}

type ProductFieldsProps = Omit<
  React.ComponentProps<typeof RequestProductFields>,
  | "prefix"
  | "presetProductId"
  | "presetVariantId"
  | "defaultNotInCatalog"
  | "suggestions"
  | "onCatalogModeChange"
>;

/**
 * Produtos da nova solicitação: uma linha por produto, com "+ Adicionar outro
 * produto". Cada linha vira uma solicitação própria (mesmo lote). Os campos de
 * cada linha levam o prefixo `p<n>.`; o que veio da busca por foto/link e da
 * programação de compra só preenche a primeira linha.
 */
export function RequestItems({
  presetProductId,
  presetVariantId = "",
  presetQuantity,
  defaultNotInCatalog,
  suggestions,
  labels,
  containerTypes,
  launchDate,
  initialPlan = null,
  initialRows = [],
  ...fields
}: ProductFieldsProps & {
  /**
   * Linhas já preenchidas (rascunho; docs/ORDER_TERMS.md seção 9): produto,
   * variação, textos (fora do catálogo), quantidade e programação de cada
   * uma. Vazio = a primeira linha pelo `preset*`, como sempre.
   */
  initialRows?: InitialRequestRow[];
  /** Containers das Configurações (o card de gerar a programação). */
  containerTypes: Array<{ code: string; capacityCbm: number }>;
  /**
   * Data de lançamento da solicitação (AAAA-MM-DD, a gravada; na nova,
   * hoje): a 1ª programação vale a partir dela + 120 dias (dono, 15/11/2026).
   */
  launchDate: string;
  /**
   * Programação já gravada do pedido (acrescentar produto a uma solicitação
   * lançada): as mesmas datas, com as fixadas à mão, voltam iguais.
   */
  initialPlan?: RequestSchedule | null;
  presetProductId: string;
  /** Variação pré-escolhida (?variantId=) da primeira linha. */
  presetVariantId?: string;
  presetQuantity: string;
  defaultNotInCatalog: boolean;
  suggestions: React.ComponentProps<typeof RequestProductFields>["suggestions"];
  labels: ProductFieldsProps["labels"] & {
    products: string;
    productN: string;
    add: string;
    remove: string;
    /**
     * Tabela "Produtos no pedido" (dono, 16/11/2026): o produto anterior se
     * recolhe numa linha ao clicar "+ Adicionar outro produto".
     */
    inOrder: RequestItemsTableLabels;
    hint: string;
    quantity: string;
    unit: string;
    /** "Pedido mínimo: {n} {unit}". */
    moq: string;
    /** Quantidade digitada abaixo do mínimo ({n}, {unit}). */
    belowMoq: string;
    /** Os mesmos, com o mínimo em caixas ({cartons}) quando as peças vêm das caixas. */
    moqCartons?: string;
    belowMoqCartons?: string;
    /** Idioma dos números (ex.: "pt-BR"). */
    intl: string;
    schedule: ScheduleLabels;
    /** Card "Gerar programação pela quantidade" (o mesmo da Seleção de itens). */
    generate: GenerateLabels;
    /** O mesmo aviso de "sem peças por caixa" para o produto fora do catálogo. */
    generateOutside: string;
    /** "Quantidade (peças)" do card e as dicas dele. */
    pieces: string;
    piecesHint: string;
    piecesScheduledHint: string;
    /** Bloco "Programação de compra do pedido" (dono, 15/11/2026). */
    plan: OrderPlanLabels;
    /**
     * Previsão de preço ao cliente final por produto (Wellmix; dono,
     * 15/11/2026). Sem ela (login do cliente), o bloco não aparece.
     */
    forecast?: PriceForecastLabels;
    /** Pedido para um grupo econômico (docs/ECONOMIC_GROUPS.md). */
    group?: EconomicGroupLabels;
    /** Caixa inner exigida pelo cliente (dono, 21/11/2026). */
    inner?: RequestInnerLabels;
  };
}) {
  const draftRows = initialRows.length ? initialRows : null;
  const [rows, setRows] = useState<number[]>(() =>
    draftRows ? draftRows.map((_, i) => i) : [0],
  );
  // Linhas recolhidas na tabela "Produtos no pedido" (dono, 16/11/2026): o
  // produto anterior se recolhe ao clicar "+ Adicionar outro produto" e se
  // abre de novo pela tabela. Recolhida, a ficha continua no formulário
  // (escondida), com tudo o que foi preenchido. Rascunho: só a última fica
  // aberta.
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>(() =>
    draftRows && draftRows.length > 1
      ? Object.fromEntries(draftRows.slice(0, -1).map((_, i) => [i, true]))
      : {},
  );
  // Aviso do produto que já estava no pedido (some na próxima escolha).
  const [duplicateNotice, setDuplicateNotice] = useState<number | null>(null);
  // O que a tabela mostra de cada linha, lido do formulário: o nome digitado
  // (fora do catálogo) e se falta dado (campo inválido, sem produto ou sem
  // quantidade).
  const listRef = useRef<HTMLDivElement>(null);
  const [rowInfo, setRowInfo] = useState<
    Record<number, { name: string; incomplete: boolean }>
  >({});
  // Programação do pedido (dono, 15/11/2026): quantas programações e as
  // datas são do pedido; cada produto só reparte a quantidade dele nelas.
  // A 1ª data vale a partir do lançamento + 120 dias; começa nela.
  const minDate = minFirstDate(launchDate);
  const initial = initialPlan?.items.length ? initialPlan : null;
  const knownInterval = (SCHEDULE_INTERVALS as readonly number[]).includes(
    initial?.intervalDays ?? -1,
  );
  const [planCount, setPlanCount] = useState(() =>
    String(initial?.items.length ?? 1),
  );
  const [planInterval, setPlanInterval] = useState<number>(() =>
    initial
      ? knownInterval
        ? initial.intervalDays
        : 0
      : DEFAULT_SCHEDULE_INTERVAL,
  );
  const [planCustom, setPlanCustom] = useState(() =>
    initial && !knownInterval ? String(initial.intervalDays) : "",
  );
  const [planFirst, setPlanFirst] = useState(
    () => initial?.firstDate ?? minDate,
  );
  // Datas fixadas à mão, por programação (nulo = a automática). Trocar o
  // intervalo ou a 1ª data recalcula só as automáticas.
  const [pins, setPins] = useState<Array<string | null>>(
    () => initial?.items.map((i) => (i.manual ? i.expectedAt : null)) ?? [],
  );
  const countNumber = Math.floor(Number(planCount));
  const count =
    Number.isFinite(countNumber) && countNumber >= 1
      ? Math.min(countNumber, MAX_SCHEDULE_ROUNDS)
      : 1;
  const intervalDays =
    planInterval > 0 ? planInterval : Math.max(0, Number(planCustom) || 0);
  // Composição de containers (docs/ORDER_TERMS.md seção 8): as datas das
  // programações e a carga de cada linha vão para o bloco ao lado.
  const shared = useRequestCustomer();
  // Percentual de cada entrega (dono, 19/11/2026): o gerador de cada
  // produto reparte as caixas nessa proporção (só nas telas TS e Venda).
  const roundWeights =
    labels.group && shared?.roundPercents?.length === count
      ? shared.roundPercents
      : null;
  const plan = useMemo<FixedSchedulePlan>(() => {
    const dates = planDates(count, planFirst, intervalDays, pins);
    return {
      count,
      firstDate: planFirst,
      intervalDays,
      dates,
      manual: dates.map((_, i) => !!pins[i]),
      weights: roundWeights,
    };
  }, [count, planFirst, intervalDays, pins, roundWeights]);
  const setPlanDates = shared?.setPlanDates;
  const setLoad = shared?.setLoad;
  useEffect(() => {
    setPlanDates?.(plan.dates ?? []);
  }, [plan.dates, setPlanDates]);
  const [next, setNext] = useState(() => draftRows?.length ?? 1);
  // Produto (e variação) escolhidos por linha, com a ficha: o pedido mínimo
  // deles vale para a quantidade; com variação escolhida, o mínimo é o dela.
  type Chosen = { id: string; variantId: string; fill: ProductFill | null };
  const [product, setProduct] = useState<Record<number, Chosen>>(() =>
    draftRows
      ? Object.fromEntries(
          draftRows.map((r, i) => [
            i,
            {
              id: r.productId,
              variantId: r.variantId,
              fill: fields.products.find((x) => x.id === r.productId) ?? null,
            },
          ]),
        )
      : {
          0: {
            id: presetProductId,
            variantId: presetVariantId,
            fill: fields.products.find((x) => x.id === presetProductId) ?? null,
          },
        },
  );
  const moqOf = (chosen: Chosen | undefined) => {
    if (!chosen?.id) return null;
    const p = chosen.fill;
    if (!p) return null;
    const v = chosen.variantId
      ? p.variants.find((x) => x.id === chosen.variantId)
      : null;
    return (v ? v.moq : p.moq) || null;
  };
  /** Peças por caixa master do produto (ou da variação) da linha. */
  const perCartonOf = (chosen: Chosen | undefined, rowUnit = "un") => {
    if (!chosen?.id || !isPieceUnit(rowUnit)) return null;
    const p = chosen.fill;
    const v = chosen.variantId
      ? p?.variants.find((x) => x.id === chosen.variantId)
      : null;
    const per = (v ? v.masterCartonQty : p?.masterCartonQty) ?? null;
    return per && per > 0 ? per : null;
  };
  /**
   * O pedido mínimo em caixas inteiras quando as peças vêm das caixas (dono,
   * 14/11/2026): 2.000 peças de 48 por caixa = 42 caixas = 2.016 peças.
   */
  const minQty = (moq: number, per: number | null) =>
    per ? Math.ceil(moq / per - 1e-9) * per : moq;
  // Quantidade e unidade por linha (a programação de entregas soma na quantidade).
  // Produto com pedido mínimo já começa nele (nunca abaixo).
  const [qty, setQty] = useState<Record<number, string>>(() => {
    if (draftRows)
      return Object.fromEntries(draftRows.map((r, i) => [i, r.quantity]));
    const chosen: Chosen = {
      id: presetProductId,
      variantId: presetVariantId,
      fill: fields.products.find((x) => x.id === presetProductId) ?? null,
    };
    const moq = moqOf(chosen);
    const preset = Number(presetQuantity.replace(",", ".")) || 0;
    return {
      0:
        moq && preset < moq
          ? String(minQty(moq, perCartonOf(chosen)))
          : presetQuantity,
    };
  });
  // Unidade por linha: o campo saiu da tela (dono, 14/11/2026) e a
  // solicitação vai em peças ("un"), como o bloco "Programação de compra".
  const [unit] = useState<Record<number, string>>({ 0: "un" });
  // Linhas "fora do catálogo": sem produto do cadastro, a programação é feita
  // sem caixa master (dividida em partes iguais), como antes.
  const [outside, setOutside] = useState<Record<number, boolean>>(() =>
    draftRows
      ? Object.fromEntries(draftRows.map((r, i) => [i, r.notInCatalog]))
      : { 0: defaultNotInCatalog },
  );

  /**
   * O item do card de programação: o produto (e a variação) escolhido no
   * campo acima, com a caixa master dele. Fora do catálogo, um item sem
   * caixa; sem produto escolhido, nenhum (o card pede o produto).
   */
  const cartonOf = (index: number) => {
    const chosen = product[index];
    const pieceUnit = isPieceUnit(unit[index] ?? "un");
    if (outside[index] && !chosen?.id)
      return {
        id: "outside",
        masterCartonQty: null,
        cbmPerCarton: null,
        sheetQty: null,
      };
    if (!chosen?.id) return null;
    const p = chosen.fill;
    const v = chosen.variantId
      ? p?.variants.find((x) => x.id === chosen.variantId)
      : null;
    return {
      id: `${chosen.id}:${chosen.variantId}`,
      // Caixa master só vale com a quantidade em peças.
      masterCartonQty: pieceUnit
        ? ((v ? v.masterCartonQty : p?.masterCartonQty) ?? null)
        : null,
      cbmPerCarton: pieceUnit
        ? ((v ? v.cbmPerCarton : p?.cbmPerCarton) ?? null)
        : null,
      sheetQty: null,
      // "Resultado da programação" (dono, 15/11/2026): caixa inner e peso
      // líquido do cadastro, que é por peça (kg); o bruto (16/11/2026) da
      // mesma fonte.
      innerQty: (v ? v.innerBoxQty : p?.innerBoxQty) ?? null,
      netWeight: {
        value: (v ? v.netWeightKg : p?.netWeightKg) ?? null,
        unit: "kg",
        basis: "piece" as const,
      },
      grossWeight: {
        value: (v ? v.grossWeightKg : p?.grossWeightKg) ?? null,
        unit: "kg",
        basis: "piece" as const,
      },
    };
  };

  /** Produto ou variação da linha mudou: quantidade vazia ou abaixo do mínimo sobe para ele. */
  function onProductChange(
    index: number,
    id: string,
    variantId: string,
    fill: ProductFill | null,
  ) {
    // O mesmo produto não entra em duas linhas (dono, 19/11/2026): escolhido
    // de novo, a linha nova sai e a que já tem o produto abre para editar.
    const twin = id
      ? rows.find((i) => i !== index && !outside[i] && product[i]?.id === id)
      : undefined;
    if (twin !== undefined) {
      setLoad?.(`row-${index}`, null);
      setRows((r) => r.filter((i) => i !== index));
      setCollapsed(() => {
        const out: Record<number, boolean> = {};
        for (const i of rows) if (i !== twin) out[i] = true;
        return out;
      });
      scrollToRow.current = twin;
      setDuplicateNotice(twin);
      return;
    }
    setDuplicateNotice(null);
    setProduct((p) => ({ ...p, [index]: { id, variantId, fill } }));
    const moq = moqOf({ id, variantId, fill });
    if (!moq) return;
    const per = perCartonOf({ id, variantId, fill }, unit[index]);
    setQty((q) => {
      const current = Number((q[index] ?? "").replace(",", ".")) || 0;
      return current < moq && isPieceUnit(unit[index])
        ? { ...q, [index]: String(minQty(moq, per)) }
        : q;
    });
  }
  /** Saiu do campo abaixo do mínimo: volta ao mínimo (a regra da vitrine). */
  function floorToMoq(index: number) {
    const moq = moqOf(product[index]);
    if (!moq || !isPieceUnit(unit[index])) return;
    const per = perCartonOf(product[index], unit[index]);
    setQty((q) => {
      const current = Number((q[index] ?? "").replace(",", ".")) || 0;
      return current < moq ? { ...q, [index]: String(minQty(moq, per)) } : q;
    });
  }
  const fill = (text: string, n: number, u: string, cartons?: number) =>
    text
      .replace("{n}", n.toLocaleString(labels.intl))
      .replace("{unit}", u)
      .replace("{cartons}", (cartons ?? 0).toLocaleString(labels.intl));

  function add() {
    setCollapsed((c) => {
      const out = { ...c };
      for (const i of rows) out[i] = true;
      return out;
    });
    setRows((r) => [...r, next]);
    setNext((n) => n + 1);
    scrollToRow.current = next;
  }
  // "+ Adicionar outro produto" (dono, 17/11/2026): a tela rola até o
  // produto novo, para o preenchimento ficar à vista.
  const scrollToRow = useRef<number | null>(null);
  useEffect(() => {
    const index = scrollToRow.current;
    if (index === null) return;
    const box = document.querySelector<HTMLElement>(
      `[data-request-item="${index}"]`,
    );
    if (!box) return;
    scrollToRow.current = null;
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // Histórico de compras → pedido (dono, 15/11/2026; docs/ORDER_TERMS.md
  // seção 10): o produto clicado no histórico entra como mais uma linha (a
  // primeira, se ainda está vazia), com a ficha dele; a tela rola até ela.
  const [historyRows, setHistoryRows] = useState<
    Record<number, { productId: string; fill: ProductFill }>
  >({});
  // O estado atual das linhas, para as fichas que chegam depois.
  const latest = useRef({ product, outside, historyRows, rows });
  useEffect(() => {
    latest.current = { product, outside, historyRows, rows };
  });
  const addRequest = shared?.addRequest ?? null;
  const handledAdd = useRef(0);
  // Índices reservados na hora do pedido (cliques seguidos no seletor não
  // pegam o mesmo índice enquanto as fichas chegam).
  const reserved = useRef(0);
  useEffect(() => {
    if (!addRequest || addRequest.seq === handledAdd.current) return;
    handledAdd.current = addRequest.seq;
    const { productIds, quantity, scroll } = addRequest;
    const start = Math.max(next, reserved.current);
    reserved.current = start + productIds.length;
    setNext((n) => Math.max(n, start + productIds.length));
    void (async () => {
      // As fichas de todos (em paralelo); a que não vier fica de fora.
      const fills = await Promise.all(
        productIds.map(async (productId) => {
          try {
            const res = await fetch(
              `/api/products/fill?id=${encodeURIComponent(productId)}`,
            );
            if (!res.ok) return null;
            const fill = ((await res.json()) as { fill: ProductFill }).fill;
            return fill ? { productId, fill } : null;
          } catch {
            return null;
          }
        }),
      );
      const ready = fills.filter(
        (f): f is { productId: string; fill: ProductFill } => !!f,
      );
      if (!ready.length) return;
      const indexes = ready.map((_, i) => start + i);
      setHistoryRows((h) => {
        const out = { ...h };
        ready.forEach((f, i) => (out[start + i] = f));
        return out;
      });
      setProduct((p) => {
        const out = { ...p };
        ready.forEach(
          (f, i) =>
            (out[start + i] = { id: f.productId, variantId: "", fill: f.fill }),
        );
        return out;
      });
      setOutside((o) => {
        const out = { ...o };
        indexes.forEach((i) => (out[i] = false));
        return out;
      });
      // Quantidade padrão do seletor em caixas master (dono, 16/11/2026):
      // caixas × peças por caixa, nunca abaixo do pedido mínimo em caixas
      // inteiras; sem ela, o mínimo como sempre. Produto sem peças por caixa
      // não converte: fica o mínimo e a ficha aberta para completar.
      const applied = new Set<number>();
      const values: Record<number, string> = {};
      ready.forEach((f, i) => {
        const per = f.fill.masterCartonQty ?? null;
        const moq = f.fill.moq;
        const floor = moq ? minQty(moq, per) : 0;
        const cartons = quantity && quantity > 0 ? Math.floor(quantity) : 0;
        const wanted = cartons && per && per > 0 ? cartons * per : 0;
        if (wanted) applied.add(start + i);
        const value = Math.max(floor, wanted);
        if (value) values[start + i] = String(value);
      });
      setQty((q) => ({ ...q, ...values }));
      // Com a quantidade padrão, os produtos entram recolhidos na tabela
      // "Produtos no pedido" (dono, 16/11/2026); sem ela, abertos.
      // Uma linha aberta por vez (dono, 19/11/2026): as de antes recolhem
      // e, das que entram sem a quantidade, só a última fica aberta.
      setCollapsed((c) => {
        const out = { ...c };
        for (const i of Object.keys(out)) out[Number(i)] = true;
        for (const i of latest.current.rows) out[i] = true;
        const open = indexes.filter((i) => !applied.has(i)).at(-1);
        indexes.forEach((i) => (out[i] = i !== open));
        return out;
      });
      // A primeira linha ainda vazia sai: os produtos entram no lugar dela.
      // O que está nas linhas é lido agora (não do momento do pedido): com a
      // ficha demorando, dois produtos seguidos não se apagam.
      setRows((r) => {
        const now = latest.current;
        const empty = r.filter(
          (i) => !now.product[i]?.id && !now.outside[i] && !now.historyRows[i],
        );
        return [...r.filter((i) => !empty.includes(i)), ...indexes];
      });
      if (scroll)
        requestAnimationFrame(() =>
          document
            .querySelector(`[data-request-item="${start}"]`)
            ?.scrollIntoView({ behavior: "smooth", block: "start" }),
        );
    })();
  }, [addRequest, next, product, outside, historyRows]);

  // Trocou o país ou a família e confirmou no aviso (dono, 15/11/2026): os
  // produtos saem e fica uma linha vazia.
  const clearSeq = shared?.clearSeq ?? 0;
  const handledClear = useRef(clearSeq);
  useEffect(() => {
    if (clearSeq === handledClear.current) return;
    handledClear.current = clearSeq;
    for (const i of rows) setLoad?.(`row-${i}`, null);
    const fresh = next;
    setRows([fresh]);
    setProduct({});
    setQty({});
    setOutside({});
    setHistoryRows({});
    setCollapsed({});
    setNext(fresh + 1);
  }, [clearSeq, rows, next, setLoad]);

  // Os produtos que já estão nas linhas: o histórico marca com o check.
  const setChosenProductIds = shared?.setChosenProductIds;
  const chosenIds = rows
    .filter((i) => !outside[i])
    .map((i) => product[i]?.id)
    .filter((id): id is string => !!id);
  const chosenKey = [...new Set(chosenIds)].sort().join("|");
  useEffect(() => {
    setChosenProductIds?.(chosenKey ? chosenKey.split("|") : []);
  }, [chosenKey, setChosenProductIds]);
  function remove(index: number) {
    setLoad?.(`row-${index}`, null);
    setRows((r) => (r.length > 1 ? r.filter((i) => i !== index) : r));
  }

  /** Lê do formulário o nome e a incompletude de cada linha. */
  function recheck() {
    const root = listRef.current;
    if (!root) return;
    const out: Record<number, { name: string; incomplete: boolean }> = {};
    for (const i of rows) {
      const box = root.querySelector<HTMLElement>(`[data-request-item="${i}"]`);
      if (!box) continue;
      const name =
        box.querySelector<HTMLInputElement | HTMLTextAreaElement>(
          `[name="p${i}.productName"]`,
        )?.value ?? "";
      const quantity = Number((qty[i] ?? "").replace(",", ".")) || 0;
      const incomplete =
        (!outside[i] && !product[i]?.id) ||
        quantity <= 0 ||
        !!box.querySelector(":invalid");
      out[i] = { name: name.trim(), incomplete };
    }
    setRowInfo((prev) => {
      const same =
        Object.keys(prev).length === Object.keys(out).length &&
        Object.entries(out).every(
          ([k, v]) =>
            prev[Number(k)]?.name === v.name &&
            prev[Number(k)]?.incomplete === v.incomplete,
        );
      return same ? prev : out;
    });
  }
  // A cada mudança da tela (produto, quantidade, linhas).
  useEffect(() => {
    recheck();
  });
  // Uma linha aberta por vez (dono, 19/11/2026): abrir uma recolhe as
  // outras; a aba Análise do histórico mostra o produto dela.
  // Recolher a aberta volta a abrir a que estava aberta antes dela.
  const previousOpen = useRef<number | null>(null);
  const expand = (index: number, open: boolean) => {
    if (open) {
      const before = rows.find((i) => i !== index && !collapsed[i]);
      if (before !== undefined) previousOpen.current = before;
    }
    const back =
      !open &&
      previousOpen.current !== null &&
      previousOpen.current !== index &&
      rows.includes(previousOpen.current)
        ? previousOpen.current
        : null;
    if (!open) previousOpen.current = null;
    setCollapsed((c) => {
      if (!open)
        return back === null
          ? { ...c, [index]: true }
          : { ...c, [index]: true, [back]: false };
      const out: Record<number, boolean> = { ...c, [index]: false };
      for (const i of rows) if (i !== index) out[i] = true;
      return out;
    });
  };
  const setFocusProduct = shared?.setFocusProduct;
  const openRow = rows.find((i) => !collapsed[i]);
  const focus =
    openRow !== undefined && !outside[openRow] && product[openRow]?.id
      ? {
          productId: product[openRow]!.id,
          name:
            product[openRow]!.fill?.productName ||
            product[openRow]!.fill?.label ||
            "",
        }
      : null;
  const focusKey = focus ? JSON.stringify({ ...focus, rowIndex: openRow }) : "";
  useEffect(() => {
    if (!setFocusProduct) return;
    setFocusProduct(
      focusKey
        ? (JSON.parse(focusKey) as {
            productId: string;
            name: string;
            rowIndex: number;
          })
        : null,
    );
  }, [focusKey, setFocusProduct]);
  const nameOf = (index: number, fallback: string) =>
    (!outside[index] &&
      (product[index]?.fill?.label || product[index]?.fill?.productName)) ||
    rowInfo[index]?.name ||
    fallback;
  const collapsedRows = rows.filter((i) => collapsed[i]);

  return (
    <div className="space-y-3">
      {labels.browser ? <ProductBrowserHost labels={labels.browser} /> : null}
      {/* Cliente → Programação → Produtos (dono, 15/11/2026): as datas do
          pedido vêm antes dos produtos, que repartem a quantidade nelas. */}
      <OrderPlan
        labels={labels.plan}
        intl={labels.intl}
        countText={planCount}
        onCount={(v) => {
          setPlanCount(v);
          // Menos programações: as fixadas das que saíram não voltam.
          const n = Math.floor(Number(v));
          if (Number.isFinite(n) && n >= 1)
            setPins((p) => (p.length > n ? p.slice(0, n) : p));
        }}
        count={count}
        interval={planInterval}
        onInterval={setPlanInterval}
        custom={planCustom}
        onCustom={setPlanCustom}
        firstDate={planFirst}
        onFirstDate={setPlanFirst}
        dates={plan.dates ?? []}
        manual={plan.manual ?? []}
        onPin={(i, date) =>
          setPins((p) => {
            const next = [...p];
            while (next.length <= i) next.push(null);
            next[i] = date;
            return next;
          })
        }
        minDate={minDate}
        launchDate={launchDate}
        aside={
          labels.group ? (
            <RoundSharesControl
              labels={labels.group}
              count={count}
              dates={plan.dates ?? []}
              intl={labels.intl}
            />
          ) : null
        }
      />
      <div data-request-products-title>
        <p className="text-sm font-semibold text-zinc-900">{labels.products}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
          {labels.hint}
        </p>
      </div>
      <div
        ref={listRef}
        className="flex flex-col gap-3"
        // Ao sair de um campo (não a cada tecla: atualizar o estado na
        // tecla apagava o que se digitava nos campos controlados).
        onBlurCapture={recheck}
        // Envio com dado faltando numa linha recolhida: ela se abre para o
        // navegador mostrar o campo.
        onInvalidCapture={(e) => {
          const box = (e.target as HTMLElement).closest<HTMLElement>(
            "[data-request-item]",
          );
          const index = Number(box?.dataset.requestItem);
          if (box && Number.isFinite(index) && collapsed[index])
            expand(index, true);
        }}
      >
        {rows.map((index, position) => {
          const prefix = `p${index}.`;
          const first = index === 0;
          const productLabel = labels.productN.replace(
            "{n}",
            String(position + 1),
          );
          const moq = moqOf(product[index]);
          const rowUnit = unit[index] ?? "un";
          const moqApplies = !!moq && isPieceUnit(rowUnit);
          return (
            <fieldset
              key={index}
              data-request-item={index}
              data-request-item-collapsed={collapsed[index] ? "" : undefined}
              hidden={!!collapsed[index]}
              className="min-w-0 max-w-full scroll-mt-24 rounded-xl border border-zinc-200 bg-zinc-50/40 p-3"
            >
              <legend className="flex w-full items-center justify-between gap-2 px-1">
                <span className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-semibold text-zinc-800">
                  {productLabel}
                  {rowInfo[index]?.incomplete ? (
                    <IncompleteBadge labels={labels.inOrder} />
                  ) : null}
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  {rows.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => expand(index, false)}
                      aria-label={`${labels.inOrder.collapse}: ${productLabel}`}
                      data-request-item-collapse={index}
                      className="rounded-md px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100"
                    >
                      {labels.inOrder.collapse}
                    </button>
                  ) : null}
                  {rows.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      aria-label={`${labels.remove}: ${productLabel}`}
                      className="rounded-md px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      {labels.remove}
                    </button>
                  ) : null}
                </span>
              </legend>
              {duplicateNotice === index && labels.inOrder.duplicate ? (
                <p
                  role="status"
                  className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 ring-1 ring-amber-200"
                  data-request-item-duplicate
                >
                  {labels.inOrder.duplicate}
                </p>
              ) : null}
              {/* Grade de 4 colunas (2 no celular): textos em meia linha ou linha
                cheia; o bloco "Programação de compra" na linha toda. */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <RequestProductFields
                  {...fields}
                  products={
                    historyRows[index]
                      ? [...fields.products, historyRows[index].fill]
                      : fields.products
                  }
                  labels={labels}
                  prefix={prefix}
                  presetProductId={
                    historyRows[index]
                      ? historyRows[index].productId
                      : draftRows
                        ? (draftRows[index]?.productId ?? "")
                        : first
                          ? presetProductId
                          : ""
                  }
                  presetVariantId={
                    draftRows
                      ? (draftRows[index]?.variantId ?? "")
                      : first
                        ? presetVariantId
                        : ""
                  }
                  presetTexts={draftRows?.[index]?.texts}
                  defaultNotInCatalog={
                    draftRows
                      ? !!draftRows[index]?.notInCatalog
                      : first
                        ? defaultNotInCatalog
                        : false
                  }
                  suggestions={first ? suggestions : {}}
                  onProductChange={(id, variantId, fill) =>
                    onProductChange(index, id, variantId, fill)
                  }
                  onCatalogModeChange={(on) =>
                    setOutside((o) => ({ ...o, [index]: on }))
                  }
                />
                {/* Quantidade e unidade saíram da tela (dono, 14/11/2026): a
                  quantidade se digita no bloco "Programação de compra"
                  (pedido único) ou é a soma das programações; os dois
                  continuam no formulário e no envio. */}
                <input
                  type="hidden"
                  name={`${prefix}quantity`}
                  value={qty[index] ?? ""}
                />
                <input
                  type="hidden"
                  name={`${prefix}unit`}
                  value={unit[index] ?? "un"}
                />
                {/* Programação de entregas pela quantidade (dono, 14/11/2026): o
                  mesmo card da Seleção de itens, ligado ao produto escolhido
                  acima e à quantidade desta linha; as entregas geradas vão
                  com as datas e o intervalo de sempre. */}
                {(() => {
                  const item = cartonOf(index);
                  return (
                    <SelectionQuantity
                      label={labels.pieces}
                      hint={labels.piecesHint}
                      scheduledHint={labels.piecesScheduledHint}
                      defaultQuantity={null}
                      schedule={draftRows?.[index]?.schedule ?? null}
                      labels={labels.schedule}
                      gen={
                        item?.id === "outside"
                          ? {
                              ...labels.generate,
                              noPieces: labels.generateOutside,
                            }
                          : labels.generate
                      }
                      items={item ? [item] : []}
                      chosenItemId={null}
                      controlledItemId={item?.id ?? null}
                      containerTypes={containerTypes}
                      prefix={prefix}
                      quantityValue={qty[index] ?? ""}
                      onQuantityChange={(total) =>
                        setQty((q) => ({ ...q, [index]: total }))
                      }
                      unit={rowUnit}
                      quantityRequired
                      moq={(() => {
                        if (!moqApplies) return null;
                        // Com as peças travadas (vêm das caixas), o mínimo
                        // também em caixas: "2.000 un (42 caixas)".
                        const per = perCartonOf(product[index], rowUnit);
                        const boxes = per ? Math.ceil(moq! / per - 1e-9) : 0;
                        return {
                          min: moq!,
                          hint:
                            per && labels.moqCartons
                              ? fill(labels.moqCartons, moq!, rowUnit, boxes)
                              : fill(labels.moq, moq!, rowUnit),
                          below:
                            per && labels.belowMoqCartons
                              ? fill(
                                  labels.belowMoqCartons,
                                  moq!,
                                  rowUnit,
                                  boxes,
                                )
                              : fill(labels.belowMoq, moq!, rowUnit),
                        };
                      })()}
                      onQuantityBlur={() => floorToMoq(index)}
                      fixedPlan={plan}
                      scheduleAside={
                        labels.group &&
                        shared?.group &&
                        item &&
                        item.id !== "outside" ? (
                          <RowGroupAllocation
                            key={`${item.id}:${shared.group.code}`}
                            prefix={prefix}
                            rowKey={`row-${index}`}
                            perCarton={item.masterCartonQty ?? null}
                            rounds={Math.max(1, plan?.count ?? 1)}
                            productName={
                              product[index]?.fill?.productName ||
                              product[index]?.fill?.label ||
                              productLabel
                            }
                            labels={labels.group}
                            intl={labels.intl}
                            initial={
                              draftRows?.[index]?.companyAllocations?.length &&
                              draftRows[index].productId === item.id
                                ? matrixFromAllocations(
                                    draftRows[index].companyAllocations!,
                                    item.masterCartonQty ?? null,
                                  )
                                : null
                            }
                          />
                        ) : null
                      }
                      onLoadChange={(load) =>
                        setLoad?.(
                          `row-${index}`,
                          load
                            ? {
                                ...load,
                                key: `row-${index}`,
                                name:
                                  product[index]?.fill?.productName ||
                                  product[index]?.fill?.label ||
                                  productLabel,
                              }
                            : null,
                        )
                      }
                      className="col-span-2 sm:col-span-4"
                    />
                  );
                })()}
                {/* Caixa inner exigida pelo cliente (dono, 21/11/2026): "Não"
                  por padrão; o inner do cadastro aparece só como dica. */}
                {labels.inner ? (
                  <RequestInnerField
                    prefix={prefix}
                    initial={draftRows?.[index]?.innerRequirement ?? null}
                    catalogInner={
                      outside[index]
                        ? null
                        : (product[index]?.fill?.innerBoxQty ?? null)
                    }
                    labels={labels.inner}
                    intl={labels.intl}
                  />
                ) : null}
                {labels.forecast ? (
                  <PriceForecast
                    key={product[index]?.id ?? ""}
                    productId={outside[index] ? "" : (product[index]?.id ?? "")}
                    quantity={qty[index] ?? ""}
                    rowKey={`row-${index}`}
                    labels={labels.forecast}
                    className="col-span-2 sm:col-span-4"
                  />
                ) : null}
              </div>
            </fieldset>
          );
        })}
      </div>
      <button
        type="button"
        onClick={add}
        data-add-request-item
        className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-dashed border-brand-300 bg-white px-3 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-50"
      >
        <span aria-hidden>+</span>
        {labels.add}
      </button>
      {/* Produtos no pedido (dono, 16/11/2026): os recolhidos, um por linha,
          abaixo da ficha que está sendo preenchida. */}
      {collapsedRows.length > 0 ? (
        <section
          className="min-w-0 rounded-xl border border-zinc-200 bg-white"
          data-request-items-table
        >
          <div className="border-b border-zinc-100 px-3 py-2">
            <p className="text-sm font-semibold text-zinc-900">
              {labels.inOrder.title}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">
              {labels.inOrder.hint}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead className="bg-zinc-50 text-xs text-zinc-500">
                <tr>
                  <th className="px-3 py-1.5 font-medium">
                    <CellText max="">#</CellText>
                  </th>
                  <th className="px-3 py-1.5 font-medium">
                    <CellText max="">{labels.inOrder.product}</CellText>
                  </th>
                  <th className="px-3 py-1.5 font-medium">
                    <CellText max="">{labels.inOrder.variant}</CellText>
                  </th>
                  <th className="px-3 py-1.5 text-right font-medium">
                    <CellText max="">{labels.inOrder.quantity}</CellText>
                  </th>
                  <th className="px-3 py-1.5 font-medium">
                    <CellText max="">{labels.inOrder.status}</CellText>
                  </th>
                  <th className="px-3 py-1.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {collapsedRows.map((index) => {
                  const position = rows.indexOf(index);
                  const productLabel = labels.productN.replace(
                    "{n}",
                    String(position + 1),
                  );
                  const chosen = product[index];
                  const photo = outside[index]
                    ? null
                    : chosen?.fill?.photos[0]?.documentId;
                  const variant = chosen?.variantId
                    ? chosen.fill?.variants.find(
                        (v) => v.id === chosen.variantId,
                      )?.name
                    : null;
                  const quantity = Number((qty[index] ?? "").replace(",", "."));
                  const incomplete = rowInfo[index]?.incomplete ?? false;
                  return (
                    <tr
                      key={index}
                      data-request-items-row={index}
                      data-request-items-row-state={
                        incomplete ? "incomplete" : "complete"
                      }
                      className={incomplete ? "bg-amber-50/50" : undefined}
                    >
                      <td className="px-3 py-2 text-xs text-zinc-500">
                        <CellText>{position + 1}</CellText>
                      </td>
                      <td className="px-3 py-2">
                        <span className="flex min-w-0 items-center gap-2">
                          {photo ? (
                            // eslint-disable-next-line @next/next/no-img-element -- arquivo privado servido por /api/files com sessão
                            <img
                              src={`/api/files/${photo}`}
                              alt=""
                              loading="lazy"
                              className="h-9 w-9 shrink-0 rounded border border-zinc-200 object-cover"
                            />
                          ) : null}
                          <span className="min-w-0">
                            <span className="block break-words font-medium text-zinc-900">
                              {nameOf(
                                index,
                                outside[index]
                                  ? labels.inOrder.outside
                                  : labels.inOrder.noProduct,
                              )}
                            </span>
                            {outside[index] ? (
                              <span className="text-xs text-zinc-500">
                                {labels.inOrder.outside}
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-2 text-zinc-700">
                        <CellText>{variant || "—"}</CellText>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-900">
                        <CellText>
                          {quantity > 0
                            ? `${quantity.toLocaleString(labels.intl)} ${unit[index] ?? "un"}`
                            : "—"}
                        </CellText>
                      </td>
                      <td className="px-3 py-2">
                        {incomplete ? (
                          <IncompleteBadge labels={labels.inOrder} />
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200"
                            data-request-items-complete
                          >
                            ✓ {labels.inOrder.complete}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => expand(index, true)}
                          aria-label={`${labels.inOrder.expand}: ${productLabel}`}
                          data-request-items-expand={index}
                          className="rounded-md px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                        >
                          {labels.inOrder.expand}
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          aria-label={`${labels.remove}: ${productLabel}`}
                          className="rounded-md px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          {labels.remove}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}

/** Textos da tabela "Produtos no pedido" (dono, 16/11/2026). */
export interface RequestItemsTableLabels {
  title: string;
  hint: string;
  expand: string;
  collapse: string;
  product: string;
  variant: string;
  quantity: string;
  status: string;
  complete: string;
  incomplete: string;
  incompleteHint: string;
  outside: string;
  noProduct: string;
  /** O produto escolhido já estava no pedido: esta linha abriu para editar. */
  duplicate?: string;
}

/** Marca de produto com dado faltando. */
function IncompleteBadge({ labels }: { labels: RequestItemsTableLabels }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-900 ring-1 ring-inset ring-amber-300"
      title={labels.incompleteHint}
      data-request-items-incomplete
    >
      <span aria-hidden>!</span>
      {labels.incomplete}
      <span className="sr-only">: {labels.incompleteHint}</span>
    </span>
  );
}

/** Textos do bloco "Programação de compra do pedido". */
export interface OrderPlanLabels {
  /**
   * "Confirmar" (dono, 19/11/2026): recolhe o bloco num resumo de uma linha
   * (Entregas | Intervalo | 1ª entrega | Última), com Editar.
   */
  confirm?: string;
  confirmHint?: string;
  collapsedDeliveries?: string;
  collapsedInterval?: string;
  collapsedFirst?: string;
  collapsedLast?: string;
  collapsedEdit?: string;
  title: string;
  hint: string;
  count: string;
  countHint: string;
  single: string;
  interval: string;
  days: string;
  custom: string;
  firstDate: string;
  /** "Programação {n}". */
  n: string;
  /**
   * "Recebimento previsto" ao lado de cada data (telas TS e Venda;
   * docs/REQUEST_SCREENS.md, seção 6): "Programação 1 — Recebimento
   * previsto: 16/03/2027". Sem ele, "Programação 1: 16/03/2027".
   */
  receipt?: string;
  dates: string;
  /** "Primeira data permitida: {date} (lançamento em {launch} + 120 dias)." */
  minDate: string;
  /** Data antes da permitida ({date}). */
  tooSoon: string;
  /** Como trocar uma data da lista. */
  datesHint: string;
  /** Marca da data fixada à mão. */
  manual: string;
  /** "Trocar a data da Programação {n}". */
  edit: string;
  /** "Voltar à data automática da Programação {n}". */
  unpin: string;
  /** "Ajuste antes de enviar:". */
  issues: string;
  /** "Programação {n}: a data precisa ser depois da Programação {prev} ({date})." */
  issue: string;
}

const fillText = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));

/**
 * Programação de compra do pedido (dono, 15/11/2026): as datas não são do
 * produto. O número de programações, a 1ª data e o intervalo valem para
 * todos os produtos; o bloco de cada produto só reparte a quantidade dele
 * nessas datas. 1 programação = pedido único. A 1ª data vale a partir do
 * lançamento + 120 dias (os dias antes ficam desabilitados no calendário);
 * cada data da lista abre o calendário e fica fixada à mão, sem deslocar as
 * outras; datas fora de ordem são apontadas e não deixam enviar.
 */
function OrderPlan({
  labels,
  intl,
  countText,
  onCount,
  count,
  interval,
  onInterval,
  custom,
  onCustom,
  firstDate,
  onFirstDate,
  dates,
  manual,
  onPin,
  minDate,
  launchDate,
  aside,
}: {
  /** Ao lado da quantidade de entregas (distribuição entre entregas). */
  aside?: React.ReactNode;
  labels: OrderPlanLabels;
  intl: string;
  countText: string;
  onCount: (v: string) => void;
  count: number;
  interval: number;
  onInterval: (v: number) => void;
  custom: string;
  onCustom: (v: string) => void;
  firstDate: string;
  onFirstDate: (v: string) => void;
  /** A data que vale em cada programação (automática ou fixada). */
  dates: string[];
  manual: boolean[];
  /** Fixa a data de uma programação (nulo: volta à automática). */
  onPin: (index: number, date: string | null) => void;
  /** 1ª data permitida (lançamento + 120 dias). */
  minDate: string;
  launchDate: string;
}) {
  const fmtDate = (iso: string) => {
    const d = new Date(`${iso}T00:00:00`);
    return !iso || Number.isNaN(d.getTime())
      ? iso || "—"
      : d.toLocaleDateString(intl, {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        });
  };
  const scheduled = count >= 2;
  // Fora de ordem: cada data precisa ser depois da anterior.
  const issues = scheduled ? outOfOrderDates(dates) : [];
  const issueOf = new Map(issues.map((x) => [x.n, x]));
  const involved = new Set(issues.flatMap((x) => [x.n, x.prev]));
  const tooSoon = fillText(labels.tooSoon, { date: fmtDate(minDate) });
  /** A mensagem que segura o envio na data de uma programação (ou nada). */
  const problemOf = (i: number) => {
    if (dates[i] && dates[i] < minDate) return tooSoon;
    const issue = issueOf.get(i + 1);
    return issue
      ? fillText(labels.issue, {
          n: issue.n,
          prev: issue.prev,
          date: fmtDate(dates[issue.prev - 1]),
        })
      : "";
  };
  const firstRef = useRef<HTMLInputElement>(null);
  // Confirmada (dono, 19/11/2026): o bloco vira um resumo de uma linha.
  const [confirmed, setConfirmed] = useState(false);
  const hasProblem =
    issues.length > 0 ||
    (scheduled && (!firstDate || firstDate < minDate)) ||
    dates.some((d) => !!d && d < minDate);
  const collapsed = confirmed && !!labels.confirm && !hasProblem;
  const intervalText =
    interval > 0
      ? fillText(labels.days, { n: interval })
      : custom
        ? fillText(labels.days, { n: custom })
        : "—";
  // A 1ª data antes da permitida: a mensagem no campo (o envio para nele).
  useEffect(() => {
    firstRef.current?.setCustomValidity(
      scheduled && firstDate && firstDate < minDate ? tooSoon : "",
    );
  }, [scheduled, firstDate, minDate, tooSoon]);
  return (
    <section
      className="space-y-2 rounded-xl border border-brand-200 bg-brand-50/40 p-3"
      aria-label={labels.title}
      data-order-plan={scheduled ? count : "single"}
      data-order-plan-confirmed={collapsed || undefined}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-zinc-900">{labels.title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-zinc-600">
            {collapsed ? labels.confirmHint : labels.hint}
          </p>
        </div>
        {collapsed ? (
          <button
            type="button"
            onClick={() => setConfirmed(false)}
            className="shrink-0 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50"
            data-order-plan-edit
          >
            {labels.collapsedEdit}
          </button>
        ) : null}
      </div>
      {collapsed ? (
        <div
          className="overflow-x-auto rounded-lg border border-zinc-200 bg-white"
          data-order-plan-summary
        >
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 text-zinc-500">
              <tr>
                <th className="px-2.5 py-1.5 font-medium">
                  <CellText max="">{labels.collapsedDeliveries}</CellText>
                </th>
                {scheduled ? (
                  <>
                    <th className="px-2.5 py-1.5 font-medium">
                      <CellText max="">{labels.collapsedInterval}</CellText>
                    </th>
                    <th className="px-2.5 py-1.5 font-medium">
                      <CellText max="">{labels.collapsedFirst}</CellText>
                    </th>
                    <th className="px-2.5 py-1.5 font-medium">
                      <CellText max="">{labels.collapsedLast}</CellText>
                    </th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody>
              <tr className="font-medium text-zinc-900">
                <td className="px-2.5 py-1.5 tabular-nums">
                  <CellText>{scheduled ? count : labels.single}</CellText>
                </td>
                {scheduled ? (
                  <>
                    <td className="px-2.5 py-1.5">
                      <CellText>{intervalText}</CellText>
                    </td>
                    <td className="px-2.5 py-1.5 tabular-nums">
                      <CellText>{fmtDate(dates[0] ?? "")}</CellText>
                    </td>
                    <td className="px-2.5 py-1.5 tabular-nums">
                      <CellText>{fmtDate(dates[count - 1] ?? "")}</CellText>
                    </td>
                  </>
                ) : null}
              </tr>
            </tbody>
          </table>
        </div>
      ) : null}
      <div hidden={collapsed} className="space-y-2" data-order-plan-body>
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className="block text-xs font-medium text-zinc-700">
              {labels.count}
            </span>
            <input
              type="number"
              min="1"
              max={MAX_SCHEDULE_ROUNDS}
              step="1"
              inputMode="numeric"
              value={countText}
              onChange={(e) => onCount(e.target.value)}
              onBlur={() => onCount(String(count))}
              data-order-plan-count
              className={cx(inputClass, "w-24 tabular-nums")}
            />
          </label>
          {scheduled ? aside : null}
          {scheduled ? (
            <>
              <div className="space-y-1">
                <span className="block text-xs font-medium text-zinc-700">
                  {labels.interval}
                </span>
                <div
                  className="flex flex-wrap gap-1.5"
                  role="group"
                  aria-label={labels.interval}
                >
                  {SCHEDULE_INTERVALS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={interval === d}
                      onClick={() => onInterval(d)}
                      data-order-plan-interval={d}
                      className={cx(
                        "rounded-md border px-2.5 py-1 text-xs font-semibold",
                        interval === d
                          ? "border-brand-600 bg-brand-600 text-white"
                          : "border-zinc-300 bg-white text-zinc-700 hover:bg-brand-50",
                      )}
                    >
                      {fillText(labels.days, { n: d })}
                    </button>
                  ))}
                  <input
                    type="number"
                    min="1"
                    max="365"
                    placeholder={labels.custom}
                    value={interval === 0 ? custom : ""}
                    onChange={(e) => {
                      const v = e.target.value;
                      onCustom(v);
                      if (v.trim() !== "" || interval === 0) onInterval(0);
                    }}
                    aria-label={labels.custom}
                    data-order-plan-custom
                    className={cx(inputClass, "w-20 py-1 text-xs")}
                  />
                </div>
              </div>
              <label className="space-y-1">
                <span className="block text-xs font-medium text-zinc-700">
                  {labels.firstDate}
                </span>
                <input
                  ref={firstRef}
                  type="date"
                  value={firstDate}
                  min={minDate}
                  required
                  onChange={(e) => onFirstDate(e.target.value)}
                  aria-describedby="order-plan-min"
                  data-order-plan-first
                  className={cx(inputClass, "w-40")}
                />
              </label>
            </>
          ) : null}
        </div>
        {scheduled ? (
          <p
            id="order-plan-min"
            className={cx(
              "text-xs",
              firstDate && firstDate < minDate
                ? "font-medium text-red-700"
                : "text-zinc-600",
            )}
            data-order-plan-min={minDate}
          >
            {fillText(labels.minDate, {
              date: fmtDate(minDate),
              launch: fmtDate(launchDate),
            })}
          </p>
        ) : null}
        {scheduled ? (
          <div>
            <p className="text-xs font-medium text-zinc-700">{labels.dates}</p>
            <ol className="mt-1 flex flex-wrap gap-1.5" data-order-plan-dates>
              {Array.from({ length: count }, (_, i) => (
                <PlanDate
                  key={i}
                  index={i}
                  date={dates[i] ?? ""}
                  text={fmtDate(dates[i] ?? "")}
                  manual={!!manual[i]}
                  problem={problemOf(i)}
                  flagged={
                    involved.has(i + 1) || (!!dates[i] && dates[i] < minDate)
                  }
                  minDate={minDate}
                  labels={labels}
                  onPin={onPin}
                />
              ))}
            </ol>
            <p className="mt-1 text-[11px] text-zinc-500">{labels.datesHint}</p>
            {issues.length ? (
              <div
                className="mt-2 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-800"
                role="alert"
                data-order-plan-issues={issues.map((x) => x.n).join(",")}
              >
                <p className="font-semibold">{labels.issues}</p>
                <ul className="mt-0.5 list-disc pl-4">
                  {issues.map((x) => (
                    <li key={x.n}>
                      {fillText(labels.issue, {
                        n: x.n,
                        prev: x.prev,
                        date: fmtDate(dates[x.prev - 1]),
                      })}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-xs text-zinc-600" data-order-plan-single>
            {labels.single}
          </p>
        )}
        <p className="text-xs text-zinc-500">{labels.countHint}</p>
        {labels.confirm ? (
          <div className="flex justify-end border-t border-brand-100 pt-2">
            <button
              type="button"
              onClick={() => setConfirmed(true)}
              disabled={hasProblem}
              className="rounded-md bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
              data-order-plan-confirm
            >
              {labels.confirm}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/**
 * Uma data da lista "Datas das programações": tocar abre o calendário (o
 * campo de data, invisível, cobre o rótulo); escolher fixa a data só desta
 * programação. Fixada, mostra a marca e o botão de voltar à automática.
 */
function PlanDate({
  index,
  date,
  text,
  manual,
  problem,
  flagged,
  minDate,
  labels,
  onPin,
}: {
  index: number;
  date: string;
  text: string;
  manual: boolean;
  /** Mensagem que segura o envio (data antes da permitida ou fora de ordem). */
  problem: string;
  flagged: boolean;
  minDate: string;
  labels: OrderPlanLabels;
  onPin: (index: number, date: string | null) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.setCustomValidity(problem);
  }, [problem]);
  const n = index + 1;
  return (
    <li
      className={cx(
        "flex items-center gap-1 rounded-md border bg-white text-xs text-zinc-700",
        // Vermelho só para o que segura o envio; a fixada à mão em azul
        // (a cor da marca é vermelha e confundiria com erro).
        flagged
          ? "border-red-400 bg-red-50 text-red-800"
          : manual
            ? "border-sky-300 bg-sky-50/60"
            : "border-zinc-200",
      )}
      data-order-plan-date={n}
      data-order-plan-manual={manual ? "1" : undefined}
      data-order-plan-flagged={flagged ? "1" : undefined}
    >
      <label className="relative cursor-pointer rounded-md px-2 py-1 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500">
        <span className="font-semibold">{fillText(labels.n, { n })}</span>
        {labels.receipt ? (
          <>
            {" — "}
            <span data-order-plan-receipt>{labels.receipt}</span>
          </>
        ) : null}
        {": "}
        <span data-order-plan-date-text>{text}</span>
        <input
          ref={ref}
          type="date"
          value={date}
          min={minDate}
          required
          aria-label={fillText(labels.edit, { n })}
          onClick={(e) => {
            // Computador: o clique abre o calendário (no iPad o toque já abre).
            try {
              e.currentTarget.showPicker?.();
            } catch {
              /* sem suporte: o campo continua editável pelo teclado */
            }
          }}
          onChange={(e) => {
            const v = e.target.value;
            if (v) onPin(index, v);
          }}
          data-order-plan-date-input={n}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
      {manual ? (
        <>
          <span
            className="rounded bg-sky-100 px-1 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-800"
            data-order-plan-manual-badge
          >
            {labels.manual}
          </span>
          <button
            type="button"
            onClick={() => onPin(index, null)}
            aria-label={fillText(labels.unpin, { n })}
            title={fillText(labels.unpin, { n })}
            data-order-plan-unpin={n}
            className="mr-1 rounded px-1 text-sm leading-none text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
          >
            ↺
          </button>
        </>
      ) : null}
    </li>
  );
}
