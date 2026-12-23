import { flowStepOfImportKey, flowStepsOf, stepId } from "@/lib/flow";

/*
 * Caminho do fornecedor e da Trading ("Etapas que chegam até você" em Minhas
 * pendências; dono, 10/11/2026 e 16/11/2026): tudo que chega na mão dele, do
 * Book à Invoice, na ordem do mapa do processo (docs/MAPA_PROCESSO.md). Na
 * Invoice o serviço da Trading termina: depois dela (BL, embarque,
 * desembaraço, transporte e entrega) nada depende dele. É o filtro "Etapa"
 * da tela (o grupo da pendência vira `supplier.<etapa>`). Regra pura: sem
 * banco, sem tela.
 *
 * Depois do Die Cut, cada pendência cai na etapa pelo passo do menu dela
 * (`flowStepsOf` e `flowStepOfImportKey`, os mesmos do menu lateral e dos
 * marcos do pedido):
 * - Assinar o pedido (P11 e o aceite do pedido de amostras, P17);
 * - Confirmar sinal (P12): o recebimento do pagamento da Wellmix, na conta
 *   corrente;
 * - Inspeção (R3, R4?): fotos, peso, vídeo, conformidade e o SKU reprovado;
 * - Amostra (R12 a R14): retirada, envios e a devolução da amostra da China;
 * - Transportadora (R17 a R20): na compra EXW a transportadora e os custos
 *   de origem; o container vazio na fábrica;
 * - Carregamento (R7, R21, R25, R26): carregamento, check list de carga,
 *   packing list, lacre e o container no porto;
 * - Invoice (R22, R22?): a invoice e a conferência com o packing list.
 *
 * "Ficha de compra" e "Aprovar a arte" saíram do caminho (dono, 17/12/2026;
 * `RETIRED_GROUPS`, abaixo): não são passos do fornecedor no mapa. A ficha de
 * compra era o item do checklist antigo da Preparação (`purchase_sheet`), que
 * o pedido de compra não tem (a caixa e as medidas vêm da cotação, do
 * Cadastrar produto e do Relatório de inspeção); P9 e P14 são do Cadastro.
 * A arte é da agência e quem a aprova é o Marketing da Wellmix (P5, P5?,
 * revisão de 04/12/2026; a aprovação pelo fornecedor saiu em 05/12/2026,
 * docs/ARTWORK.md, "Um processo só").
 */
export const SUPPLIER_STEPS = [
  "booking",
  "request",
  "sampling",
  // O contrato antes da Embalagem (dono, 17/12/2026).
  "sign",
  "dieline",
  "deposit",
  "inspection",
  "sample",
  "carrier",
  "loading",
  "invoice",
] as const;
export type SupplierStep = (typeof SUPPLIER_STEPS)[number];

export const supplierGroup = (step: SupplierStep) => `supplier.${step}`;

/** A etapa do fornecedor de um grupo `supplier.<etapa>`; nulo nos demais. */
export function supplierStepOfGroup(group: string): SupplierStep | null {
  const step = group.startsWith("supplier.") ? group.slice(9) : "";
  return (SUPPLIER_STEPS as readonly string[]).includes(step)
    ? (step as SupplierStep)
    : null;
}

/**
 * Etapa antiga "Embarque" (`supplier.shipping`, até 16/11/2026): o link
 * guardado mostra as pendências das etapas que a substituíram.
 */
const LEGACY_GROUPS: Readonly<Record<string, readonly SupplierStep[]>> = {
  "supplier.shipping": ["sample", "carrier", "loading", "invoice"],
};

/** Etapas que um grupo antigo do fornecedor abrange; nulo nos demais. */
export const legacySupplierSteps = (
  group: string,
): readonly SupplierStep[] | null => LEGACY_GROUPS[group] ?? null;

/**
 * Etapas que saíram do caminho sem outra no lugar (dono, 17/12/2026): "Ficha
 * de compra" (`supplier.sheet`) e "Aprovar a arte" (`supplier.art`). O link
 * guardado (`/app/tasks?type=supplier.sheet`) abre a lista inteira.
 */
const RETIRED_GROUPS: ReadonlySet<string> = new Set([
  "supplier.sheet",
  "supplier.art",
]);

/** Grupo de uma etapa do fornecedor que saiu do caminho. */
export const isRetiredSupplierGroup = (group: string | null | undefined) =>
  !!group && RETIRED_GROUPS.has(group);

/**
 * Passo do menu (`bloco/passo`) → etapa do fornecedor. Pedidos, Cadastro e
 * Arte não têm etapa dele (dono, 17/12/2026): o item antigo que ainda caia
 * ali (a ficha de compra do checklist antigo, a aprovação da arte aposentada)
 * segue sem etapa, como os outros fora do caminho.
 */
const STEP_OF_FLOW: Readonly<Record<string, SupplierStep>> = {
  "order/art-material": "dieline",
  "order/contract": "sign",
  "finance/finance": "deposit",
  "order/down-payment": "deposit",
  "production/pre-production": "inspection",
  "production/inspection": "inspection",
  "production/production": "inspection",
  "production/sample": "sample",
  "production/booking-selection": "carrier",
  "production/booking": "carrier",
  "production/logistics": "carrier",
  "production/loading": "loading",
  // Documentos do embarque: a invoice (o check list e o packing list, abaixo).
  "production/cargo-docs": "invoice",
  // Container lacrado de volta ao porto (R26), o fim do carregamento.
  "production/shipment": "loading",
};

/**
 * Check list de carga e packing list (R7, R21): fecham o carregamento; os
 * outros documentos do embarque ficam na Invoice.
 */
const LOADING_DOCS: ReadonlySet<string> = new Set([
  "shipping_load",
  "shipping_packing_list",
]);

/**
 * Etapa do fornecedor de um passo do embarque, da origem, das amostras ou dos
 * documentos do embarque (`shipping_<documento>`). Nulo fora do caminho dele
 * (certificação e o recebimento no Brasil).
 */
export function supplierStepOfImportKey(key: string): SupplierStep | null {
  if (LOADING_DOCS.has(key)) return "loading";
  const step = flowStepOfImportKey(key);
  return step ? (STEP_OF_FLOW[stepId(step)] ?? null) : null;
}

/**
 * Etapa do fornecedor de um item do pedido: pelo passo do menu do item (o
 * gravado, o da chave ou, sem eles, o da etapa em que nasceu). Nulo fora do
 * caminho dele.
 */
export function supplierStepOfItem(
  stageKey: string,
  item: { key: string; step?: string | null },
): SupplierStep | null {
  // Artwork pronto (dono, 17/12/2026): baixar o artwork é dele, na etapa
  // da Embalagem; o resto do passo (a arte da agência) não.
  if (item.key.split("__")[0] === "art_downloaded") return "dieline";
  for (const step of flowStepsOf({
    kind: "requirement",
    stageKey,
    items: [item],
  })) {
    const found = STEP_OF_FLOW[stepId(step)];
    if (found) return found;
  }
  return null;
}
