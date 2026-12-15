import "server-only";
import { getStore, type Order, type Request } from "@/lib/db";
import { executeQuery, type NoteInput } from "./sankhya-client";
import type { SankhyaErpSettings } from "./sankhya-settings";

/*
 * Nota do Sankhya a partir de um pedido (ou solicitação com fornecedor
 * escolhido) do portal, com os códigos da Integração (empresa, condição,
 * natureza, centro de resultado, projeto, moeda, volume). Usada pelas regras
 * de processo (docs/PROCESSES.md). Fornecedor e produtos precisam do código do
 * Sankhya (`sankhyaCode`, gravado pela carga); sem ele, diz o que falta.
 */

export type BuiltNote =
  { ok: true; note: NoteInput } | { ok: false; reason: string };

const todayBr = () =>
  new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

export async function buildPortalNote(
  erp: SankhyaErpSettings,
  top: number,
  order: Order | null,
  request: Request | null,
): Promise<BuiltNote> {
  const store = getStore();
  // Pedido de importação (o da tela de criação do pedido e as entregas dele)
  // nunca vira nota genérica: sairia uma 1101 sem os dados do pedido, ao lado
  // da que a tela inclui (docs/INQUIRY_ORDER.md, seção 13).
  if (order) {
    const { importOrderOf, IMPORT_ORDER_ONLY } =
      await import("@/lib/services/import-order");
    if (order.portalOnly || (await importOrderOf(order)))
      return { ok: false, reason: IMPORT_ORDER_ONLY };
  }
  // Sem pedido não há fornecedor escolhido (a cotação saiu em 11/11/2026).
  const supplierId = order?.supplierId ?? null;
  if (!supplierId) return { ok: false, reason: "sem fornecedor escolhido" };
  const supplier = await store.get("parties", supplierId);
  if (!supplier?.sankhyaCode)
    return {
      ok: false,
      reason: `fornecedor ${supplier?.name ?? supplierId} sem código do Sankhya (CODPARC)`,
    };

  const lines = order
    ? (await store.list("order_items", { filter: { orderId: order.id } })).map(
        (i) => ({
          productId: i.productId,
          name: i.name,
          quantity: i.quantity,
          price: i.unitPrice,
        }),
      )
    : request
      ? [
          {
            productId: request.productId,
            name: request.productName,
            quantity: request.quantity,
            price: null,
          },
        ]
      : [];
  if (!lines.length) return { ok: false, reason: "sem itens" };
  const items: NoteInput["items"] = [];
  for (const line of lines) {
    const product = line.productId
      ? await store.get("products", line.productId)
      : null;
    if (!product?.sankhyaCode)
      return {
        ok: false,
        reason: `produto ${line.name} sem código do Sankhya (CODPROD)`,
      };
    items.push({
      CODPROD: product.sankhyaCode,
      QTDNEG: line.quantity,
      CODVOL: erp.codVol || "UN",
      VLRUNIT: line.price ?? 0,
      PERCDESC: 0,
      // Obrigatória no TGFITE (o serviço copiaria do cabeçalho).
      CODEMP: erp.codEmp,
    });
  }

  const tops = await executeQuery(
    `SELECT MAX(TIPMOV) AS TIPMOV FROM TGFTOP WHERE CODTIPOPER = ${Math.trunc(top)}`,
  );
  const tipMov = String(tops.rows[0]?.TIPMOV ?? "").trim();
  if (!tipMov) return { ok: false, reason: `TOP ${top} não encontrada` };

  // Condição de pagamento, Incoterm e câmbio do pedido (quando o portal tem);
  // senão, os da Integração.
  const condition = order?.paymentConditionId
    ? await store.get("payment_conditions", order.paymentConditionId)
    : null;
  const cifFob =
    order?.incoterm === "CIF" ? "C" : order?.incoterm === "FOB" ? "F" : null;
  const ref = order
    ? `pedido #${order.number}`
    : `solicitação ${request?.number ?? request?.id ?? ""}`;
  return {
    ok: true,
    note: {
      header: {
        CODEMP: erp.codEmp,
        // Obrigatórias no TGFCAB: empresa negociadora = a do pedido; número
        // 0 = o Sankhya numera ao confirmar.
        CODEMPNEGOC: erp.codEmp,
        NUMNOTA: 0,
        CODPARC: supplier.sankhyaCode,
        CODTIPOPER: top,
        TIPMOV: tipMov,
        CODTIPVENDA: condition?.code ?? erp.codTipVenda,
        CODVEND: erp.codVend ?? 0,
        CODNAT: erp.codNat,
        CODCENCUS: erp.codCenCus,
        CODPROJ: erp.codProj ?? 0,
        CODMOEDA: erp.codMoeda ?? undefined,
        ...(order?.fxRate ? { VLRMOEDA: order.fxRate } : {}),
        ...(cifFob ? { CIF_FOB: cifFob } : {}),
        DTNEG: todayBr(),
        OBSERVACAO: `Portal Wellmix: ${ref}`,
      },
      items,
      informPrice: true,
    },
  };
}
