import type { PartyType } from "@/lib/db/schema";
import { FAMILY_PARTY_TYPES } from "@/lib/party-families";

/*
 * O fornecedor do Sankhya (FORNECEDOR = S) no portal, pelo código (CODPARC).
 *
 * O cadastro que a Wellmix troca de Fornecedor para Trading, Supplier ou
 * Factory continua sendo o daquele código: a carga o encontra e o atualiza,
 * sem mudar o tipo, em vez de criar outro Fornecedor com o mesmo código. Foi
 * assim que a NINGBO HOME-IN ficou duplicada (Trading desde 17/11/2026 e um
 * Fornecedor novo na carga de 20/11/2026; mesclados pelo dono em 26/11/2026).
 */

/**
 * Tipos que valem como o fornecedor do Sankhya: os mesmos da cotação de
 * compra (Fornecedor, Trading, Supplier e Factory), que vencem e viram o
 * fornecedor da solicitação e do pedido (docs/PARTNER_FAMILIES.md).
 */
export const SANKHYA_SUPPLIER_TYPES: readonly PartyType[] = FAMILY_PARTY_TYPES;

export const isSankhyaSupplierType = (type: string | null | undefined) =>
  !!type && (SANKHYA_SUPPLIER_TYPES as readonly string[]).includes(type);

/**
 * Quem pode ser o fornecedor principal do produto (dono, 07/12/2026): o
 * Supplier/Trading (e o cadastro antigo de Fornecedor). A Factory nunca: ela
 * é a fábrica, não o fornecedor do produto.
 */
export const MAIN_SUPPLIER_TYPES: readonly PartyType[] =
  SANKHYA_SUPPLIER_TYPES.filter((t) => t !== "factory");

export const isMainSupplierType = (type: string | null | undefined) =>
  !!type && (MAIN_SUPPLIER_TYPES as readonly string[]).includes(type);

type Coded = { type: PartyType; sankhyaCode?: string | null };

/** Com dois cadastros no mesmo código, o Fornecedor vence (como era antes). */
const better = <T extends Coded>(current: T | undefined, next: T) =>
  !current || (current.type !== "supplier" && next.type === "supplier");

/** O cadastro do fornecedor de um código do Sankhya (nenhum: indefinido). */
export function findSankhyaSupplier<T extends Coded>(
  parties: readonly T[],
  code: string,
  key: (code: string) => string = (c) => c,
): T | undefined {
  let found: T | undefined;
  for (const p of parties)
    if (
      p.sankhyaCode &&
      isSankhyaSupplierType(p.type) &&
      key(p.sankhyaCode) === code &&
      better(found, p)
    )
      found = p;
  return found;
}

/**
 * O cadastro do portal para uma linha da view de fornecedores: o fornecedor
 * do código (Fornecedor, Trading, Supplier, Factory) e, sem ele, o parceiro
 * do código que a Wellmix reclassificou em Outros parceiros (Despachante,
 * Agência...; dono, 04/12/2026). Assim a carga atualiza esse cadastro em vez
 * de criar outro Fornecedor com o mesmo código. Cliente nunca.
 */
export function findSankhyaPartner<T extends Coded>(
  parties: readonly T[],
  code: string,
): T | undefined {
  return (
    findSankhyaSupplier(parties, code) ??
    parties.find((p) => p.sankhyaCode === code && p.type !== "customer")
  );
}

/** Código do Sankhya → cadastro do fornecedor, um por código. */
export function sankhyaSuppliersByCode<T extends Coded>(
  parties: readonly T[],
  key: (code: string) => string = (c) => c,
): Map<string, T> {
  const map = new Map<string, T>();
  for (const p of parties) {
    if (!p.sankhyaCode || !isSankhyaSupplierType(p.type)) continue;
    const k = key(p.sankhyaCode);
    if (better(map.get(k), p)) map.set(k, p);
  }
  return map;
}

/*
 * Tipo do parceiro pelo Sankhya (dono, 03/12/2026; docs/SANKHYA.md,
 * "Fornecedores"): a tabela de parceiros fica igual ao Sankhya, e o tipo
 * (Fornecedor, Trading, Factory) vem de lá, pela coluna `TIPO_FORNECEDOR`
 * (ou `COD_TIPO_FORNECEDOR`) da VW_AD_FORNECEDOR_WELL, que o técnico vai
 * preencher. Enquanto vier vazia (ou com um valor que não se conhece), o
 * tipo do portal fica como está.
 */

/** Sem acento, sem caixa e só letras: "Fábrica " → "fabrica". */
const foldWord = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")
    .trim();

/** Palavra do Sankhya → tipo do portal. Supplier e Trading são um tipo só. */
const SANKHYA_TYPE_WORDS: ReadonlyArray<[RegExp, PartyType]> = [
  [/^(trading|supplier|supplier trading|trading supplier)$/, "trading"],
  [/^(factory|fabrica|fabricante|fabricantes|fabricas)$/, "factory"],
  [/^(fornecedor|fornecedores|vendor)$/, "supplier"],
];

