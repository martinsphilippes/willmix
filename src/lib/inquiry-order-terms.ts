import { formatDate } from "@/lib/dates";

/*
 * Dados do pedido de importação (dono e técnico do Sankhya, 01/12/2026;
 * docs/INQUIRY_ORDER.md, seção 7): o que a tela de criação do pedido pede
 * além dos itens, o rascunho gravado na consulta e a montagem de cada
 * documento do Sankhya (o pedido pai e um filho por entrega, ligados pelo
 * `AD_NUNOTAPAI`). Regras puras, sem banco.
 */

/** Fixos do pedido de importação (documento do técnico, 01/12/2026). */
export const IMPORT_ORDER_FIXED = {
  /**
   * Pedido de importação: TOP 1100, sem etapa pela TOP (técnico do Sankhya
   * e dono, 15/12/2026; docs/INQUIRY_ORDER.md, seção 15). A situação do
   * pedido no Sankhya passou a um campo próprio. De 01/12 a 15/12/2026 era a
   * 1101.
   */
  top: 1100,
  /**
   * Pedido de amostras: a mesma TOP do pedido, só com o tipo de importação A
   * e o AD_NUNOTAPAI do pai (técnico do Sankhya e dono, 17/12/2026: "Não
   * precisa mais usar a TOP 1003. O tratamento da amostra fica dentro do
   * Sankhya"). De 02/12 a 17/12/2026 era a 1003.
   */
  sampleTop: 1100,
  tipMov: "O",
  codEmp: 3,
  codEmpNegoc: 503,
  codNat: 203005,
  codCenCus: 101006,
  codLocalOrig: 10101,
} as const;

/**
 * O nome curto da empresa do pedido (`CODEMP` 3), como no Sankhya: o
 * importador aparece assim na tela, e não pela razão social, que é a mesma
 * das outras filiais (dono, 17/12/2026; docs/INQUIRY_ORDER.md, seção 18.10).
 */
export const IMPORT_ORDER_COMPANY_LABEL = "WELLMIX - SC";

/** Dias da chegada ao porto (ETA) à chegada na Wellmix. */
export const ETA_TO_WELLMIX_DAYS = 10;

/** Os dias do Prazo de entrega e do ETA (Configurações; dono, 22/12/2026). */
export interface DeliveryRules {
  /** Sem programação: Prazo de entrega = Pre-order + estes dias. */
  deadlineDays: number;
  /** Tempo de trânsito (ETD → chegada). */
  transitDays: number;
  /** Margem somada ao trânsito no ETA. */
  marginDays: number;
}

export interface InquiryOrderDelivery {
  /**
   * Prazo de entrega, a data prometida (AAAA-MM-DD). Ausente nos pedidos
   * criados antes de 22/12/2026 (`deliveryDates` acha o prazo deles).
   */
  dueAt?: string;
  /** Previsto na criação: Prazo de entrega − trânsito − margem. */
  etd: string;
  /** Na criação, o Prazo de entrega. */
  eta: string;
  /** Previsão de entrega na Wellmix. */
  wellmixAt: string;
  /** Containers desta entrega (só com o plus charge por container). */
  containers?: number;
}

export const IMPORT_TYPES = ["N", "E", "C", "T"] as const;
export type ImportType = (typeof IMPORT_TYPES)[number];

/** Incoterms que o Sankhya aceita no pedido de importação. */
export const IMPORT_INCOTERMS = ["EXW", "FOB", "FCA"] as const;

export interface InquiryOrderTerms {
  /** Comprador (CODVEND). */
  buyerCode: string;
  /** Tipo de negociação (CODTIPVENDA). */
  paymentCode: string;
  /** Moeda do pedido e a taxa dela em R$ (CODMOEDA, VLRMOEDA). */
  currency: string;
  fxRate: string;
  /** Moeda de origem (a do preço negociado) e a taxa para a do pedido. */
  originCurrency: string;
  originRate: string;
  /** Despachante (AD_CODDESPACHANTE) e porto de embarque (AD_PORTOEMBARQUE). */
  brokerCode: string;
  portCode: string;
  incoterm: string;
  /** Reposição (AD_REPOSICAO). */
  replenishment: boolean;
  /**
   * Tipo de importação (AD_TIPOIMPORTACAO): N normal, E encomenda, C conta e
   * ordem, T trading encomenda. A amostra (A) é do pedido de amostras.
   * Ausente nos gravados antes: N.
   */
  importType?: ImportType;
  /**
   * Pedido de amostras na criação do pedido (dono, 17/12/2026): ligado, nasce
   * o pedido filho das amostras ao lado das entregas. Ausente: não pedido.
   */
  samples?: boolean;
  /**
   * Comissão (AD_PERCCOMISSAO, AD_VLRCOMISSAO): fixada no Sankhya; em
   * branco, os campos não vão (dono, 02/12/2026).
   */
  commissionPct?: string;
  commissionValue?: string;
  /**
   * Plus charge do pedido EXW (AD_PLUSCHARGE) e a moeda dele
   * (AD_CODMOEDAPLUSCHARGE: 1 USD, 2 EUR, 3 RMB, 4 BRL), do cadastro do
   * fornecedor (técnico do Sankhya, 16/12/2026). Em branco, não vão.
   */
  plusCharge?: string;
  plusChargeCurrency?: string;
  /**
   * Plus charge por container que o fornecedor informou na Pre-order de
   * compra (dono, 23/12/2026). Com ele, `plusCharge` é o do pedido inteiro
   * (o valor vezes os containers) e cada entrega leva a parte dela.
   */
  plusChargePerContainer?: string;
  /**
   * Trading do pedido (AD_TRADECHINA, código de parceiro; técnico do
   * Sankhya, 16/12/2026): o importador quando não é a WELLMIX - SC. Em
   * branco, não vai.
   */
  tradeChinaCode?: string;
  note: string;
  /** Uma por entrega (a única, sem programação). */
  deliveries: InquiryOrderDelivery[];
}