/**
 * O tipo do portal para o valor de `TIPO_FORNECEDOR` do Sankhya (sem caixa
 * nem acento): Trading/Supplier → `trading`, Factory/Fábrica/Fabricante →
 * `factory`, Fornecedor → `supplier`. Vazio ou desconhecido: nulo (o tipo
 * do portal não muda).
 */
export function partyTypeFromSankhya(value: unknown): PartyType | null {
  if (value == null) return null;
  const word = foldWord(String(value));
  if (!word) return null;
  for (const [re, type] of SANKHYA_TYPE_WORDS) if (re.test(word)) return type;
  return null;
}

/** O tipo pela linha da view: `TIPO_FORNECEDOR` e, sem ele, `COD_TIPO_FORNECEDOR`. */
export function supplierTypeFromView(
  row: Record<string, unknown>,
): PartyType | null {
  return (
    partyTypeFromSankhya(row.TIPO_FORNECEDOR) ??
    partyTypeFromSankhya(row.COD_TIPO_FORNECEDOR)
  );
}

/*
 * Tipo do fornecedor no Sankhya (técnico do Sankhya, 03/12/2026): a view
 * mostra `COD_TIPO_FORNECEDOR` (FABRICA, TRADING ou SUPPLIER) e o cadastro
 * grava em `TGFPAR.AD_TIPOFORN`. Os antigos estão sem tipo; quem classifica
 * é o cadastro da Wellmix, no portal (dono, 03/12/2026), e o portal grava no
 * Sankhya.
 */

/**
 * O que gravar no `AD_TIPOFORN` para o tipo do portal: Factory → FABRICA,
 * Supplier/Trading → TRADING (ou o SUPPLIER que o Sankhya já tem: os dois
 * são o mesmo tipo no portal). Fornecedor e os outros tipos: nulo (nada a
 * gravar). `current` é o valor que veio do Sankhya na última carga.
 */
export function sankhyaSupplierTypeWord(
  type: string | null | undefined,
  current?: unknown,
): "FABRICA" | "TRADING" | "SUPPLIER" | null {
  const now = partyTypeFromSankhya(current);
  if (type === "factory") return "FABRICA";
  if (type === "trading" || type === "supplier_partner")
    return now === "trading" && foldWord(String(current)) === "supplier"
      ? "SUPPLIER"
      : "TRADING";
  return null;
}

/**
 * O `AD_TIPOFORN` a enviar ao Sankhya, ou nulo quando não há o que mudar:
 * o tipo do portal sem palavra no Sankhya (Fornecedor) ou o mesmo tipo que
 * o Sankhya já tem. Na inclusão, sempre o do tipo.
 */
export function sankhyaSupplierTypeToSend(
  type: string | null | undefined,
  snapshot: Record<string, unknown> | null | undefined,
  creating: boolean,
): "FABRICA" | "TRADING" | "SUPPLIER" | null {
  const current = snapshot?.COD_TIPO_FORNECEDOR ?? snapshot?.TIPO_FORNECEDOR;
  const word = sankhyaSupplierTypeWord(type, current);
  if (!word) return null;
  if (!creating && partyTypeFromSankhya(current) === partyTypeFromSankhya(word))
    return null;
  return word;
}

/*
 * Transportadora pelo Sankhya (dono, 07/12/2026): o parceiro com
 * `TGFPAR.TRANSPORTADORA = 'S'` (na VW_AD_FORNECEDOR_WELL, `E_TRANSPORTADORA`)
 * vira Transportadora no portal, separado dos Fornecedores, e só ele aparece
 * nos campos de transportadora. A Trading ou Factory classificada no Sankhya
 * (`TIPO_FORNECEDOR`) ou reclassificada no portal fica como está: a marca só
 * troca o Fornecedor comum. A Transportadora que perde a marca volta a ser
 * Fornecedor.
 */

/** A marca de transportadora da linha (nula: a linha não traz a coluna). */
export function carrierFlag(row: Record<string, unknown>): boolean | null {
  const raw = row.E_TRANSPORTADORA ?? row.TRANSPORTADORA;
  if (raw == null) return null;
  const v = String(raw).trim().toUpperCase();
  return v === "S" ? true : v === "N" ? false : null;
}

/**
 * O tipo que a carga dá ao parceiro da view de fornecedores, para o tipo de
 * agora no portal (`current`; nulo = cadastro novo). Nulo: o tipo não muda.
 */
export function sankhyaPartnerType(
  row: Record<string, unknown>,
  current: PartyType | null | undefined,
): PartyType | null {
  const viewType = supplierTypeFromView(row);
  if (viewType && viewType !== "supplier") return viewType;
  const carrier = carrierFlag(row);
  if (carrier === true)
    return !current || current === "supplier" || current === "carrier"
      ? "carrier"
      : null;
  if (carrier === false && current === "carrier") return "supplier";
  return viewType;
}