/** O rascunho do pedido, gravado na consulta (`supplier_requests.orderDraft`). */
export interface InquiryOrderDraft {
  terms: InquiryOrderTerms;
  /** Itens marcados e as quantidades digitadas (por id da solicitação). */
  picked: string[];
  quantities: Record<string, string>;
  /** Peças de cada entrega, por id da solicitação. */
  rounds: Record<string, string[]>;
  savedAt: string;
  savedByUserId: string;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** DD/MM/AAAA, como o Sankhya recebe. */
export const brDate = (iso: string) => (ISO.test(iso) ? formatDate(iso) : "");

/**
 * Datas de uma entrega pelo Prazo de entrega (dono, 22/12/2026): o ETA nasce
 * igual a ele e o ETD previsto é a conta do ETA ao contrário.
 */
export const deliveryFromDue = (
  dueAt: string,
  rules: DeliveryRules,
): InquiryOrderDelivery => ({
  dueAt,
  etd: addDays(dueAt, -(rules.transitDays + rules.marginDays)),
  eta: dueAt,
  wellmixAt: addDays(dueAt, ETA_TO_WELLMIX_DAYS),
});

/** Datas a partir do embarque (a amostra emergencial, com o ETD dela). */
export const deliveryFromEtd = (
  etd: string,
  rules: DeliveryRules,
): InquiryOrderDelivery =>
  deliveryFromDue(addDays(etd, rules.transitDays + rules.marginDays), rules);

/**
 * O que a tela mostra de início: o que já se sabe da consulta (moeda,
 * incoterm, origem, datas das entregas) e, quando há, os códigos do último
 * pedido do fornecedor no Sankhya.
 */
export function defaultTerms(input: {
  /** O dia em que a Pre-order nasceu (AAAA-MM-DD). */
  preOrderAt: string;
  /** Datas das entregas da programação (vazio: entrega única). */
  roundDates: string[];
  rules: DeliveryRules;
  originCurrency: string | null;
  orderCurrency: string;
  fxRate: number | null;
  originRate: number | null;
  incoterm: string | null;
  replenishment: boolean;
  /** A consulta veio de encomenda de Vendas TS (Trading encomenda). */
  customerOrder?: boolean;
  /** O comprador: quem abriu a tela (CODVEND do login; dono, 16/12/2026).
   * Sem código, em branco: o pedido vai sem vendedor (seção 18.7). */
  buyerCode: string | null;
  /** Nulo: a condição é fixa, a preferencial do fornecedor no Sankhya, e
   * vai por cima (dono, 16/12/2026; docs/INQUIRY_ORDER.md, seção 17). */
  paymentCode: string | null;
  last?: Partial<
    Pick<InquiryOrderTerms, "brokerCode" | "portCode" | "incoterm">
  > | null;
}): InquiryOrderTerms {
  const text = (n: number | null) =>
    n === null || !Number.isFinite(n) ? "" : String(Math.round(n * 1e4) / 1e4);
  const dates = input.roundDates.length
    ? input.roundDates
    : [addDays(input.preOrderAt, input.rules.deadlineDays)];
  return {
    buyerCode: input.buyerCode || "",
    paymentCode: input.paymentCode || "",
    currency: input.orderCurrency,
    fxRate: text(input.fxRate),
    originCurrency: input.originCurrency ?? input.orderCurrency,
    originRate:
      (input.originCurrency ?? input.orderCurrency) === input.orderCurrency
        ? "1"
        : text(input.originRate),
    brokerCode: input.last?.brokerCode ?? "",
    portCode: input.last?.portCode ?? "",
    incoterm: input.incoterm || input.last?.incoterm || "",
    replenishment: input.replenishment,
    // Sempre Normal, menos a encomenda de Vendas TS, que é Trading
    // encomenda (dono, 16/12/2026; docs/INQUIRY_ORDER.md, seção 18).
    importType: input.customerOrder ? "T" : "N",
    commissionPct: "",
    commissionValue: "",
    note: "",
    deliveries: dates.map((d) => deliveryFromDue(d, input.rules)),
  };
}

/**
 * O rascunho sobre o padrão: o que foi gravado vale; as entregas seguem o
 * número de entregas de hoje (a programação pode ter mudado na consulta).
 */
export function mergeTerms(
  base: InquiryOrderTerms,
  saved: Partial<InquiryOrderTerms> | null | undefined,
): InquiryOrderTerms {
  if (!saved) return base;
  const pick = (k: keyof InquiryOrderTerms) =>
    typeof saved[k] === "string" ? (saved[k] as string) : (base[k] as string);
  return {
    buyerCode: pick("buyerCode"),
    paymentCode: pick("paymentCode"),
    currency: pick("currency") || base.currency,
    fxRate: pick("fxRate"),
    originCurrency: base.originCurrency,
    originRate: pick("originRate"),
    brokerCode: pick("brokerCode"),
    portCode: pick("portCode"),
    incoterm: pick("incoterm"),
    replenishment:
      typeof saved.replenishment === "boolean"
        ? saved.replenishment
        : base.replenishment,
    importType: (IMPORT_TYPES as readonly string[]).includes(
      saved.importType ?? "",
    )
      ? saved.importType
      : (base.importType ?? "N"),
    commissionPct:
      typeof saved.commissionPct === "string" ? saved.commissionPct : "",
    commissionValue:
      typeof saved.commissionValue === "string" ? saved.commissionValue : "",
    note: pick("note"),
    deliveries: base.deliveries.map((d, i) => {
      const s = saved.deliveries?.[i];
      return {
        ...(d.dueAt ? { dueAt: d.dueAt } : {}),
        etd: s && ISO.test(s.etd) ? s.etd : d.etd,
        eta: s && ISO.test(s.eta) ? s.eta : d.eta,
        wellmixAt: s && ISO.test(s.wellmixAt) ? s.wellmixAt : d.wellmixAt,
      };
    }),
  };
}

/**
 * Os dados do pedido com o plus charge de um documento só: o de uma entrega
 * é o valor por container vezes os containers dela; na amostra, um. Sem o
 * valor por container (o do cadastro), os mesmos dados.
 */
export function termsForContainers(
  terms: InquiryOrderTerms,
  containers: number | null | undefined,
): InquiryOrderTerms {
  const each = amount(terms.plusChargePerContainer ?? "");
  if (!(terms.plusChargePerContainer ?? "").trim() || each === null)
    return terms;
  return {
    ...terms,
    plusCharge: String(
      Math.round(each * Math.max(1, containers ?? 1) * 100) / 100,
    ),
  };
}

const code = (v: string) => /^\d{1,10}$/.test(v.trim());
const rate = (v: string) => {
  const n = Number(v.trim().replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};

const amount = (v: string) => {
  const n = Number(v.trim().replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export const TERM_FIELDS = [
  "buyerCode",
  "paymentCode",
  "fxRate",
  "originRate",
  "brokerCode",
  "portCode",
  "incoterm",
  "deliveries",
  "commission",
] as const;
export type TermField = (typeof TERM_FIELDS)[number];

/** Campos que o Sankhya exige e ainda faltam (ou não servem). */
export function missingTerms(terms: InquiryOrderTerms): TermField[] {
  const out: TermField[] = [];
  // O código de vendedor não é obrigatório (técnico do Sankhya e dono,
  // 16/12/2026; docs/INQUIRY_ORDER.md, seção 18.7): em branco, o pedido vai
  // sem vendedor; preenchido, tem de ser código.
  if (terms.buyerCode.trim() && !code(terms.buyerCode)) out.push("buyerCode");
  if (!code(terms.paymentCode)) out.push("paymentCode");
  if (rate(terms.fxRate) === null) out.push("fxRate");
  if (rate(terms.originRate) === null) out.push("originRate");
  // Despachante e porto não são obrigatórios no Sankhya: só não podem vir
  // com algo que não é código.
  if (terms.brokerCode.trim() && !code(terms.brokerCode))
    out.push("brokerCode");
  if (terms.portCode.trim() && !code(terms.portCode)) out.push("portCode");
  if (
    !(IMPORT_INCOTERMS as readonly string[]).includes(
      terms.incoterm.trim().toUpperCase(),
    )
  )
    out.push("incoterm");
  // Comissão: em branco não vai; preenchida, tem de ser número.
  if (
    [terms.commissionPct, terms.commissionValue].some(
      (v) => (v ?? "").trim() && amount(v ?? "") === null,
    )
  )
    out.push("commission");
  if (
    !terms.deliveries.length ||
    terms.deliveries.some(
      (d) =>
        !ISO.test(d.etd) ||
        !ISO.test(d.eta) ||
        !ISO.test(d.wellmixAt) ||
        d.eta < d.etd ||
        d.wellmixAt < d.eta,
    )
  )
    out.push("deliveries");
  return out;
}

/**
 * Chave do portal na nota (02/12/2026): vai na OBSERVACAO de cada documento
 * e é por ela que o portal acha, antes de reenviar, a nota que o Sankhya já
 * gravou (o envio que estourou o tempo sem resposta). Usa o id do pedido, que
 * não se repete (o número do portal pode voltar, como o #10000003 desfeito),
 * e diz qual documento é: o pedido pai, a entrega N ou o pedido de amostras.
 */
export type PortalNoteDoc = "parent" | "sample" | `sample:${number}` | number;

/**
 * O documento de cada pedido de amostra (dono, 17/12/2026: cinco, e mais
 * cinco emergenciais): o 1º (e o antigo, sem nº) segue com a chave "S" de
 * sempre; os outros, "S2" a "S10".
 */
export const sampleNoteDoc = (
  index: number | null | undefined,
): PortalNoteDoc => (!index || index <= 1 ? "sample" : `sample:${index}`);

const NOTE_KEY_ID = /^[A-Za-z0-9-]{1,64}$/;

export function portalNoteKey(orderId: string, doc: PortalNoteDoc): string {
  const suffix =
    doc === "parent"
      ? "P"
      : doc === "sample"
        ? "S"
        : typeof doc === "string"
          ? `S${doc.slice("sample:".length)}`
          : `R${doc}`;
  return `WMX-${orderId}-${suffix}`;
}

/** O trecho comum às chaves de um pedido, para o LIKE; nulo: id que não serve. */
export const portalNoteKeyPrefix = (orderId: string): string | null =>
  NOTE_KEY_ID.test(orderId) ? `WMX-${orderId}-` : null;

/** Qual documento do pedido uma observação do Sankhya diz ser (ou nulo). */
export function portalNoteDocOf(
  orderId: string,
  observation: string | null | undefined,
): PortalNoteDoc | null {
  const prefix = portalNoteKeyPrefix(orderId);
  if (!prefix || !observation) return null;
  const at = observation.indexOf(prefix);
  if (at < 0) return null;
  const hit = /^(P|S(\d{1,3})?|R(\d{1,4}))(?![A-Za-z0-9])/.exec(
    observation.slice(at + prefix.length),
  );
  if (!hit) return null;
  if (hit[1] === "P") return "parent";
  if (hit[1].startsWith("S")) return sampleNoteDoc(hit[2] ? Number(hit[2]) : 1);
  return Number(hit[3]);
}

export interface ImportNoteItem {
  /** CODPROD. */
  code: string;
  quantity: number;
  /** Preço negociado, na moeda de origem. */
  price: number | null;
}

export interface ImportNote {
  header: Record<string, string | number>;
  items: Array<Record<string, string | number | null>>;
  informPrice: false;
}

/**
 * Um documento do pedido de importação, como o técnico testou (01/12/2026):
 * o pai sem `AD_NUNOTAPAI`; o filho com o NUNOTA do pai. Preço na moeda de
 * origem (`AD_VLRUNITMOEORIG`), valores zerados (o Sankhya calcula) e o
 * TRACK_ID fora (o Sankhya gera).
 */
export function buildImportNote(input: {
  terms: InquiryOrderTerms;
  delivery: InquiryOrderDelivery;
  /** CODPARC do fornecedor. */
  supplierCode: string;
  currencyCode: number;
  originCurrencyCode: number;
  /** DD/MM/AAAA. */
  today: string;
  items: ImportNoteItem[];
  parentNunota: string | null;
  observation: string;
  /** Pedido de amostras: a TOP do pedido e o tipo de importação A. */
  sample?: boolean;
}): ImportNote {
  const { terms, delivery } = input;
  const f = IMPORT_ORDER_FIXED;
  return {
    header: {
      CODTIPOPER: input.sample ? f.sampleTop : f.top,
      CODEMP: f.codEmp,
      CODEMPNEGOC: f.codEmpNegoc,
      DTNEG: input.today,
      DTPREVENT: brDate(delivery.wellmixAt),
      CODPARC: input.supplierCode,
      // Sem código de vendedor, vai sem CODVEND (seção 18.7).
      ...(terms.buyerCode.trim() ? { CODVEND: terms.buyerCode.trim() } : {}),
      CODTIPVENDA: terms.paymentCode.trim(),
      CODPARCTRANSP: 0,
      CODVEICULO: 0,
      CODNAT: f.codNat,
      CODCENCUS: f.codCenCus,
      TIPMOV: f.tipMov,
      CIF_FOB: "F",
      CODMODDOC: 1,
      RATEADO: "N",
      TIPFRETE: "N",
      PRODUETLOC: "N",
      AGRUPBOL: "N",
      OBSERVACAO: input.observation.slice(0, 500),
      CODMOEDA: input.currencyCode,
      VLRMOEDA: rate(terms.fxRate) ?? 0,
      AD_CODMOEDAORIG: input.originCurrencyCode,
      AD_VLRMOEDAORIG: rate(terms.originRate) ?? 1,
      ...(terms.brokerCode.trim()
        ? { AD_CODDESPACHANTE: terms.brokerCode.trim() }
        : {}),
      ...(terms.portCode.trim()
        ? { AD_PORTOEMBARQUE: terms.portCode.trim() }
        : {}),
      AD_INCOTERM: terms.incoterm.trim().toUpperCase(),
      AD_DTETD: brDate(delivery.etd),
      AD_DTETDORIG: brDate(delivery.etd),
      AD_DTETA: brDate(delivery.eta),
      AD_DTETAORIG: brDate(delivery.eta),
      AD_DTPREVWELLMIX: brDate(delivery.wellmixAt),
      ...((terms.commissionPct ?? "").trim()
        ? { AD_PERCCOMISSAO: amount(terms.commissionPct!) ?? 0 }
        : {}),
      ...((terms.commissionValue ?? "").trim()
        ? { AD_VLRCOMISSAO: amount(terms.commissionValue!) ?? 0 }
        : {}),
      // Plus charge só no EXW (o Sankhya zera nos outros; 16/12/2026).
      ...(terms.incoterm.trim().toUpperCase() === "EXW" &&
      (terms.plusCharge ?? "").trim()
        ? {
            AD_PLUSCHARGE: amount(terms.plusCharge!) ?? 0,
            AD_CODMOEDAPLUSCHARGE:
              Number((terms.plusChargeCurrency ?? "").trim()) || 3,
          }
        : {}),
      ...((terms.tradeChinaCode ?? "").trim()
        ? { AD_TRADECHINA: terms.tradeChinaCode!.trim() }
        : {}),
      AD_STATUSORCAMENTO: 1,
      AD_REPOSICAO: terms.replenishment ? "S" : "N",
      AD_TIPOIMPORTACAO: input.sample ? "A" : (terms.importType ?? "N"),
      ...(input.parentNunota ? { AD_NUNOTAPAI: input.parentNunota } : {}),
    },
    items: input.items.map((item) => importNoteItem(item)),
    informPrice: false,
  };
}

/**
 * Um item do pedido de importação: preço na moeda de origem
 * (`AD_VLRUNITMOEORIG`) e valores zerados (o Sankhya calcula). O mesmo
 * formato na inclusão do pedido e na alteração do item depois (com a
 * `SEQUENCIA` do item que já está na nota).
 */
export function importNoteItem(
  item: ImportNoteItem,
  sequence: string | number | null = null,
): Record<string, string | number | null> {
  return {
    SEQUENCIA: sequence,
    CODPROD: item.code,
    CODVOL: "UN",
    CODLOCALORIG: IMPORT_ORDER_FIXED.codLocalOrig,
    CONTROLE: null,
    QTDNEG: item.quantity,
    AD_VLRUNITMOEORIG: item.price ?? 0,
    VLRDESC: 0,
    PERCDESC: 0,
    AD_PERCDESCCOM: 0,
    VLRUNIT: 0,
    VLRTOT: 0,
    IGNOREDESCPROMOQTD: "True",
  };
}
